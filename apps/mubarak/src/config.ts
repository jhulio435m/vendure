import 'dotenv/config';
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { DefaultJobQueuePlugin, DefaultSchedulerPlugin, DefaultSearchPlugin, LanguageCode, VendureConfig } from '@vendure/core';
import { EmailPlugin, defaultEmailHandlers, FileBasedTemplateLoader } from '@vendure/email-plugin';
import { DashboardPlugin } from '@vendure/dashboard/plugin';
import { AssetServerPlugin } from '@vendure/asset-server-plugin';
import { MultivendorPlugin } from './plugins/marketplace/multivendor.plugin';

// This application is intentionally local-only until a payment provider is integrated.
if (process.env.APP_ENV !== 'local') throw new Error('Set APP_ENV=local. Production payments are not configured.');
for (const key of ['SUPERADMIN_PASSWORD', 'COOKIE_SECRET']) {
    if (!process.env[key] || process.env[key]!.length < 16) throw new Error(`${key} must contain at least 16 characters`);
}
const dataDir = path.resolve('var');
mkdirSync(dataDir, { recursive: true });
export const config: VendureConfig = {
    apiOptions: {
        hostname: '127.0.0.1', port: Number(process.env.PORT || 3100),
        adminApiPath: 'admin-api', shopApiPath: 'shop-api',
        cors: { origin: ['http://localhost:3101', 'http://127.0.0.1:3101'], credentials: true },
    },
    authOptions: {
        tokenMethod: 'bearer',
        superadminCredentials: { identifier: process.env.SUPERADMIN_USERNAME || 'admin', password: process.env.SUPERADMIN_PASSWORD! },
        cookieOptions: { secret: process.env.COOKIE_SECRET!, name: 'mubarak-session' },
        requireVerification: false,
    },
    dbConnectionOptions: {
        type: 'postgres', host: '127.0.0.1', port: 55432,
        username: 'mubarak', password: process.env.DB_PASSWORD,
        database: 'mubarak', synchronize: true, logging: false,
    },
    defaultLanguageCode: LanguageCode.es,
    customFields: {},
    paymentOptions: { paymentMethodHandlers: [] },
    plugins: [
        AssetServerPlugin.init({ route: 'assets', assetUploadDir: path.join(dataDir, 'assets'), assetUrlPrefix: 'http://localhost:3100/assets/' }),
        DashboardPlugin.init({
            route: 'dashboard',
            appDir: path.resolve('dist/dashboard'),
            // Keep the dashboard proxy away from other local Vite projects on port 5173.
            viteDevServerPort: 43100,
        }),
        EmailPlugin.init({
            devMode: true, route: 'mailbox', outputPath: path.join(dataDir, 'emails'),
            handlers: defaultEmailHandlers,
            templateLoader: new FileBasedTemplateLoader(path.resolve('node_modules/@vendure/email-plugin/templates')),
            globalTemplateVars: {
                fromAddress: '"Mubarak Local" <no-reply@mubarak.test>',
                verifyEmailAddressUrl: 'http://localhost:3101/es/verify',
                passwordResetUrl: 'http://localhost:3101/es/reset-password',
                changeEmailAddressUrl: 'http://localhost:3101/es/account/verify-email',
                adminPasswordResetUrl: 'http://localhost:3100/dashboard/reset-password',
            },
        }),
        DefaultSchedulerPlugin.init(),
        DefaultJobQueuePlugin.init({ useDatabaseForBuffer: true }),
        DefaultSearchPlugin.init({ bufferUpdates: false, indexStockStatus: true }),
        MultivendorPlugin.init({ platformFeePercent: 0, platformFeeSKU: 'MUBARAK-FEE' }),
    ],
};
