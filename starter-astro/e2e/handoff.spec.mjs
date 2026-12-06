// Runs only with E2E_HANDOFF=1, against a store whose Settings → Storefront API → Checkout mode
// is "On the WordPress checkout". It opens the WordPress checkout and stops before paying.
import { test, expect } from './fixtures.mjs';
import { addFirstProductToCart } from './helpers.mjs';

test('hand-off: "Continue to payment" opens the WordPress checkout with the same cart, once', async ({ page }) => {
  const title = await addFirstProductToCart(page);
  await page.goto('/checkout');

  const button = page.getByRole('button', { name: 'Continue to payment' });
  await expect(button).toBeVisible();
  // The browser leaves for the link at once, so read the link from that navigation
  const [request] = await Promise.all([
    page.waitForRequest((req) => req.isNavigationRequest() && req.url().includes('fluent-cart=storefront_handoff')),
    button.click(),
  ]);
  const link = request.url();
  // The link carries a single-use code, never the 64-hex cart token
  expect(link).not.toMatch(/[a-f0-9]{64}/);

  const store = new URL(process.env.FCT_STORE_URL);
  await page.waitForURL((url) => url.host === store.host, { timeout: 30_000 });
  await expect(page.locator('body')).toContainText(title);

  // A second use of the same link is refused
  const again = await page.goto(link);
  expect(again.status()).toBe(410);
  await expect(page.locator('body')).toContainText('expired or was already used');
});
