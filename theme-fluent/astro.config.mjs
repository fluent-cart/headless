import { defineConfig } from 'astro/config';
import { loadEnv } from 'vite';
import fluentCart from '@fluent-cart/astro';

const env = loadEnv(process.env.NODE_ENV ?? 'development', process.cwd(), 'FCT_');

export default defineConfig({
  site: env.FCT_SITE_URL || 'http://localhost:4321',
  integrations: [fluentCart({ storeUrl: env.FCT_STORE_URL, storeKey: env.FCT_STORE_KEY })],
});
