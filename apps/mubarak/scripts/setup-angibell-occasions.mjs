// Crea (o actualiza) la faceta "Ocasión" del canal de Angibell y la asigna a cada producto
// según scripts/angibell-catalog/ocasiones.json. Idempotente: se puede volver a ejecutar
// después de editar el JSON. Conserva las demás facetas de cada producto (p. ej. Categoría).
//
// Credenciales: ANGIBELL_USERNAME / ANGIBELL_PASSWORD / ANGIBELL_CHANNEL_TOKEN, o en local
// var/angibell-account.json.
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {client, env, login} from './api.mjs';

const FACET = 'ocasion';
const {values, products} = JSON.parse(readFileSync('scripts/angibell-catalog/ocasiones.json', 'utf8'));
const file = existsSync('var/angibell-account.json') ? JSON.parse(readFileSync('var/angibell-account.json', 'utf8')) : {};
const username = env.ANGIBELL_USERNAME || file.username;
const password = env.ANGIBELL_PASSWORD || file.password;
const channelToken = env.ANGIBELL_CHANNEL_TOKEN || file.channelToken;
assert.ok(username && password && channelToken, 'Faltan credenciales de Angibell');

const es = name => [{languageCode: 'es', name}];
const seller = client('admin-api', channelToken);
assert.equal((await login(seller, username, password)).login.__typename, 'CurrentUser');

// 1. Faceta y valores (los que falten).
let {facets} = await seller('query($c:String!){facets(options:{filter:{code:{eq:$c}}}){items{id values{id code}}}}', {c: FACET});
let facet = facets.items[0];
if (!facet) {
    ({createFacet: facet} = await seller('mutation($input:CreateFacetInput!){createFacet(input:$input){id values{id code}}}', {
        input: {code: FACET, isPrivate: false, translations: es('Ocasión'), values: values.map(v => ({code: v.code, translations: es(v.name)}))},
    }));
}
const missing = values.filter(v => !facet.values.some(fv => fv.code === v.code));
if (missing.length) {
    await seller('mutation($input:[CreateFacetValueInput!]!){createFacetValues(input:$input){id}}', {
        input: missing.map(v => ({facetId: facet.id, code: v.code, translations: es(v.name)})),
    });
}
({facets} = await seller('query($c:String!){facets(options:{filter:{code:{eq:$c}}}){items{id values{id code}}}}', {c: FACET}));
const valueId = Object.fromEntries(facets.items[0].values.map(v => [v.code, v.id]));

// 2. Asignar a cada producto, conservando sus otras facetas.
const {products: list} = await seller('{products(options:{take:500}){items{id slug facetValues{id facet{code}}}}}');
let updated = 0;
for (const product of list.items) {
    const codes = products[product.slug];
    if (!codes) { console.warn(`Sin ocasión en ocasiones.json: ${product.slug}`); continue; }
    for (const c of codes) assert.ok(valueId[c], `Ocasión desconocida ${c} en ${product.slug}`);
    const keep = product.facetValues.filter(fv => fv.facet.code !== FACET).map(fv => fv.id);
    await seller('mutation($input:UpdateProductInput!){updateProduct(input:$input){id}}', {
        input: {id: product.id, facetValueIds: [...keep, ...codes.map(c => valueId[c])]},
    });
    updated++;
}
for (const slug of Object.keys(products)) {
    if (!list.items.some(p => p.slug === slug)) console.warn(`En ocasiones.json pero no en la tienda: ${slug}`);
}
console.log(`Faceta "${FACET}" con ${Object.keys(valueId).length} valores; ${updated} productos actualizados.`);
