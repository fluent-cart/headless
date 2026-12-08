import { defineConfig } from 'astro/config';
import { loadEnv } from 'vite';
import fluentCart from '@fluent-cart/astro';
import { createHash } from 'node:crypto';
import { overlayDir, themeOverlay, overlayPublicDir } from './theme-overlay.mjs';

const env = loadEnv(process.env.NODE_ENV ?? 'development', process.cwd(), 'FCT_');
// A brand overlay (FCT_THEME_DIR): config, tokens and public files from another folder; see theme-overlay.mjs
const brand = overlayDir({ ...env, ...process.env });

export default defineConfig({
  site: env.FCT_SITE_URL || 'http://localhost:4321',
  integrations: [fluentCart({ storeUrl: env.FCT_STORE_URL, storeKey: env.FCT_STORE_KEY })],
  ...(overlayPublicDir(brand) ? { publicDir: overlayPublicDir(brand) } : {}),
  // Each overlay keeps its own content cache: a build for another brand must not see this one's pages
  ...(brand ? { cacheDir: `./node_modules/.astro-overlay/${createHash('sha1').update(brand).digest('hex').slice(0, 10)}` } : {}),
  vite: { plugins: [themeOverlay(brand)] },
});
