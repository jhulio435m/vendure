import {mkdirSync,readFileSync,chmodSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {parse} from 'dotenv';
const env={...parse(readFileSync('.env')),...process.env};
mkdirSync('var/backups',{recursive:true});
const file=`var/backups/mubarak-${new Date().toISOString().replaceAll(':','-')}.dump`;
const result=spawnSync('pg_dump',['-h','127.0.0.1','-p','55432','-U','mubarak','-d','mubarak','-Fc','-f',file],{env:{...process.env,PGPASSWORD:env.DB_PASSWORD},stdio:'inherit'});
if(result.status!==0)process.exit(result.status||1);
chmodSync(file,0o600);console.log(`Local backup created: ${file}`);
