import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {parse} from 'dotenv';
import pg from 'pg';
const env={...parse(readFileSync('.env')),...process.env};
function run(cmd,args,options={}){const r=spawnSync(cmd,args,{stdio:'inherit',...options});if(r.status!==0)throw new Error(`${cmd} failed`);}
if (!existsSync('var/postgres/PG_VERSION')) {
    writeFileSync('var/.pg-password',env.DB_PASSWORD+'\n',{mode:0o600});
    try {run('initdb',['-D','var/postgres','--auth-local=scram-sha-256','--auth-host=scram-sha-256','-U','mubarak','--pwfile=var/.pg-password']);}
    finally {writeFileSync('var/.pg-password','',{mode:0o600});}
}
const status=spawnSync('pg_ctl',['-D','var/postgres','status'],{stdio:'ignore'});
if(status.status!==0) run('pg_ctl',['-D','var/postgres','-l','var/postgres.log','-o','-h 127.0.0.1 -p 55432 -k /tmp','start']);
const db=new pg.Client({host:'127.0.0.1',port:55432,user:'mubarak',password:env.DB_PASSWORD,database:'postgres'});
await db.connect();
if(!(await db.query("SELECT 1 FROM pg_database WHERE datname='mubarak'")).rowCount)await db.query('CREATE DATABASE mubarak');
await db.end();
console.log('Mubarak PostgreSQL ready on 127.0.0.1:55432.');
