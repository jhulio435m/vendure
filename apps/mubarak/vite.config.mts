import 'dotenv/config';
import {vendureDashboardPlugin} from '@vendure/dashboard/vite';
import {defineConfig} from 'vite';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
export default defineConfig({
    base: '/dashboard/',
    build: {outDir: 'dist/dashboard'},
    plugins: [vendureDashboardPlugin({vendureConfigPath: pathToFileURL(resolve('src/config.ts')), api: {host: 'http://localhost', port: 3100}, gqlOutputPath: './src/gql'})],
    resolve: {alias: {'@/gql': resolve('src/gql/graphql.ts')}},
});
