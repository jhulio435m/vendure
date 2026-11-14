import assert from 'node:assert/strict';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {client,env,login} from './api.mjs';
if(env.APP_ENV!=='local')throw new Error('Local provisioning only');
const path='var/kusi-accounts.json';
const sellers=JSON.parse(readFileSync('var/demo-accounts.json'));
const api=client();assert.equal((await login(api,env.SUPERADMIN_USERNAME,env.SUPERADMIN_PASSWORD)).login.__typename,'CurrentUser');
const existing=existsSync(path)?JSON.parse(readFileSync(path)):[];
for(const seller of sellers){
 if(existing.some(a=>a.slug===seller.slug))continue;
 const code=`kusi-${seller.slug}-reader`,username=`kusi-${seller.slug}@mubarak.test`;
 const listing=await api('{roles{items{code}} administrators{items{emailAddress}}}');
 assert(!listing.roles.items.some(r=>r.code===code),'Role already exists; refusing to replace its permissions');
 assert(!listing.administrators.items.some(a=>a.emailAddress===username),'Account already exists; refusing credential rotation');
 const role=await api('mutation($input:CreateRoleInput!){createRole(input:$input){id}}',{input:{code,description:`Kusi Kusi — lectura autorizada de ${seller.name}`,channelIds:[seller.channelId],permissions:['ReadCatalog','ReadOrder']}});
 const password=randomBytes(32).toString('base64url');
 const account=await api('mutation($input:CreateAdministratorInput!){createAdministrator(input:$input){id}}',{input:{emailAddress:username,password,firstName:'Kusi Kusi',lastName:seller.name,roleIds:[role.createRole.id]}});
 existing.push({slug:seller.slug,name:seller.name,username,password,roleId:role.createRole.id,administratorId:account.createAdministrator.id,channelId:seller.channelId,channelToken:seller.channelToken});
 writeFileSync(path,JSON.stringify(existing,null,2),{mode:0o600});
}
for(const account of existing){
 const grants=await api('query($id:ID!){role(id:$id){permissions channels{id}}}',{id:account.roleId});
 assert.deepEqual([...grants.role.permissions].sort(),['Authenticated','ReadCatalog','ReadOrder']);
 assert.deepEqual(grants.role.channels.map(c=>c.id),[account.channelId]);
 const reader=client('admin-api',account.channelToken);
 assert.equal((await login(reader,account.username,account.password)).login.__typename,'CurrentUser');
 const catalog=await reader('{products{items{id}} orders{totalItems}}');
 assert(catalog.products.items.length>0);
 const forbidden=await reader('mutation{createProduct(input:{translations:[{languageCode:es,name:"Denied",slug:"denied",description:""}]}){id}}').then(()=>false,()=>true);
 assert(forbidden,'Integration accounts must not acquire write permissions');
}
console.log(`Verified ${existing.length} dedicated Kusi accounts; read-only and scoped per seller. Credentials remain in ${path}.`);
