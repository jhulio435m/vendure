import 'dotenv/config';
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { DefaultJobQueuePlugin, DefaultSchedulerPlugin, DefaultSearchPlugin, LanguageCode, VendureConfig } from '@vendure/core';
import { EmailPlugin, defaultEmailHandlers, FileBasedTemplateLoader } from '@vendure/email-plugin';
import { DashboardPlugin } from '@vendure/dashboard/plugin';
import { AssetServerPlugin } from '@vendure/asset-server-plugin';
import { MultivendorPlugin } from './plugins/marketplace/multivendor.plugin';
import { YapePlugin } from './plugins/yape/yape.plugin';
import { ContentPlugin } from './plugins/content/content.plugin';

// local: simulated payments. production: manual payments (Yape/transferencia) confirmed by an admin.
const appEnv = process.env.APP_ENV;
if (appEnv !== 'local' && appEnv !== 'production') throw new Error('Set APP_ENV=local or APP_ENV=production');
const isProd = appEnv === 'production';
const publicUrl = (process.env.PUBLIC_URL || 'http://localhost:3100').replace(/\/$/, '');
const storefrontUrl = (process.env.STOREFRONT_URL || 'http://localhost:3101').replace(/\/$/, '');
for (const key of ['SUPERADMIN_PASSWORD', 'COOKIE_SECRET']) {
    if (!process.env[key] || process.env[key]!.length < 16) throw new Error(`${key} must contain at least 16 characters`);
}
const dataDir = path.resolve('var');
mkdirSync(dataDir, { recursive: true });
export const config: VendureConfig = {
    apiOptions: {
        hostname: '127.0.0.1', port: Number(process.env.PORT || 3100),
        adminApiPath: 'admin-api', shopApiPath: 'shop-api',
        // El editor visual del storefront (/editor) llama a la Admin API desde el navegador.
        cors: { origin: isProd ? [storefrontUrl] : [...new Set([storefrontUrl, 'http://localhost:3101', 'http://127.0.0.1:3101'])], credentials: true },
        trustProxy: isProd ? 'loopback' : false,
    },
    authOptions: {
        tokenMethod: 'bearer',
        superadminCredentials: { identifier: process.env.SUPERADMIN_USERNAME || 'admin', password: process.env.SUPERADMIN_PASSWORD! },
        cookieOptions: { secret: process.env.COOKIE_SECRET!, name: 'mubarak-session' },
        requireVerification: false,
    },
    dbConnectionOptions: {
        type: 'postgres', host: process.env.DB_HOST || '127.0.0.1', port: Number(process.env.DB_PORT || 55432),
        username: 'mubarak', password: process.env.DB_PASSWORD,
        database: 'mubarak', synchronize: true, logging: false,
    },
    defaultLanguageCode: LanguageCode.es,
    customFields: {},
    paymentOptions: { paymentMethodHandlers: [] },
    plugins: [
        AssetServerPlugin.init({ route: 'assets', assetUploadDir: path.join(dataDir, 'assets'), assetUrlPrefix: `${publicUrl}/assets/` }),
        DashboardPlugin.init({
            route: 'dashboard',
            appDir: path.resolve('dist/dashboard'),
            // Keep the dashboard proxy away from other local Vite projects on port 5173.
            viteDevServerPort: 43100,
        }),
        EmailPlugin.init({
            // No SMTP yet: in production emails are written to var/emails on disk, never exposed over HTTP.
            ...(isProd
                ? { transport: { type: 'file' as const, outputPath: path.join(dataDir, 'emails') } }
                : { devMode: true as const, route: 'mailbox', outputPath: path.join(dataDir, 'emails') }),
            handlers: defaultEmailHandlers,
            templateLoader: new FileBasedTemplateLoader(path.resolve('node_modules/@vendure/email-plugin/templates')),
            globalTemplateVars: {
                fromAddress: process.env.EMAIL_FROM || '"Mubarak Local" <no-reply@mubarak.test>',
                verifyEmailAddressUrl: `${storefrontUrl}/es/verify`,
                passwordResetUrl: `${storefrontUrl}/es/reset-password`,
                changeEmailAddressUrl: `${storefrontUrl}/es/account/verify-email`,
                adminPasswordResetUrl: `${publicUrl}/dashboard/reset-password`,
            },
        }),
        DefaultSchedulerPlugin.init(),
        DefaultJobQueuePlugin.init({ useDatabaseForBuffer: true }),
        DefaultSearchPlugin.init({ bufferUpdates: false, indexStockStatus: true }),
        MultivendorPlugin.init({ platformFeePercent: 0, platformFeeSKU: 'MUBARAK-FEE' }),
        YapePlugin,
        ContentPlugin,
    ],
};
