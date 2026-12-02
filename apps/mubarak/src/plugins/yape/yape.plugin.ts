import gql from 'graphql-tag';
import { OnApplicationBootstrap } from '@nestjs/common';
import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import {
    Allow,
    Asset,
    AssetService,
    Channel,
    Ctx,
    ID,
    Permission,
    PermissionDefinition,
    PluginCommonModule,
    RequestContext,
    Role,
    Seller,
    TransactionalConnection,
    Transaction,
    UserInputError,
    VendurePlugin,
} from '@vendure/core';

/**
 * Yape de cada tienda: número, titular y QR, guardados en el Seller de la tienda.
 * Cada dueña solo edita el de su propia tienda: el Seller se toma del canal de la
 * sesión (no del input) y hace falta el permiso ManageYape en ese canal.
 */
export const manageYapePermission = new PermissionDefinition({
    name: 'ManageYape',
    description: 'Editar los datos de Yape (número, titular y QR) de la propia tienda',
});

const PHONE = /^9\d{8}$/;

interface YapeData { phone: string | null; holder: string | null; qr: Asset | null }

async function sellerOf(ctx: RequestContext, connection: TransactionalConnection): Promise<Seller> {
    const channel = await connection.getRepository(ctx, Channel).findOne({ where: { id: ctx.channelId }, relations: ['seller'] });
    if (!channel?.seller) throw new UserInputError('Esta tienda no tiene vendedor');
    return channel.seller;
}

async function read(ctx: RequestContext, connection: TransactionalConnection, assets: AssetService): Promise<YapeData> {
    const seller = await sellerOf(ctx, connection);
    const cf = seller.customFields as any;
    const qr = cf.yapeQrAssetId ? (await assets.findOne(ctx, cf.yapeQrAssetId)) ?? null : null;
    return { phone: cf.yapePhone ?? null, holder: cf.yapeHolder ?? null, qr };
}

@Resolver()
class YapeAdminResolver {
    constructor(private connection: TransactionalConnection, private assets: AssetService) {}

    @Query()
    @Allow(manageYapePermission.Permission)
    yapeSettings(@Ctx() ctx: RequestContext) {
        return read(ctx, this.connection, this.assets);
    }

    @Transaction()
    @Mutation()
    @Allow(manageYapePermission.Permission)
    async updateYapeSettings(
        @Ctx() ctx: RequestContext,
        @Args() { input }: { input: { phone?: string | null; holder?: string | null; qrAssetId?: ID | null } },
    ) {
        const phone = input.phone?.replace(/\D/g, '') || null;
        if (phone && !PHONE.test(phone)) throw new UserInputError('El número de Yape debe tener 9 dígitos y empezar con 9');
        const holder = input.holder?.trim().slice(0, 60) || null;
        let qrAssetId: string | null = null;
        if (input.qrAssetId) {
            // Solo imágenes del canal de la propia tienda.
            const asset = await this.assets.findOne(ctx, input.qrAssetId);
            if (!asset) throw new UserInputError('La imagen del QR no existe en esta tienda');
            qrAssetId = String(asset.id);
        }
        const seller = await sellerOf(ctx, this.connection);
        seller.customFields = { ...(seller.customFields as any), yapePhone: phone, yapeHolder: holder, yapeQrAssetId: qrAssetId };
        await this.connection.getRepository(ctx, Seller).save(seller);
        return read(ctx, this.connection, this.assets);
    }
}

@Resolver()
class YapeShopResolver {
    constructor(private connection: TransactionalConnection, private assets: AssetService) {}

    /** Datos públicos de Yape de la tienda del canal activo; null si no los configuró. */
    @Query()
    @Allow(Permission.Public)
    async yapeInfo(@Ctx() ctx: RequestContext) {
        const data = await read(ctx, this.connection, this.assets);
        return data.phone || data.qr ? data : null;
    }
}

const yapeType = gql`
    type YapeSettings {
        phone: String
        holder: String
        qr: Asset
    }
`;

@VendurePlugin({
    imports: [PluginCommonModule],
    compatibility: '^3.0.0',
    configuration: config => {
        config.authOptions.customPermissions.push(manageYapePermission);
        // internal: solo se leen/escriben a través de este plugin, no en la ficha del vendedor.
        config.customFields.Seller.push(
            { name: 'yapePhone', type: 'string', internal: true, nullable: true },
            { name: 'yapeHolder', type: 'string', internal: true, nullable: true },
            { name: 'yapeQrAssetId', type: 'string', internal: true, nullable: true },
        );
        return config;
    },
    adminApiExtensions: {
        schema: gql`
            ${yapeType}
            input UpdateYapeSettingsInput {
                phone: String
                holder: String
                qrAssetId: ID
            }
            extend type Query {
                yapeSettings: YapeSettings!
            }
            extend type Mutation {
                updateYapeSettings(input: UpdateYapeSettingsInput!): YapeSettings!
            }
        `,
        resolvers: [YapeAdminResolver],
    },
    shopApiExtensions: {
        schema: gql`
            ${yapeType}
            extend type Query {
                yapeInfo: YapeSettings
            }
        `,
        resolvers: [YapeShopResolver],
    },
    dashboard: './dashboard/index.tsx',
})
export class YapePlugin implements OnApplicationBootstrap {
    constructor(private connection: TransactionalConnection) {}

    /** Las tiendas ya creadas reciben el permiso en su rol de administradora (`<tienda>-admin`). */
    async onApplicationBootstrap() {
        const roles = await this.connection.rawConnection.getRepository(Role).find({ relations: ['channels'] });
        for (const role of roles) {
            const sellerAdmin = role.code.endsWith('-admin') && role.channels.length > 0 && role.channels.every(c => c.code !== '__default_channel__');
            if (sellerAdmin && !role.permissions.includes(manageYapePermission.Permission)) {
                role.permissions = [...role.permissions, manageYapePermission.Permission];
                await this.connection.rawConnection.getRepository(Role).save(role);
            }
        }
    }
}
