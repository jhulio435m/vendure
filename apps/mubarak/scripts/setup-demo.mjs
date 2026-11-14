import assert from 'node:assert/strict';
import {writeFileSync, existsSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {client,env,login} from './api.mjs';
if (env.APP_ENV !== 'local') throw new Error('Local demo only');
if (existsSync('var/demo-accounts.json')) throw new Error('Demo already provisioned. Existing accounts will not be changed.');
const admin=client();
assert.equal((await login(admin,env.SUPERADMIN_USERNAME,env.SUPERADMIN_PASSWORD)).login.__typename,'CurrentUser');
const {channels}=await admin(`query{channels{items{id code}}}`);
assert.equal(channels.items.length,1,'Seed requires a fresh marketplace with no vendors');
const defaultId=channels.items[0].id;
await admin(`mutation($id:ID!){updateChannel(input:{id:$id,token:"mubarak-marketplace",defaultCurrencyCode:PEN,availableCurrencyCodes:[PEN],defaultLanguageCode:es,availableLanguageCodes:[es,en,de],pricesIncludeTax:true}){__typename ... on ErrorResult{message}}}`,{id:defaultId});
const demo=[];
for (const [index,name,slug,gallery,product,price] of [
    [0,'Moda Ana','moda-ana','galeria-central','Polo algodón — Moda Ana',5900],
    [1,'Calzados Luis','calzados-luis','galeria-norte','Zapatillas urbanas — Calzados Luis',12900],
]) {
    const username=`${slug}@mubarak.test`,password=randomBytes(20).toString('base64url');
    const result=await admin(`mutation($input:RegisterSellerInput!){registerNewSeller(input:$input){id code token}}`,{input:{shopName:name,storeSlug:slug,gallerySlug:gallery,seller:{firstName:name,lastName:'Demo',emailAddress:username,password}}});
    const channel=result.registerNewSeller;
    const seller=client('admin-api',channel.token);
    assert.equal((await login(seller,username,password)).login.__typename,'CurrentUser');
    const created=await seller(`mutation($input:CreateProductInput!){createProduct(input:$input){id slug}}`,{input:{enabled:true,translations:[{languageCode:'es',name:product,slug:slug+'-producto',description:'Producto sintético para probar Mubarak. No está a la venta.'},{languageCode:'en',name:product,slug:slug+'-producto',description:'Mubarak test product.'},{languageCode:'de',name:product,slug:slug+'-producto',description:'Mubarak test product.'}]}});
    const variants=await seller(`mutation($input:[CreateProductVariantInput!]!){createProductVariants(input:$input){id sku}}`,{input:[{productId:created.createProduct.id,sku:'MUBARAK-DEMO-'+index,price,stockOnHand:25,translations:[{languageCode:'es',name:product},{languageCode:'en',name:product},{languageCode:'de',name:product}]}]});
    // Publish seller products to the common marketplace without granting sellers channel-assignment permissions.
    await admin(`mutation($input:AssignProductsToChannelInput!){assignProductsToChannel(input:$input){id}}`,{input:{productIds:[created.createProduct.id],channelId:defaultId,priceFactor:1}});
    demo.push({name,slug,gallery,username,password,channelToken:channel.token,channelId:channel.id,productId:created.createProduct.id,variantId:variants.createProductVariants[0].id,price});
}
writeFileSync('var/demo-accounts.json',JSON.stringify(demo,null,2),{mode:0o600});
await admin(`mutation{reindex{__typename}}`);
console.log('Two independent demo sellers provisioned. Credentials: var/demo-accounts.json (local, ignored by Git).');
