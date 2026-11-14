import {readFileSync} from 'node:fs';
import {parse} from 'dotenv';
export const env = {...parse(readFileSync('.env')), ...process.env};
export function client(apiPath = 'admin-api', channel) {
    let token;
    const api = async (query, variables = {}) => {
        const response = await fetch(`http://localhost:${env.PORT || 3100}/${apiPath}`, {
            method: 'POST', headers: {'Content-Type':'application/json',
                ...(token ? {Authorization:`Bearer ${token}`} : {}),
                ...(channel ? {'vendure-token':channel} : {})},
            body: JSON.stringify({query,variables}),
        });
        token = response.headers.get('vendure-auth-token') || token;
        const result = await response.json();
        if (result.errors) throw new Error(JSON.stringify(result.errors));
        return result.data;
    };
    api.authToken = () => token;
    return api;
}
export const login = (api, username, password) => api(`mutation($u:String!,$p:String!){login(username:$u,password:$p){__typename ... on CurrentUser{id identifier} ... on ErrorResult{message}}}`,{u:username,p:password});
