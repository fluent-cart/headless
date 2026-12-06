// End-to-end tests of the starter against a real FluentCart store (.env: FCT_STORE_URL, FCT_STORE_KEY).
// `browse` runs on any store: it reads the catalog and makes a cart, never an order.
// Every other project changes the store (orders, users), so it is registered only
// when its variables are set. Point those at a staging store, never a live one.
import { defineConfig, devices } from '@playwright/test';

// The tests read FCT_STORE_URL too; a variable already set wins over .env
try {
  process.loadEnvFile('.env');
} catch {
  // No .env: the variables come from the environment (CI)
}
const env = process.env;
// The port's origin must be in Settings → Storefront API → Allowed origins
const port = Number(env.E2E_PORT || 4321);
// Three projects, read-only on the store except for storefront carts. Run them one after
// the other, a minute apart: the store limits storefront calls per IP, and about nine
// checkout loads in a row go over it. Each spec pauses 3 s after a case, and each
// project runs one case at a time whatever the global setting.
// browse: the catalog, cart drawer, SEO tags and search
// checkout-address: the delivery and billing boxes, digital-only and mixed carts
// checkout-perf: the checkout's speed budgets (CLS, one API round trip)
const projects = [
  { name: 'browse', testMatch: ['browse-cart.spec.mjs', 'seo.spec.mjs', 'search.spec.mjs'], workers: 1 },
  { name: 'checkout-address', testMatch: 'checkout-address.spec.mjs', workers: 1 },
  { name: 'checkout-perf', testMatch: 'checkout-perf.spec.mjs', workers: 1 },
];
const left = [];

const optional = [
  // A purchase with each on-site gateway the store has turned on (test mode)
  ['cod', 'purchase-cod.spec.mjs', ['E2E_ORDERS']],
  ['stripe', 'purchase-stripe.spec.mjs', ['E2E_ORDERS', 'E2E_STRIPE']],
  ['paypal', 'purchase-paypal.spec.mjs', ['E2E_ORDERS', 'E2E_PAYPAL_BUYER_EMAIL', 'E2E_PAYPAL_BUYER_PASSWORD']],
  // Sign-in reads the code from a Mailpit (or MailHog v2 API) catcher that receives the store's mail
  ['account', 'account.spec.mjs', ['E2E_MAILPIT_URL', 'E2E_CUSTOMER_EMAIL']],
  // The store's Checkout mode is "On the WordPress checkout"
  ['handoff', 'handoff.spec.mjs', ['E2E_HANDOFF']],
];
for (const [name, file, needs] of optional) {
  if (needs.every((key) => env[key])) {
    projects.push({ name, testMatch: file });
  } else {
    left.push(`${name} (needs ${needs.join(', ')})`);
  }
}
if (left.length) {
  process.stderr.write(`[e2e] not registered: ${left.join('; ')}\n`);
}

export default defineConfig({
  testDir: './e2e',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: env.CI ? 1 : 0,
  reporter: env.CI ? 'github' : 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: env.E2E_BASE_URL || `http://localhost:${port}`,
    // A local store on Valet/Herd/mkcert has a self-signed certificate
    ignoreHTTPSErrors: true,
    trace: 'retain-on-failure',
  },
  projects,
  webServer: env.E2E_BASE_URL ? undefined : {
    // --ignore-lock keeps it in the foreground: Astro backgrounds `astro dev` when an AI agent runs it
    command: `npx astro dev --port ${port} --ignore-lock`,
    url: `http://localhost:${port}`,
    // Playwright refuses a port another app answers on, so the run never tests that app
    reuseExistingServer: env.E2E_REUSE_SERVER === '1',
    timeout: 120_000,
  },
});
