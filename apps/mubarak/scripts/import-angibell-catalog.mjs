// Reemplaza el catálogo de muestra de Angibell Creaciones por el catálogo real
// (scripts/angibell-catalog/productos.json + fotos/, exportado de HackatonUC2026).
// Requiere que `npm run setup:angibell` ya se haya ejecutado. Borra los productos,
// colecciones y facetas actuales del canal de Angibell y vuelve a crearlos.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import sharp from 'sharp';
import {client, env, login} from './api.mjs';
import {garmentSvg} from './angibell-art.mjs';

if (env.APP_ENV !== 'local') throw new Error('Local provisioning only');
const DIR = 'scripts/angibell-catalog';
const account = JSON.parse(readFileSync('var/angibell-account.json', 'utf8'));
// Solo prendas con foto real: las que no la tienen no se publican.
const PRODUCTS = JSON.parse(readFileSync(`${DIR}/productos.json`, 'utf8')).filter(product => product.photo);
const es = (name, extra = {}) => [{languageCode: 'es', name, ...extra}];

// Categoría del catálogo → faceta + colección (en el orden de la portada).
const CATEGORIES = [
    {source: 'Ternos Para Niños (0-16 años)', code: 'ternos', name: 'Ternos', description: 'Ternos para bautizo, primera comunión, matrimonio y promoción, de 0 a 16 años.'},
    {source: 'Vestidos Especiales / Vestidos 3 en 1', code: 'vestidos-especiales', name: 'Vestidos especiales', description: 'Vestidos 3 en 1 y sets de ceremonia para damitas de honor y grandes fiestas.'},
    {source: 'Ropa Para Bebés', code: 'bebes', name: 'Ropa para bebés', description: 'Ropones, overoles y ajuares de hilo tacto para recién nacidos y bebés.'},
    {source: 'Vestidos de Niñas (2-14 años)', code: 'vestidos-de-nina', name: 'Vestidos de niña', description: 'Vestidos con bolero para niñas de 2 a 14 años.'},
    {source: 'Ropa Para Niñas', code: 'ropa-para-ninas', name: 'Ropa para niñas', description: 'Pantalones, conjuntos y camperas para el día a día.'},
    {source: 'Ropa Para Niños', code: 'ropa-para-ninos', name: 'Ropa para niños', description: 'Casacas, camisas, camisacos y pantalones para el día a día.'},
];
const category = name => CATEGORIES.find(c => c.source === name) ?? assert.fail(`Unknown category ${name}`);

// En bebés las tallas son meses; en el resto, tallas peruanas (≈ años).
const BABY = 'Ropa Para Bebés';
const SIZES = [
    ['rn', 'RN (recién nacido)'], ['3-meses', '3 meses'], ['6-meses', '6 meses'], ['9-meses', '9 meses'], ['12-meses', '12 meses'],
    ['talla-0', 'Talla 0'], ['talla-2', 'Talla 2'], ['talla-3', 'Talla 3'], ['talla-4', 'Talla 4'], ['talla-6', 'Talla 6'], ['talla-8', 'Talla 8'],
    ['talla-10', 'Talla 10'], ['talla-12', 'Talla 12'], ['talla-14', 'Talla 14'], ['talla-unica', 'Talla única'],
];
const sizeCode = (product, size) => {
    if (size === 'Única') return 'talla-unica';
    if (size === 'RN') return 'rn';
    return product.category === BABY ? `${size}-meses` : `talla-${size}`;
};
const sizeRank = code => SIZES.findIndex(([c]) => c === code);

