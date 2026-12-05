import gql from 'graphql-tag';
import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import {
    Allow,
    Asset,
    AssetService,
    Ctx,
    ID,
    LanguageCode,
    Logger,
    Permission,
    PermissionDefinition,
    PluginCommonModule,
    RequestContext,
    Role,
    TransactionalConnection,
    UserInputError,
    VendurePlugin,
} from '@vendure/core';
import { ContentPage, SiteContent } from './entities';
import { CONTENT_FIELDS, CONTENT_TEXT_MAX } from './fields';

/**
 * Contenido editable de la tienda: textos de la página de inicio y páginas informativas.
 * Todo se guarda por canal (cada tienda edita solo lo suyo: el canal sale de la sesión,
 * nunca del input) y por idioma. Tras guardar se avisa al storefront para refrescar su caché.
 */
export const manageContentPermission = new PermissionDefinition({
    name: 'ManageContent',
    description: 'Editar los textos de la página de inicio y las páginas informativas de la propia tienda',
});

const loggerCtx = 'ContentPlugin';
const FIELD_TYPES = new Map(CONTENT_FIELDS.map(field => [field.key, field.type]));
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const BODY_MAX = 50_000;

interface SiteContentResult {
    languageCode: LanguageCode;
    fields: Record<string, string>;
    images: Array<{ key: string; asset: Asset }>;
}

interface PageInput {
    languageCode?: LanguageCode;
    slug?: string;
    title?: string;
    body?: string;
    enabled?: boolean;
    position?: number;
}

@Injectable()
class ContentService {
    constructor(private connection: TransactionalConnection, private assets: AssetService) {}

    async siteContent(ctx: RequestContext, languageCode: LanguageCode): Promise<SiteContentResult> {
        const row = await this.connection
            .getRepository(ctx, SiteContent)
            .findOne({ where: { channelId: String(ctx.channelId), languageCode } });
        const fields = row?.fields ?? {};
        const images: SiteContentResult['images'] = [];
        for (const [key, type] of FIELD_TYPES) {
            if (type !== 'image' || !fields[key]) continue;
            // AssetService.findOne solo devuelve activos del canal de la sesión.
            const asset = await this.assets.findOne(ctx, fields[key]);
            if (asset) images.push({ key, asset });
        }
        return { languageCode, fields, images };
    }

    async updateSiteContent(ctx: RequestContext, languageCode: LanguageCode, input: unknown) {
        if (!input || typeof input !== 'object' || Array.isArray(input)) throw new UserInputError('Contenido inválido');
        const fields: Record<string, string> = {};
        for (const [key, raw] of Object.entries(input as Record<string, unknown>)) {
            const type = FIELD_TYPES.get(key);
            if (!type) throw new UserInputError(`Campo desconocido: ${key}`);
            if (raw == null) continue;
            if (typeof raw !== 'string') throw new UserInputError(`El campo ${key} debe ser texto`);
            const value = raw.replace(/\r\n/g, '\n').trim();
            if (!value) continue;
            if (value.length > CONTENT_TEXT_MAX) throw new UserInputError(`El campo ${key} es demasiado largo`);
            if (type === 'image') {
                const asset = await this.assets.findOne(ctx, value);
                if (!asset) throw new UserInputError('La imagen elegida no existe en esta tienda');
                fields[key] = String(asset.id);
            } else {
                fields[key] = value;
            }
        }
        const repo = this.connection.getRepository(ctx, SiteContent);
        const channelId = String(ctx.channelId);
        const row = (await repo.findOne({ where: { channelId, languageCode } })) ?? new SiteContent({ channelId, languageCode });
        row.fields = fields;
        await repo.save(row);
        void revalidateStorefront();
        return this.siteContent(ctx, languageCode);
    }

    pages(ctx: RequestContext, where: { languageCode?: LanguageCode; enabled?: boolean }) {
        return this.connection.getRepository(ctx, ContentPage).find({
            where: { channelId: String(ctx.channelId), ...where },
            order: { position: 'ASC', title: 'ASC' },
        });
    }

    page(ctx: RequestContext, where: { id?: ID; slug?: string; languageCode?: LanguageCode; enabled?: boolean }) {
        return this.connection.getRepository(ctx, ContentPage).findOne({ where: { channelId: String(ctx.channelId), ...where } as any });
    }

