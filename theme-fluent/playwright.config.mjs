// End-to-end checks of the theme against its built site and the store in .env (read-only but for carts).
// Serve the build first: npm run build && npx astro preview --port 4322 (4322 is in the store's allowed origins).
// Each spec pauses after a case: the store limits storefront calls per IP.
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: { ...devices['Desktop Chrome'], baseURL: process.env.E2E_BASE_URL || 'http://localhost:4322', ignoreHTTPSErrors: true },
  // Run one project at a time, a minute apart (the store's rate limit)
  projects: [
    { name: 'home', testMatch: 'home.spec.mjs' },
    { name: 'collection', testMatch: 'collection.spec.mjs' },
    { name: 'product', testMatch: 'product.spec.mjs' },
    { name: 'pages', testMatch: 'pages.spec.mjs' },
    { name: 'elements', testMatch: 'elements.spec.mjs' },
    // Needs the seeded portal test customer and WP-CLI on the store: registered only with WP_PATH (the WordPress folder)
    ...(process.env.WP_PATH ? [{ name: 'portal', testMatch: 'portal.spec.mjs' }] : []),
  ],
});