// Ilustración para las prendas que aún no tienen foto.
function art(product, index) {
    const n = product.name.toLowerCase();
    const papers = ['rosa', 'celeste', 'menta', 'mantequilla'];
    const paper = papers[index % papers.length];
    if (n.includes('terno')) return {kind: 'suit', paper, fill: '#2E3A5C', accent: '#1F2942'};
    if (n.includes('vestido')) return {kind: 'dress', paper, fill: n.includes('blanco') || n.includes('perla') ? '#FFFFFF' : n.includes('azul') || n.includes('agua') ? '#9CCBE0' : '#E8A0BB', accent: '#C76A93'};
    if (n.includes('pantal')) return {kind: 'jeans', paper, fill: n.includes('jean') ? '#4F6D9A' : '#B89A72', accent: '#3B5580'};
    if (n.includes('polo')) return {kind: 'polo', paper, fill: '#FFFFFF', accent: '#E8A0BB'};
    if (n.includes('ajuar') || n.includes('colcha')) return {kind: 'set', paper, fill: '#FFF8EC', accent: '#E8A0BB'};
    return {kind: 'shirt', paper, fill: n.includes('jean') ? '#4F6D9A' : n.includes('corduroy') ? '#9A6B4F' : '#8FB5A1', accent: '#4A2A45'};
}

const admin = client();
assert.equal((await login(admin, env.SUPERADMIN_USERNAME, env.SUPERADMIN_PASSWORD)).login.__typename, 'CurrentUser');
const {channels} = await admin('{channels{items{id code}}}');
const defaultId = channels.items.find(c => c.code === '__default_channel__').id;
const seller = client('admin-api', account.channelToken);
assert.equal((await login(seller, account.username, account.password)).login.__typename, 'CurrentUser');

// 1. Retirar el catálogo de muestra.
const old = await seller('{products(options:{take:500}){items{id}} collections(options:{take:100}){items{id}} facets(options:{take:100}){items{id code}}}');
if (old.products.items.length) await seller('mutation($ids:[ID!]!){deleteProducts(ids:$ids){result}}', {ids: old.products.items.map(p => p.id)});
if (old.collections.items.length) await seller('mutation($ids:[ID!]!){deleteCollections(ids:$ids){result}}', {ids: old.collections.items.map(c => c.id)});
if (old.facets.items.length) await seller('mutation($ids:[ID!]!){deleteFacets(ids:$ids,force:true){result}}', {ids: old.facets.items.map(f => f.id)});
console.log(`Removed ${old.products.items.length} sample products, ${old.collections.items.length} collections, ${old.facets.items.length} facets.`);

// 2. Faceta de categoría y grupo de tallas en orden canónico (el grupo anterior queda archivado).
const {createFacet} = await seller('mutation($input:CreateFacetInput!){createFacet(input:$input){values{id code}}}', {input: {code: 'categoria', isPrivate: false, translations: es('Categoría'), values: CATEGORIES.map(c => ({code: c.code, translations: es(c.name)}))}});
const facetValueId = Object.fromEntries(createFacet.values.map(v => [v.code, v.id]));
const {productOptionGroups} = await seller('{productOptionGroups{id code}}').catch(() => ({productOptionGroups: []}));
for (const group of productOptionGroups.filter(g => g.code === 'talla')) {
    await seller('mutation($input:UpdateProductOptionGroupInput!){updateProductOptionGroup(input:$input){id}}', {input: {id: group.id, code: `talla-muestra-${group.id}`}});
}
const used = SIZES.filter(([code]) => PRODUCTS.some(p => p.sizes.some(s => sizeCode(p, s.size) === code)));
const {createProductOptionGroup: sizeGroup} = await seller('mutation($input:CreateProductOptionGroupInput!){createProductOptionGroup(input:$input){id options{id code}}}', {input: {code: 'talla', translations: es('Talla'), options: used.map(([code, name]) => ({code, translations: es(name)}))}});
const sizeOptionId = Object.fromEntries(sizeGroup.options.map(o => [o.code, o.id]));

