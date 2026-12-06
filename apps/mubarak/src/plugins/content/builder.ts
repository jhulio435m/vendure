import gql from 'graphql-tag';
import { Injectable } from '@nestjs/common';
import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import {
    Allow,
    Channel,
    Ctx,
    ID,
    LanguageCode,
    Permission,
    RequestContext,
    TransactionalConnection,
    UserInputError,
} from '@vendure/core';
import { BuilderPage, StoreDesign } from './entities';
import { manageContentPermission, revalidateStorefront } from './shared';

/**
 * Constructor visual de páginas (editor Puck en el storefront, ruta /editor).
 * Igual que el resto del contenido: todo por canal (sale de la sesión, nunca del input) y por idioma.
 * El editor guarda borradores; el público solo ve lo publicado.
 */

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** Tope del JSON de una página: sobra para decenas de bloques y evita guardar basura enorme. */
const DATA_MAX_BYTES = 512 * 1024;
const HOST = /^[a-z0-9.-]+(?::\d+)?$/;
const THEME = /^[a-z0-9-]{1,40}$/;

interface SavePageInput {
    id?: ID;
    languageCode: LanguageCode;
    slug: string;
    title: string;
    data: unknown;
}

function cleanData(data: unknown): Record<string, unknown> {
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new UserInputError('Datos de página inválidos');
    const value = data as Record<string, unknown>;
    if (!Array.isArray(value.content)) throw new UserInputError('Datos de página inválidos: falta la lista de bloques');
    if (JSON.stringify(value).length > DATA_MAX_BYTES) throw new UserInputError('La página es demasiado grande');
    return { root: value.root ?? { props: {} }, content: value.content, zones: value.zones ?? {} };
}

@Injectable()
export class BuilderService {
    constructor(private connection: TransactionalConnection) {}

    private repo(ctx: RequestContext) {
        return this.connection.getRepository(ctx, BuilderPage);
    }

    list(ctx: RequestContext, languageCode?: LanguageCode) {
        return this.repo(ctx).find({
            where: { channelId: String(ctx.channelId), ...(languageCode ? { languageCode } : {}) },
            order: { slug: 'ASC' },
        });
    }

    findOne(ctx: RequestContext, where: { id?: ID; slug?: string; languageCode?: LanguageCode }) {
        return this.repo(ctx).findOne({ where: { channelId: String(ctx.channelId), ...where } as any });
    }

    async save(ctx: RequestContext, input: SavePageInput) {
        const page = input.id
            ? await this.findOne(ctx, { id: input.id })
            : new BuilderPage({ channelId: String(ctx.channelId), published: null, publishedAt: null });
        if (!page) throw new UserInputError('La página no existe');
        page.languageCode = input.languageCode;
        page.slug = (input.slug ?? '').trim().toLowerCase();
        page.title = (input.title ?? '').trim();
        page.draft = cleanData(input.data);
        if (page.slug && (page.slug.length > 80 || !SLUG.test(page.slug))) {
            throw new UserInputError('La dirección solo puede tener letras minúsculas sin tildes, números y guiones (ej. nueva-coleccion)');
        }
        if (!page.title || page.title.length > 120) throw new UserInputError('El título es obligatorio (máximo 120 caracteres)');
        const clash = await this.findOne(ctx, { slug: page.slug, languageCode: page.languageCode });
        if (clash && String(clash.id) !== String(page.id)) {
            throw new UserInputError(page.slug ? 'Ya existe otra página con esa dirección' : 'Ya existe una página de inicio en este idioma');
        }
        return this.repo(ctx).save(page);
    }

    async publish(ctx: RequestContext, id: ID, publish: boolean) {
        const page = await this.findOne(ctx, { id });
        if (!page) throw new UserInputError('La página no existe');
        page.published = publish ? page.draft : null;
        page.publishedAt = publish ? new Date() : null;
        const saved = await this.repo(ctx).save(page);
        void revalidateStorefront();
        return saved;
    }

    async delete(ctx: RequestContext, id: ID) {
        const page = await this.findOne(ctx, { id });
        if (!page) return false;
        await this.repo(ctx).remove(page);
        if (page.published) void revalidateStorefront();
        return true;
    }

    async theme(ctx: RequestContext): Promise<string | null> {
        const row = await this.connection.getRepository(ctx, StoreDesign).findOne({ where: { channelId: String(ctx.channelId) } });
        return row?.theme ?? null;
    }

    async setTheme(ctx: RequestContext, theme: string) {
        if (!THEME.test(theme)) throw new UserInputError('Tema inválido');
        const repo = this.connection.getRepository(ctx, StoreDesign);
        const channelId = String(ctx.channelId);
        const row = (await repo.findOne({ where: { channelId } })) ?? new StoreDesign({ channelId });
        row.theme = theme;
        await repo.save(row);
        void revalidateStorefront();
        return theme;
    }

    /** Dominio del storefront → token del canal (custom field `storefrontHost` del canal). */
    async channelForHost(ctx: RequestContext, host: string) {
        const normalized = host.trim().toLowerCase().replace(/^www\./, '');
        if (!HOST.test(normalized)) return null;
        const channel = await this.connection
            .getRepository(ctx, Channel)
            .createQueryBuilder('channel')
            .where('LOWER(channel.customFields.storefrontHost) IN (:...hosts)', { hosts: [normalized, `www.${normalized}`] })
            .getOne();
        return channel ? { code: channel.code, token: channel.token } : null;
    }
}

