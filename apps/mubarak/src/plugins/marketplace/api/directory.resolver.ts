import { Args, Query, Resolver, ResolveField, Parent } from '@nestjs/graphql';
import { Allow, Channel, Product, EntityHydrator, Ctx, Permission, ProductService, RequestContext, TransactionalConnection } from '@vendure/core';

@Resolver()
export class DirectoryResolver {
    constructor(private connection: TransactionalConnection, private products: ProductService) {}

    @Query()
    @Allow(Permission.Public)
    async marketplaceStores(@Ctx() ctx: RequestContext) {
        const channels = await this.connection.getRepository(ctx, Channel).find({ relations: ['seller'] });
        return channels.filter(c => c.seller?.customFields.storeSlug).map(c => ({
            slug: c.seller!.customFields.storeSlug,
            gallerySlug: c.seller!.customFields.gallerySlug,
            name: c.seller!.name,
        }));
    }

    @Query()
    @Allow(Permission.Public)
    async marketplaceProducts(@Ctx() ctx: RequestContext, @Args('storeSlug') storeSlug: string) {
        const channels = await this.connection.getRepository(ctx, Channel).find({ relations: ['seller'] });
        const channel = channels.find(c => c.seller?.customFields.storeSlug === storeSlug);
        if (!channel) return { items: [], totalItems: 0 };
        const sellerCtx = ctx.copy();
        (sellerCtx as any)._channel = channel;
        return this.products.findAll(sellerCtx, { take: 100, filter: { enabled: { eq: true } } });
    }
}

@Resolver('Product')
export class ProductStoreResolver {
    constructor(private hydrator: EntityHydrator) {}
    @ResolveField()
    async marketplaceStore(@Ctx() ctx: RequestContext, @Parent() product: Product) {
        await this.hydrator.hydrate(ctx, product, {relations: ['channels', 'channels.seller']});
        const seller = product.channels.find(channel => channel.seller?.customFields.storeSlug)?.seller;
        return seller ? {slug: seller.customFields.storeSlug, gallerySlug: seller.customFields.gallerySlug, name: seller.name} : null;
    }
}
