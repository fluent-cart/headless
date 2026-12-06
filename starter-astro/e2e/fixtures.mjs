import { test as base, expect } from '@playwright/test';

/**
 * E2E_DROP_WILDCARD_CORS=1: for a local server (e.g. a Valet cors.conf) that adds its own
 * `Access-Control-Allow-Origin: *` beside the store's exact origin. Browsers refuse two
 * values, so this keeps the store's own header and drops the server's `*`. The store's
 * origin check still decides: a refused origin gets no header of its own and still fails.
 */
export const test = base.extend({
  context: async ({ context }, use) => {
    if (process.env.E2E_DROP_WILDCARD_CORS === '1' && process.env.FCT_STORE_URL) {
      const store = new URL(process.env.FCT_STORE_URL);
      await context.route((url) => url.host === store.host && url.pathname.startsWith('/wp-json/'), async (route) => {
        const response = await route.fetch();
        const headers = response.headers();
        const origins = (headers['access-control-allow-origin'] || '').split(',').map((value) => value.trim()).filter((value) => value && value !== '*');
        if (origins.length) {
          headers['access-control-allow-origin'] = origins[0];
        } else {
          delete headers['access-control-allow-origin'];
        }
        await route.fulfill({ response, headers });
      });
    }
    await use(context);
    // A request still in flight when the test ends must not fail the run
    await context.unrouteAll({ behavior: 'ignoreErrors' });
  },
});

export { expect };