async function upload(buffer, type, filename) {
    const form = new FormData();
    form.set('operations', JSON.stringify({query: 'mutation($input:[CreateAssetInput!]!){createAssets(input:$input){__typename ... on Asset{id} ... on ErrorResult{message}}}', variables: {input: [{file: null}]}}));
    form.set('map', JSON.stringify({0: ['variables.input.0.file']}));
    form.set('0', new Blob([buffer], {type}), filename);
    const response = await fetch(`http://localhost:${env.PORT || 3100}/admin-api`, {method: 'POST', headers: {Authorization: `Bearer ${seller.authToken()}`, 'vendure-token': account.channelToken}, body: form});
    const asset = (await response.json()).data?.createAssets?.[0];
    assert.equal(asset?.__typename, 'Asset', JSON.stringify(asset));
    return asset.id;
}

// 3. Productos.
const productIds = [];
const cover = {};
for (const [index, product] of PRODUCTS.entries()) {
    const cat = category(product.category);
    const assetId = product.photo
        ? await upload(readFileSync(`${DIR}/fotos/${product.photo}`), 'image/jpeg', product.photo)
        : await upload(await sharp(Buffer.from(garmentSvg(art(product, index)))).png().toBuffer(), 'image/png', `angibell-${product.slug}.png`);
    if (product.photo) cover[cat.code] ??= assetId;
    // Un precio de S/ 1 es un marcador del catálogo de origen: el producto entra oculto hasta corregirlo.
    const placeholderPrice = product.price < 500;
    const paragraphs = [product.description, !product.photo && 'Imagen referencial: pronto subiremos la foto de esta prenda.'].filter(Boolean);
    const {createProduct} = await seller('mutation($input:CreateProductInput!){createProduct(input:$input){id}}', {input: {
        enabled: !placeholderPrice, featuredAssetId: assetId, assetIds: [assetId], facetValueIds: [facetValueId[cat.code]],
        translations: es(product.name, {slug: product.slug, description: paragraphs.map(p => `<p>${p}</p>`).join('')}),
    }});
    await seller('mutation($p:ID!,$g:ID!){addOptionGroupToProduct(productId:$p,optionGroupId:$g){id}}', {p: createProduct.id, g: sizeGroup.id});
    const sizes = product.sizes.map(s => ({...s, code: sizeCode(product, s.size)})).sort((a, b) => sizeRank(a.code) - sizeRank(b.code));
    await seller('mutation($input:[CreateProductVariantInput!]!){createProductVariants(input:$input){id}}', {input: sizes.map(s => ({
        productId: createProduct.id, sku: `ANGI-${product.slug.toUpperCase()}-${s.code.toUpperCase()}`, price: product.price, stockOnHand: s.stock,
        optionIds: [sizeOptionId[s.code]], translations: es(`${product.name} · ${SIZES[sizeRank(s.code)][1]}`),
    }))});
    productIds.push(createProduct.id);
    console.log(`  + ${product.name}${placeholderPrice ? ' (oculto: precio por confirmar)' : ''}`);
}

// 4. Colecciones por categoría, con una foto real de portada.
for (const cat of CATEGORIES) {
    const assetId = cover[cat.code];
    await seller('mutation($input:CreateCollectionInput!){createCollection(input:$input){id}}', {input: {
        isPrivate: false, inheritFilters: true, ...(assetId ? {featuredAssetId: assetId, assetIds: [assetId]} : {}),
        filters: [{code: 'facet-value-filter', arguments: [{name: 'facetValueIds', value: JSON.stringify([facetValueId[cat.code]])}, {name: 'containsAny', value: 'false'}]}],
        translations: es(cat.name, {slug: cat.code, description: cat.description}),
    }});
}

await admin('mutation($input:AssignProductsToChannelInput!){assignProductsToChannel(input:$input){id}}', {input: {productIds, channelId: defaultId, priceFactor: 1}});
await seller('mutation{reindex{__typename}}');
await admin('mutation{reindex{__typename}}');
console.log(`Imported ${PRODUCTS.length} products into ${account.name}.`);
