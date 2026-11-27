// Provisiona la tienda Angibell Creaciones (stand 118, Galerías Mubarak) con un catálogo de MUESTRA.
// Nombres, precios, stock e ilustraciones son referenciales: reemplázalos desde el panel con el catálogo real.
import assert from 'node:assert/strict';
import {existsSync, writeFileSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import sharp from 'sharp';
import {client, env, login} from './api.mjs';
import {garmentSvg} from './angibell-art.mjs';

if (env.APP_ENV !== 'local') throw new Error('Local provisioning only');
const ACCOUNT_FILE = 'var/angibell-account.json';
if (existsSync(ACCOUNT_FILE)) throw new Error('Angibell is already provisioned. Existing data will not be changed.');

const SHOP = {name: 'Angibell Creaciones', slug: 'angibell-creaciones', gallery: 'galerias-mubarak'};
const NOTE = 'Producto de muestra: el nombre, el precio y la ilustración son referenciales hasta cargar el catálogo real.';
const es = (name, extra = {}) => [{languageCode: 'es', name, ...extra}];

const BABY = ['0-3 meses', '3-6 meses', '6-12 meses', '12-18 meses'];
const FACETS = {
    ocasion: {name: 'Ocasión', values: {bautizo: 'Bautizo', 'primera-comunion': 'Primera comunión', fiesta: 'Fiesta y ceremonia', 'uso-diario': 'Uso diario'}},
    tipo: {name: 'Tipo de prenda', values: {vestido: 'Vestido', terno: 'Terno', ajuar: 'Ajuar', polo: 'Polo', camisa: 'Camisa', pantalon: 'Pantalón', conjunto: 'Conjunto', accesorio: 'Accesorio'}},
};
const COLLECTIONS = [
    {slug: 'bautizo', name: 'Bautizo', facet: 'ocasion:bautizo', description: 'Ajuares, vestidos y ternos para el primer gran día.'},
    {slug: 'primera-comunion', name: 'Primera comunión', facet: 'ocasion:primera-comunion', description: 'Vestidos y ternos para la primera comunión.'},
    {slug: 'fiesta-y-ceremonia', name: 'Fiesta y ceremonia', facet: 'ocasion:fiesta', description: 'Cumpleaños, matrimonios y celebraciones en familia.'},
    {slug: 'uso-diario', name: 'Uso diario', facet: 'ocasion:uso-diario', description: 'Polos, camisas, jeans y vestidos cómodos para todos los días.'},
    {slug: 'accesorios', name: 'Accesorios', facet: 'tipo:accesorio', description: 'Corbatas, tirantes y lazos para completar el conjunto.'},
];
const PRODUCTS = [
    {name: 'Ajuar de bautizo Belén', slug: 'ajuar-de-bautizo-belen', price: 18900, sizes: BABY, facets: ['ocasion:bautizo', 'tipo:ajuar'], text: 'Ajuar largo de bautizo con detalles bordados y lazo en la cintura.', art: {kind: 'gown', paper: 'celeste', fill: '#FFFFFF', accent: '#E8A0BB'}},
    {name: 'Vestido de bautizo con encaje', slug: 'vestido-de-bautizo-con-encaje', price: 15900, sizes: BABY, facets: ['ocasion:bautizo', 'tipo:vestido'], text: 'Vestido de bautizo con encaje y falda amplia, forrado en algodón suave.', art: {kind: 'gown', paper: 'rosa', fill: '#FFF8EC', accent: '#C76A93'}},
    {name: 'Terno de bautizo marfil', slug: 'terno-de-bautizo-marfil', price: 17900, sizes: ['6-12 meses', '12-18 meses', 'Talla 2', 'Talla 4'], facets: ['ocasion:bautizo', 'tipo:terno'], text: 'Terno de bautizo en tono marfil con saco, pantalón y corbata michi.', art: {kind: 'suit', paper: 'menta', fill: '#FFF8EC', accent: '#E9DCC3', light: '#FFFFFF'}},
    {name: 'Vestido de primera comunión Angelina', slug: 'vestido-de-primera-comunion-angelina', price: 24900, sizes: ['Talla 8', 'Talla 10', 'Talla 12'], facets: ['ocasion:primera-comunion', 'tipo:vestido'], text: 'Vestido blanco de primera comunión con falda de tul y cinta en la cintura.', art: {kind: 'dress', paper: 'mantequilla', fill: '#FFFFFF', accent: '#B8E6D5'}},
    {name: 'Terno de primera comunión azul noche', slug: 'terno-de-primera-comunion-azul-noche', price: 22900, sizes: ['Talla 8', 'Talla 10', 'Talla 12'], facets: ['ocasion:primera-comunion', 'tipo:terno'], text: 'Terno azul noche de corte clásico con saco, pantalón y corbata michi.', art: {kind: 'suit', paper: 'celeste', fill: '#2E3A5C', accent: '#1F2942'}},
    {name: 'Vestido de fiesta tul rosa', slug: 'vestido-de-fiesta-tul-rosa', price: 13900, sizes: ['Talla 2', 'Talla 4', 'Talla 6', 'Talla 8'], facets: ['ocasion:fiesta', 'tipo:vestido'], text: 'Vestido de fiesta con falda de tul, mangas abullonadas y lazo.', art: {kind: 'dress', paper: 'mantequilla', fill: '#E8A0BB', accent: '#C76A93'}},
    {name: 'Vestido de fiesta celeste', slug: 'vestido-de-fiesta-celeste', price: 14900, sizes: ['Talla 4', 'Talla 6', 'Talla 8', 'Talla 10'], facets: ['ocasion:fiesta', 'tipo:vestido'], text: 'Vestido de fiesta celeste con falda de vuelo y cinta en la cintura.', art: {kind: 'dress', paper: 'rosa', fill: '#9CCBE0', accent: '#5E9DBA'}},
    {name: 'Terno verde salvia', slug: 'terno-verde-salvia', price: 19900, sizes: ['Talla 4', 'Talla 6', 'Talla 8', 'Talla 10'], facets: ['ocasion:fiesta', 'tipo:terno'], text: 'Terno de ceremonia en verde salvia con saco y pantalón.', art: {kind: 'suit', paper: 'mantequilla', fill: '#8FB5A1', accent: '#6E9482'}},
    {name: 'Polo de algodón con franja', slug: 'polo-de-algodon-con-franja', price: 3500, sizes: ['Talla 2', 'Talla 4', 'Talla 6', 'Talla 8', 'Talla 10'], facets: ['ocasion:uso-diario', 'tipo:polo'], text: 'Polo de algodón con cuello camisero y franja en el pecho.', art: {kind: 'polo', paper: 'mantequilla', fill: '#7CC7AE', accent: '#FFFFFF'}},
    {name: 'Camisa manga corta celeste', slug: 'camisa-manga-corta-celeste', price: 4900, sizes: ['Talla 4', 'Talla 6', 'Talla 8', 'Talla 10', 'Talla 12'], facets: ['ocasion:uso-diario', 'tipo:camisa'], text: 'Camisa de manga corta con bolsillo, fresca para el día a día.', art: {kind: 'shirt', paper: 'rosa', fill: '#9CCBE0', accent: '#4A2A45'}},
    {name: 'Pantalón jean clásico', slug: 'pantalon-jean-clasico', price: 5900, sizes: ['Talla 2', 'Talla 4', 'Talla 6', 'Talla 8', 'Talla 10', 'Talla 12'], facets: ['ocasion:uso-diario', 'tipo:pantalon'], text: 'Jean de corte recto con cintura ajustable.', art: {kind: 'jeans', paper: 'rosa', fill: '#4F6D9A', accent: '#3B5580'}},
    {name: 'Vestido casual de verano', slug: 'vestido-casual-de-verano', price: 6500, sizes: ['Talla 2', 'Talla 4', 'Talla 6', 'Talla 8'], facets: ['ocasion:uso-diario', 'tipo:vestido'], text: 'Vestido casual de algodón, liviano y cómodo para jugar.', art: {kind: 'dress', paper: 'menta', fill: '#FFD98A', accent: '#E8A0BB'}},
    {name: 'Conjunto de verano', slug: 'conjunto-de-verano', price: 5500, sizes: ['12-18 meses', 'Talla 2', 'Talla 4'], facets: ['ocasion:uso-diario', 'tipo:conjunto'], text: 'Conjunto de polo y short de algodón.', art: {kind: 'set', paper: 'celeste', fill: '#FFD98A', accent: '#E8A0BB'}},
    {name: 'Corbata michi', slug: 'corbata-michi', price: 1500, sizes: ['Talla única'], facets: ['tipo:accesorio'], text: 'Corbata michi con elástico ajustable.', art: {kind: 'bowtie', paper: 'menta', fill: '#C76A93', accent: '#8E3F68'}},
    {name: 'Tirantes elásticos', slug: 'tirantes-elasticos', price: 2200, sizes: ['Talla única'], facets: ['tipo:accesorio'], text: 'Tirantes elásticos regulables con ganchos metálicos.', art: {kind: 'suspenders', paper: 'celeste', fill: '#6B4A3A', accent: '#C9A24A'}},
    {name: 'Lazo para el cabello', slug: 'lazo-para-el-cabello', price: 1200, sizes: ['Talla única'], facets: ['tipo:accesorio'], text: 'Lazo de cinta con gancho para el cabello.', art: {kind: 'hairbow', paper: 'mantequilla', fill: '#E8A0BB', accent: '#C76A93'}},
];
const sizeCode = size => size.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-');

const admin = client();
assert.equal((await login(admin, env.SUPERADMIN_USERNAME, env.SUPERADMIN_PASSWORD)).login.__typename, 'CurrentUser');
const {channels, paymentMethods} = await admin('{channels{items{id code}} paymentMethods{items{id code}}}');
assert(!channels.items.some(c => c.code === SHOP.slug), 'A channel for Angibell already exists; refusing to duplicate it');
const defaultId = channels.items.find(c => c.code === '__default_channel__').id;

const username = `${SHOP.slug}@mubarak.test`, password = randomBytes(20).toString('base64url');
const {registerNewSeller: channel} = await admin('mutation($input:RegisterSellerInput!){registerNewSeller(input:$input){id code token}}', {input: {shopName: SHOP.name, storeSlug: SHOP.slug, gallerySlug: SHOP.gallery, seller: {firstName: 'Angibell', lastName: 'Creaciones', emailAddress: username, password}}});
writeFileSync(ACCOUNT_FILE, JSON.stringify({...SHOP, username, password, channelId: channel.id, channelToken: channel.token}, null, 2), {mode: 0o600});

// La tienda propia cobra en su canal: necesita el medio de pago de prueba y un nombre de entrega claro.
await admin('mutation($input:AssignPaymentMethodsToChannelInput!){assignPaymentMethodsToChannel(input:$input){id}}', {input: {channelId: channel.id, paymentMethodIds: paymentMethods.items.map(p => p.id)}});
const {shippingMethods} = await admin('{shippingMethods{items{id code}}}');
const shipping = shippingMethods.items.find(m => m.code === `${SHOP.slug}-shipping`);
await admin('mutation($input:UpdateShippingMethodInput!){updateShippingMethod(input:$input){id}}', {input: {id: shipping.id, translations: es('Recojo en tienda · Stand 118, Galerías Mubarak', {description: ''})}});

const seller = client('admin-api', channel.token);
assert.equal((await login(seller, username, password)).login.__typename, 'CurrentUser');

const facetValueId = {};
for (const [code, facet] of Object.entries(FACETS)) {
    const {createFacet} = await seller('mutation($input:CreateFacetInput!){createFacet(input:$input){values{id code}}}', {input: {code, isPrivate: false, translations: es(facet.name), values: Object.entries(facet.values).map(([valueCode, name]) => ({code: valueCode, translations: es(name)}))}});
    for (const value of createFacet.values) facetValueId[`${code}:${value.code}`] = value.id;
}

const SIZE_ORDER = [...BABY, 'Talla 2', 'Talla 4', 'Talla 6', 'Talla 8', 'Talla 10', 'Talla 12', 'Talla 14', 'Talla única'];
const allSizes = SIZE_ORDER.filter(size => PRODUCTS.some(p => p.sizes.includes(size)));
const {createProductOptionGroup: sizeGroup} = await seller('mutation($input:CreateProductOptionGroupInput!){createProductOptionGroup(input:$input){id options{id code}}}', {input: {code: 'talla', translations: es('Talla'), options: allSizes.map(size => ({code: sizeCode(size), translations: es(size)}))}});
const sizeOptionId = Object.fromEntries(sizeGroup.options.map(o => [o.code, o.id]));

async function uploadArt(product) {
    const png = await sharp(Buffer.from(garmentSvg(product.art))).png().toBuffer();
    const form = new FormData();
    form.set('operations', JSON.stringify({query: 'mutation($input:[CreateAssetInput!]!){createAssets(input:$input){__typename ... on Asset{id} ... on ErrorResult{message}}}', variables: {input: [{file: null}]}}));
    form.set('map', JSON.stringify({0: ['variables.input.0.file']}));
    form.set('0', new Blob([png], {type: 'image/png'}), `angibell-${product.slug}.png`);
    const response = await fetch(`http://localhost:${env.PORT || 3100}/admin-api`, {method: 'POST', headers: {Authorization: `Bearer ${seller.authToken()}`, 'vendure-token': channel.token}, body: form});
    const result = await response.json();
    const asset = result.data?.createAssets?.[0];
    assert.equal(asset?.__typename, 'Asset', JSON.stringify(result));
    return asset.id;
}

const productIds = [];
for (const [index, product] of PRODUCTS.entries()) {
    const assetId = await uploadArt(product);
    const {createProduct} = await seller('mutation($input:CreateProductInput!){createProduct(input:$input){id}}', {input: {enabled: true, featuredAssetId: assetId, assetIds: [assetId], facetValueIds: product.facets.map(f => facetValueId[f]), translations: es(product.name, {slug: product.slug, description: `<p>${product.text}</p><p><em>${NOTE}</em></p>`})}});
    await seller('mutation($p:ID!,$g:ID!){addOptionGroupToProduct(productId:$p,optionGroupId:$g){id}}', {p: createProduct.id, g: sizeGroup.id});
    await seller('mutation($input:[CreateProductVariantInput!]!){createProductVariants(input:$input){id}}', {input: product.sizes.map((size, sizeIndex) => ({productId: createProduct.id, sku: `ANGI-${String(index + 1).padStart(2, '0')}-${sizeCode(size).toUpperCase()}`, price: product.price, stockOnHand: 12, optionIds: [sizeOptionId[sizeCode(size)]], translations: es(`${product.name} · ${size}`)}))});
    productIds.push(createProduct.id);
    console.log(`  + ${product.name}`);
}

for (const collection of COLLECTIONS) {
    // Portada de la colección: la ilustración del primer producto que la compone.
    const cover = productIds[PRODUCTS.findIndex(p => p.facets.includes(collection.facet))];
    const {product} = await seller('query($id:ID!){product(id:$id){featuredAsset{id}}}', {id: cover});
    const assetId = product.featuredAsset.id;
    await seller('mutation($input:CreateCollectionInput!){createCollection(input:$input){id}}', {input: {isPrivate: false, inheritFilters: true, featuredAssetId: assetId, assetIds: [assetId], filters: [{code: 'facet-value-filter', arguments: [{name: 'facetValueIds', value: JSON.stringify([facetValueId[collection.facet]])}, {name: 'containsAny', value: 'false'}]}], translations: es(collection.name, {slug: collection.slug, description: collection.description})}});
}

// El backend multivendedor exige que cada variante viva en el canal común y en el del vendedor.
await admin('mutation($input:AssignProductsToChannelInput!){assignProductsToChannel(input:$input){id}}', {input: {productIds, channelId: defaultId, priceFactor: 1}});
await seller('mutation{reindex{__typename}}');
await admin('mutation{reindex{__typename}}');
console.log(`Angibell Creaciones provisioned with ${PRODUCTS.length} sample products. Channel token and credentials: ${ACCOUNT_FILE} (local, ignored by Git).`);