    async savePage(ctx: RequestContext, id: ID | undefined, input: PageInput) {
        const repo = this.connection.getRepository(ctx, ContentPage);
        const page = id ? await this.page(ctx, { id }) : new ContentPage({ channelId: String(ctx.channelId), enabled: false, position: 0, body: '' });
        if (!page) throw new UserInputError('La página no existe');
        if (input.languageCode) page.languageCode = input.languageCode;
        if (input.slug !== undefined) page.slug = input.slug.trim().toLowerCase();
        if (input.title !== undefined) page.title = input.title.trim();
        if (input.body !== undefined) page.body = input.body.replace(/\r\n/g, '\n');
        if (input.enabled != null) page.enabled = input.enabled;
        if (input.position != null) page.position = Math.trunc(input.position);
        if (!page.languageCode) throw new UserInputError('Falta el idioma');
        if (!page.slug || page.slug.length > 80 || !SLUG.test(page.slug)) {
            throw new UserInputError('La dirección solo puede tener letras minúsculas sin tildes, números y guiones (ej. cambios-y-devoluciones)');
        }
        if (!page.title || page.title.length > 120) throw new UserInputError('El título es obligatorio (máximo 120 caracteres)');
        if (page.body.length > BODY_MAX) throw new UserInputError('El texto de la página es demasiado largo');
        const clash = await this.page(ctx, { slug: page.slug, languageCode: page.languageCode });
        if (clash && String(clash.id) !== String(page.id)) throw new UserInputError('Ya existe otra página con esa dirección');
        const saved = await repo.save(page);
        void revalidateStorefront();
        return saved;
    }

    async deletePage(ctx: RequestContext, id: ID) {
        const page = await this.page(ctx, { id });
        if (!page) return false;
        await this.connection.getRepository(ctx, ContentPage).remove(page);
        void revalidateStorefront();
        return true;
    }
}

/**
 * Pide al storefront que descarte su caché de contenido (POST /api/revalidate). Si falla solo se
 * registra: lo guardado ya está en la base y el storefront lo mostrará al expirar su caché.
 */
async function revalidateStorefront() {
    const secret = process.env.REVALIDATION_SECRET;
    const url = `${(process.env.STOREFRONT_URL || 'http://localhost:3101').replace(/\/$/, '')}/api/revalidate`;
    if (!secret) {
        Logger.warn('REVALIDATION_SECRET no está definido: el storefront tardará en mostrar el contenido nuevo', loggerCtx);
        return;
    }
    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'content-type': 'application/json', authorization: `Bearer ${secret}` },
            body: JSON.stringify({ tags: ['cms', 'footer'] }),
            signal: AbortSignal.timeout(5000),
        });
        if (!response.ok) Logger.warn(`Revalidación del storefront respondió ${response.status}`, loggerCtx);
        else Logger.verbose('Caché de contenido del storefront revalidada', loggerCtx);
    } catch (error) {
        Logger.warn(`No se pudo revalidar el storefront (${url}): ${(error as Error).message}`, loggerCtx);
    }
}

@Resolver()
class ContentAdminResolver {
    constructor(private content: ContentService) {}

    @Query()
    @Allow(manageContentPermission.Permission)
    siteContent(@Ctx() ctx: RequestContext, @Args() args: { languageCode?: LanguageCode }) {
        return this.content.siteContent(ctx, args.languageCode ?? ctx.languageCode);
    }

    @Mutation()
    @Allow(manageContentPermission.Permission)
    updateSiteContent(@Ctx() ctx: RequestContext, @Args() { input }: { input: { languageCode: LanguageCode; fields: unknown } }) {
        return this.content.updateSiteContent(ctx, input.languageCode, input.fields);
    }

    @Query()
    @Allow(manageContentPermission.Permission)
    contentPages(@Ctx() ctx: RequestContext, @Args() args: { languageCode?: LanguageCode }) {
        return this.content.pages(ctx, args.languageCode ? { languageCode: args.languageCode } : {});
    }

    @Query()
    @Allow(manageContentPermission.Permission)
    contentPage(@Ctx() ctx: RequestContext, @Args() args: { id: ID }) {
        return this.content.page(ctx, { id: args.id });
    }

    @Mutation()
    @Allow(manageContentPermission.Permission)
    createContentPage(@Ctx() ctx: RequestContext, @Args() { input }: { input: PageInput }) {
        return this.content.savePage(ctx, undefined, input);
    }

    @Mutation()
    @Allow(manageContentPermission.Permission)
    updateContentPage(@Ctx() ctx: RequestContext, @Args() { input }: { input: PageInput & { id: ID } }) {
        return this.content.savePage(ctx, input.id, input);
    }

