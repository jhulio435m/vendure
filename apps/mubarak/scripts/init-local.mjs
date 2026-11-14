import {existsSync,writeFileSync,mkdirSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
if (!existsSync('.env')) {
    writeFileSync('.env',`APP_ENV=local\nPORT=3100\nSUPERADMIN_USERNAME=admin\nSUPERADMIN_PASSWORD=${randomBytes(24).toString('base64url')}\nCOOKIE_SECRET=${randomBytes(48).toString('base64url')}\nDB_PASSWORD=${randomBytes(32).toString('base64url')}\nVENDURE_DISABLE_TELEMETRY=true\n`,{mode:0o600});
    console.log('Local credentials generated in .env (never commit this file).');
}
mkdirSync('var',{recursive:true});
