import { defineConfig } from 'astro/config';
import { loadEnv } from 'vite';
import node from '@astrojs/node';
import sitemap from '@astrojs/sitemap';
import fluentCart from '@fluent-cart/astro';

const env = loadEnv(process.env.NODE_ENV ?? 'development', process.cwd(), 'FCT_');

// Pages that are private or per-visitor: out of the sitemap, and noindex (layouts/Base.astro)
const PRIVATE = /^\/(account|checkout|receipt|status)(\/|$)/;

export default defineConfig({
  // The public address of this site: canonical URLs, Open Graph, the sitemap and robots.txt use it
  site: env.FCT_SITE_URL || 'http://localhost:4321',
  server: { port: 4321 },
  // Pages stay static; the adapter serves the cart badge server island
  adapter: node({ mode: 'standalone' }),
  integrations: [
    fluentCart({ storeUrl: env.FCT_STORE_URL, storeKey: env.FCT_STORE_KEY }),
    sitemap({ filter: (page) => !PRIVATE.test(new URL(page).pathname) }),
  ],
});
