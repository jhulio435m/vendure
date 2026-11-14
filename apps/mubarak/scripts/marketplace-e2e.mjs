import assert from 'node:assert/strict';
import {readFileSync, writeFileSync} from 'node:fs';
import {client,env,login} from './api.mjs';
const sellers=JSON.parse(readFileSync('var/demo-accounts.json'));
const admin=client();
assert.equal((await login(admin,env.SUPERADMIN_USERNAME,env.SUPERADMIN_PASSWORD)).login.__typename,'CurrentUser');
const clients=[];
for (const seller of sellers) {
    const api=client('admin-api',seller.channelToken);clients.push(api);
    assert.equal((await login(api,seller.username,seller.password)).login.__typename,'CurrentUser');
    const {products}=await api(`query{products{items{id} totalItems}}`);
    assert(products.items.some(p=>p.id===seller.productId));
    assert(!products.items.some(p=>p.id===sellers.find(s=>s!==seller).productId));
    const other=sellers.find(s=>s!==seller);
    const access=await api(`query($id:ID!){product(id:$id){id}}`,{id:other.productId});
    assert.equal(access.product,null,'Cross-seller product access must be blocked');
    const denied=await api(`mutation($input:UpdateProductInput!){updateProduct(input:$input){id}}`,{input:{id:other.productId,enabled:false}}).then(()=>false,()=>true);
    assert(denied,'Cross-seller product updates must be blocked');
    const privilege=await api(`mutation($input:RegisterSellerInput!){registerNewSeller(input:$input){id}}`,{input:{shopName:'Denied',storeSlug:'denied',gallerySlug:'test',seller:{firstName:'X',lastName:'X',emailAddress:'denied@mubarak.test',password:'never-provisioned-test'}}}).then(()=>false,()=>true);
    assert(privilege,'Seller provisioning is superadmin-only');
    const spoofed = client('admin-api', other.channelToken);
    await login(spoofed, seller.username, seller.password);
    assert(await spoofed(`query{products{items{id}}}`).then(()=>false,()=>true), 'Changing the channel token must not grant access');
    const assignment = await api(`mutation($input:AssignProductsToChannelInput!){assignProductsToChannel(input:$input){id}}`,{input:{productIds:[seller.productId],channelId:other.channelId,priceFactor:1}}).then(()=>false,()=>true);
    assert(assignment,'Sellers must not assign products to other channels');
}
// Synthetic upload: admin asset metadata must remain scoped to the seller.
const form = new FormData();
form.set('operations', JSON.stringify({query:'mutation($file:Upload!){createAssets(input:[{file:$file}]){__typename ... on Asset{id} ... on ErrorResult{message}}}',variables:{file:null}}));
form.set('map',JSON.stringify({'0':['variables.file']}));
form.set('0',new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64')],{type:'image/png'}),'mubarak-test.png');
const uploaded = await fetch(`http://localhost:${env.PORT || 3100}/admin-api`,{method:'POST',headers:{Authorization:`Bearer ${clients[0].authToken()}`,'vendure-token':sellers[0].channelToken,'Apollo-Require-Preflight':'true'},body:form}).then(r=>r.json());
assert(!uploaded.errors,JSON.stringify(uploaded));
const asset=uploaded.data.createAssets[0];assert.equal(asset.__typename,'Asset',JSON.stringify(uploaded));
const otherAsset=await clients[1](`query($id:ID!){asset(id:$id){id}}`,{id:asset.id});
assert.equal(otherAsset.asset,null,'Cross-seller asset metadata access must be blocked');
const anonAdmin=client();
assert(await anonAdmin(`query{products{totalItems}}`).then(()=>false,()=>true));
const shop=client('shop-api');
const directory=await shop(`query{marketplaceStores{slug name gallerySlug}}`);
assert.equal(directory.marketplaceStores.length,2);
assert(await shop(`mutation{registerNewSeller(input:{shopName:"Denied"}){id}}`).then(()=>false,()=>true));
for(const seller of sellers){
 const data=await shop(`query($slug:String!){marketplaceProducts(storeSlug:$slug){items{id} totalItems}}`,{slug:seller.slug});
 assert(data.marketplaceProducts.items.every(p=>p.id===seller.productId));
}
const orderFields=`__typename ... on Order{id code state totalWithTax currencyCode lines{id quantity} shippingLines{id shippingMethod{id}}} ... on ErrorResult{message errorCode}`;
let order;
for(const seller of sellers){
 const data=await shop(`mutation($id:ID!){addItemToOrder(productVariantId:$id,quantity:1){${orderFields}}}`,{id:seller.variantId});
 assert.equal(data.addItemToOrder.__typename,'Order',JSON.stringify(data));order=data.addItemToOrder;
}
assert.equal(order.lines.length,2);
await shop(`mutation($input:CreateCustomerInput!){setCustomerForOrder(input:$input){${orderFields}}}`,{input:{firstName:'Comprador',lastName:'Prueba',emailAddress:`buyer-${Date.now()}@mubarak.test`}});
await shop(`mutation{setOrderShippingAddress(input:{fullName:"Comprador Prueba",streetLine1:"Dirección sintética 123",city:"Huancayo",province:"Junín",postalCode:"12001",countryCode:"PE",phoneNumber:"000000000"}){${orderFields}}}`);
const {eligibleShippingMethods}=await shop(`query{eligibleShippingMethods{id code}}`);
assert.equal(eligibleShippingMethods.length,2);
const incomplete=await shop(`mutation{transitionOrderToState(state:"ArrangingPayment"){${orderFields}}}`);
assert.equal(incomplete.transitionOrderToState.__typename,'OrderStateTransitionError','All seller deliveries are required');
const shipping=await shop(`mutation($ids:[ID!]!){setOrderShippingMethod(shippingMethodId:$ids){${orderFields}}}`,{ids:eligibleShippingMethods.map(m=>m.id)});
assert.equal(shipping.setOrderShippingMethod.__typename,'Order',JSON.stringify(shipping));
const transition=await shop(`mutation{transitionOrderToState(state:"ArrangingPayment"){${orderFields}}}`);
assert.equal(transition.transitionOrderToState.__typename,'Order',JSON.stringify(transition));
const paid=await shop(`mutation{addPaymentToOrder(input:{method:"connected-payment-method",metadata:{}}){${orderFields}}}`);
assert.equal(paid.addPaymentToOrder.__typename,'Order',JSON.stringify(paid));
assert.equal(paid.addPaymentToOrder.state,'PaymentSettled');
assert.equal(paid.addPaymentToOrder.totalWithTax,sellers.reduce((t,s)=>t+s.price,0));
assert.equal(paid.addPaymentToOrder.currencyCode,'PEN');
const result=await admin(`query($id:ID!){order(id:$id){id code type totalWithTax payments{id} sellerOrders{id code totalWithTax lines{id quantity productVariant{id}}}}}`,{id:order.id});
assert.equal(result.order.type,'Aggregate');assert.equal(result.order.sellerOrders.length,2);
assert.equal(result.order.sellerOrders.reduce((t,o)=>t+o.totalWithTax,0),result.order.totalWithTax);
for(const [i,seller] of sellers.entries()){
 const own=result.order.sellerOrders.find(o=>o.lines.some(l=>l.productVariant.id===seller.variantId));
 const other=result.order.sellerOrders.find(o=>o!==own);
 assert(own);const data=await clients[i](`query($own:ID!,$other:ID!){own:order(id:$own){id} other:order(id:$other){id}}`,{own:own.id,other:other.id});
 assert.equal(data.own.id,own.id);assert.equal(data.other,null,'Cross-seller order access must be blocked');
}
// Fulfillment must update the shared order progressively, never expose another seller's lines.
for (const [i, seller] of sellers.entries()) {
    const own = result.order.sellerOrders.find(o => o.lines.some(l => l.productVariant.id === seller.variantId));
    const fulfillment = await clients[i](`mutation($input:FulfillOrderInput!){addFulfillmentToOrder(input:$input){__typename ... on Fulfillment{id state} ... on ErrorResult{message}}}`, {input:{lines:own.lines.map(l=>({orderLineId:l.id,quantity:l.quantity})),handler:{code:'manual-fulfillment',arguments:[{name:'method',value:'Retiro de prueba'},{name:'trackingCode',value:'LOCAL'}]}}});
    assert.equal(fulfillment.addFulfillmentToOrder.__typename,'Fulfillment',JSON.stringify(fulfillment));
    const sent=await clients[i](`mutation($id:ID!){transitionFulfillmentToState(id:$id,state:"Shipped"){__typename ... on Fulfillment{state} ... on ErrorResult{message}}}`,{id:fulfillment.addFulfillmentToOrder.id});
    assert.equal(sent.transitionFulfillmentToState.__typename,'Fulfillment',JSON.stringify(sent));
    const shared=await admin(`query($id:ID!){order(id:$id){state}}`,{id:order.id});
    assert.equal(shared.order.state,i===0?'PartiallyShipped':'Shipped','Aggregate fulfillment state must reflect both vendors');
}
const refund=await admin(`mutation($input:RefundOrderInput!){refundOrder(input:$input){__typename ... on Refund{state total} ... on ErrorResult{message}}}`,{input:{paymentId:result.order.payments[0].id,amount:100,reason:'Reembolso parcial sintético local'}});
assert.equal(refund.refundOrder.__typename,'Refund',JSON.stringify(refund));
assert.equal(refund.refundOrder.state,'Settled');
assert.equal(refund.refundOrder.total,100);
const report={verifiedAt:new Date().toISOString(),checks:['seller login','catalog isolation','cross-seller read/write denial','admin-only onboarding','anonymous admin denied','public directory','store catalog isolation','mixed cart','incomplete delivery rejected','two seller deliveries','single simulated checkout','PEN totals','aggregate + two seller orders','order isolation','channel token spoof denied','cross-channel assignment denied','asset metadata isolation','seller fulfillment','aggregate shipping progression','local partial refund'],order:result.order.code,total:result.order.totalWithTax,sellerOrders:result.order.sellerOrders.map(o=>o.code),payment:'simulated-local-only'};
writeFileSync('var/e2e-report.json',JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));
