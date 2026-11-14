import { bootstrap, LanguageCode } from '@vendure/core';
import { populate } from '@vendure/core/cli';
import { existsSync, writeFileSync } from 'node:fs';
import { config } from './config';
if (existsSync('var/.seeded')) throw new Error('Database already exists. Seed refuses to overwrite local data.');
populate(() => bootstrap(config), {
    defaultLanguage: LanguageCode.es,
    defaultZone: 'Perú', countries: [{ name: 'Perú', code: 'PE', zone: 'Perú' }],
    taxRates: [{ name: 'Incluido en precio de prueba', percentage: 0 }],
    shippingMethods: [], paymentMethods: [], collections: [],
}).then(async app => { writeFileSync('var/.seeded', 'local-postgres\n'); await app.close(); }).catch(error => { console.error(error); process.exit(1); });