const toAdmin = (page: BuilderPage) => ({ ...page, data: page.draft, hasUnpublishedChanges: JSON.stringify(page.draft) !== JSON.stringify(page.published) });

@Resolver()
export class BuilderAdminResolver {
    constructor(private builder: BuilderService) {}

    @Query()
    @Allow(manageContentPermission.Permission)
    async builderPages(@Ctx() ctx: RequestContext, @Args() args: { languageCode?: LanguageCode }) {
        return (await this.builder.list(ctx, args.languageCode)).map(toAdmin);
    }

    @Query()
    @Allow(manageContentPermission.Permission)
    async builderPage(@Ctx() ctx: RequestContext, @Args() args: { id: ID }) {
        const page = await this.builder.findOne(ctx, { id: args.id });
        return page && toAdmin(page);
    }

    /** Dirección del editor visual, para el botón del panel. */
    @Query()
    @Allow(manageContentPermission.Permission)
    builderEditorUrl() {
        return `${(process.env.STOREFRONT_URL || 'http://localhost:3101').replace(/\/$/, '')}/editor`;
    }

    @Mutation()
    @Allow(manageContentPermission.Permission)
    async saveBuilderPage(@Ctx() ctx: RequestContext, @Args() { input }: { input: SavePageInput }) {
        return toAdmin(await this.builder.save(ctx, input));
    }

    @Mutation()
    @Allow(manageContentPermission.Permission)
    async publishBuilderPage(@Ctx() ctx: RequestContext, @Args() args: { id: ID; publish?: boolean }) {
        return toAdmin(await this.builder.publish(ctx, args.id, args.publish ?? true));
    }

    /** Tema predefinido de la tienda; null = el tema por defecto del storefront. */
    @Query()
    @Allow(manageContentPermission.Permission)
    storeTheme(@Ctx() ctx: RequestContext) {
        return this.builder.theme(ctx);
    }

    @Mutation()
    @Allow(manageContentPermission.Permission)
    setStoreTheme(@Ctx() ctx: RequestContext, @Args() args: { theme: string }) {
        return this.builder.setTheme(ctx, args.theme);
    }

    @Mutation()
    @Allow(manageContentPermission.Permission)
    deleteBuilderPage(@Ctx() ctx: RequestContext, @Args() args: { id: ID }) {
        return this.builder.delete(ctx, args.id);
    }
}

@Resolver()
export class BuilderShopResolver {
    constructor(private builder: BuilderService) {}

    /** Página publicada del canal activo en el idioma de la petición; `slug` vacío = inicio. */
    @Query()
    @Allow(Permission.Public)
    async builderPage(@Ctx() ctx: RequestContext, @Args() args: { slug?: string }) {
        const page = await this.builder.findOne(ctx, { slug: args.slug ?? '', languageCode: ctx.languageCode });
        if (!page?.published) return null;
        return { slug: page.slug, title: page.title, data: page.published, publishedAt: page.publishedAt };
    }

    @Query()
    @Allow(Permission.Public)
    storeTheme(@Ctx() ctx: RequestContext) {
        return this.builder.theme(ctx);
    }

    /** Qué tienda corresponde a un dominio. El token del canal no es secreto: viaja en cada petición del navegador. */
    @Query()
    @Allow(Permission.Public)
    storefrontChannel(@Ctx() ctx: RequestContext, @Args() args: { host: string }) {
        return this.builder.channelForHost(ctx, args.host);
    }
}

export const builderAdminSchema = gql`
    type BuilderPage {
        id: ID!
        createdAt: DateTime!
        updatedAt: DateTime!
        languageCode: LanguageCode!
        "Vacío = página de inicio"
        slug: String!
        title: String!
        "Borrador (datos de Puck)"
        data: JSON!
        publishedAt: DateTime
        hasUnpublishedChanges: Boolean!
    }
    input SaveBuilderPageInput {
        id: ID
        languageCode: LanguageCode!
        slug: String!
        title: String!
        data: JSON!
    }
    extend type Query {
        builderPages(languageCode: LanguageCode): [BuilderPage!]!
        builderPage(id: ID!): BuilderPage
        builderEditorUrl: String!
        storeTheme: String
    }
    extend type Mutation {
        setStoreTheme(theme: String!): String!
        saveBuilderPage(input: SaveBuilderPageInput!): BuilderPage!
        publishBuilderPage(id: ID!, publish: Boolean): BuilderPage!
        deleteBuilderPage(id: ID!): Boolean!
    }
`;

export const builderShopSchema = gql`
    type PublishedBuilderPage {
        slug: String!
        title: String!
        data: JSON!
        publishedAt: DateTime
    }
    type StorefrontChannel {
        code: String!
        token: String!
    }
    extend type Query {
        builderPage(slug: String): PublishedBuilderPage
        storefrontChannel(host: String!): StorefrontChannel
        "Tema predefinido elegido por la tienda del canal activo (null = el del storefront por defecto)"
        storeTheme: String
    }
`;
