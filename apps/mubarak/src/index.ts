import { bootstrap } from '@vendure/core';
import { config } from './config';
bootstrap(config).then(app => {
    app.enableShutdownHooks();
}).catch(error => { console.error(error); process.exit(1); });