    @Mutation()
    @Allow(manageContentPermission.Permission)
    deleteContentPage(@Ctx() ctx: RequestContext, @Args() args: { id: ID }) {
        return this.content.deletePage(ctx, args.id);
    }
}

@Resolver()
class ContentShopResolver {
    constructor(private content: ContentService) {}

    /** Textos de inicio de la tienda del canal activo; `fields` vacío si la dueña no editó nada. */
    @Query()
    @Allow(Permission.Public)
    siteContent(@Ctx() ctx: RequestContext, @Args() args: { languageCode?: LanguageCode }) {
        return this.content.siteContent(ctx, args.languageCode ?? ctx.languageCode);
    }

    /** Páginas publicadas en el idioma de la petición (`?languageCode=`). */
    @Query()
    @Allow(Permission.Public)
    contentPages(@Ctx() ctx: RequestContext) {
        return this.content.pages(ctx, { languageCode: ctx.languageCode, enabled: true });
    }

    @Query()
    @Allow(Permission.Public)
    contentPage(@Ctx() ctx: RequestContext, @Args() args: { slug: string }) {
        return this.content.page(ctx, { slug: args.slug, languageCode: ctx.languageCode, enabled: true });
    }
}

const sharedTypes = gql`
    type SiteContentImage {
        key: String!
        asset: Asset!
    }
    type SiteContent {
        languageCode: LanguageCode!
        "Mapa plano clave → texto. Claves ausentes = usar el texto por defecto de la tienda."
        fields: JSON!
        images: [SiteContentImage!]!
    }
`;

@VendurePlugin({
    imports: [PluginCommonModule],
    compatibility: '^3.0.0',
    entities: [SiteContent, ContentPage],
    providers: [ContentService],
    configuration: config => {
        config.authOptions.customPermissions.push(manageContentPermission);
        return config;
    },
    adminApiExtensions: {
        schema: gql`
            ${sharedTypes}
            type ContentPage {
                id: ID!
                createdAt: DateTime!
                updatedAt: DateTime!
                languageCode: LanguageCode!
                slug: String!
                title: String!
                body: String!
                enabled: Boolean!
                position: Int!
            }
            input UpdateSiteContentInput {
                languageCode: LanguageCode!
                fields: JSON!
            }
            input CreateContentPageInput {
                languageCode: LanguageCode!
                slug: String!
                title: String!
                body: String
                enabled: Boolean
                position: Int
            }
            input UpdateContentPageInput {
                id: ID!
                languageCode: LanguageCode
                slug: String
                title: String
                body: String
                enabled: Boolean
                position: Int
            }
            extend type Query {
                siteContent(languageCode: LanguageCode): SiteContent!
                contentPages(languageCode: LanguageCode): [ContentPage!]!
                contentPage(id: ID!): ContentPage
            }
            extend type Mutation {
                updateSiteContent(input: UpdateSiteContentInput!): SiteContent!
                createContentPage(input: CreateContentPageInput!): ContentPage!
                updateContentPage(input: UpdateContentPageInput!): ContentPage!
                deleteContentPage(id: ID!): Boolean!
            }
        `,
        resolvers: [ContentAdminResolver],
    },
    shopApiExtensions: {
        schema: gql`
            ${sharedTypes}
            type ContentPage {
                id: ID!
                updatedAt: DateTime!
                languageCode: LanguageCode!
                slug: String!
                title: String!
                "Markdown"
                body: String!
                position: Int!
            }
            extend type Query {
                siteContent(languageCode: LanguageCode): SiteContent!
                contentPages: [ContentPage!]!
                contentPage(slug: String!): ContentPage
            }
        `,
        resolvers: [ContentShopResolver],
    },
    dashboard: './dashboard/index.tsx',
})
export class ContentPlugin implements OnApplicationBootstrap {
    constructor(private connection: TransactionalConnection) {}

    /** Igual que Yape: las administradoras de tienda (`<tienda>-admin`) ya existentes reciben el permiso. */
    async onApplicationBootstrap() {
        const repo = this.connection.rawConnection.getRepository(Role);
        const roles = await repo.find({ relations: ['channels'] });
        for (const role of roles) {
            const sellerAdmin = role.code.endsWith('-admin') && role.channels.length > 0 && role.channels.every(c => c.code !== '__default_channel__');
            if (sellerAdmin && !role.permissions.includes(manageContentPermission.Permission)) {
                role.permissions = [...role.permissions, manageContentPermission.Permission];
                await repo.save(role);
            }
        }
    }
}
