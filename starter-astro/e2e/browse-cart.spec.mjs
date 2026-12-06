// Read-only on the store except for one storefront cart: safe on any store
import { test, expect } from './fixtures.mjs';
import { addFirstProductToCart } from './helpers.mjs';

// Pacing: the store limits storefront calls per IP, and this file runs in the same
// project as the 12 checkout perf cases. Without a pause the whole project hit the
// limit and a late case failed waiting for an element. One worker (the browse project
// sets workers: 1) and a pause after each case; no assertion depends on it.
const PAUSE_MS = 3000;
test.afterEach(async () => {
  await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
});

test('the status page connects to the store from the browser (key and CORS)', async ({ page }) => {
  await page.goto('/status');

  const status = page.locator('#store-status');
  await expect(status).toHaveAttribute('data-state', 'ok');
  await expect(status.getByRole('heading', { level: 2 })).toHaveText(/^Connected to /);
});

test('the product list shows published products with prices', async ({ page }) => {
  await page.goto('/products');

  const cards = page.locator('#grid .fct-product-card');
  await expect(cards.first()).toBeVisible();
  await expect(cards.first().locator('[data-part="price"]')).toHaveText(/\d/);
  await expect(page.locator('#status')).not.toHaveText('Loading…');
});

test('add to cart opens the drawer, saves a quantity change and keeps the cart on reload', async ({ page }) => {
  await addFirstProductToCart(page);

  const drawer = page.getByRole('dialog', { name: 'Cart' });
  const line = drawer.locator('.fct-cart-lines li').first();
  // The drawer shows the subtotal; shipping and tax are at checkout
  await expect(drawer.locator('.fct-totals')).toContainText('Subtotal');

  // The drawer shows the new quantity at once; wait for the store to save it
  const [saved] = await Promise.all([
    page.waitForResponse((res) => res.request().method() === 'PATCH' && res.url().includes('/storefront/cart/items/')),
    line.getByRole('button', { name: 'Increase quantity' }).click(),
  ]);
  expect(saved.status()).toBe(200);
  // A product with a quantity limit (e.g. a license) stays at 1: the drawer shows what the store kept
  const quantity = String((await saved.json()).cart.lines[0].quantity);
  await expect(line.locator('.fct-qty output')).toHaveText(quantity);

  // The cart token lives in this site's first-party cookie; the WordPress domain sets none
  const cookies = await page.context().cookies();
  expect(cookies.some((cookie) => cookie.name === 'fct_cart_token')).toBe(true);
  expect(cookies.some((cookie) => cookie.name === 'fct_cart_hash')).toBe(false);

  await page.reload();
  await page.locator('[data-fct-cart-open]').first().click();
  await expect(page.getByRole('dialog', { name: 'Cart' }).locator('.fct-cart-lines li').first().locator('.fct-qty output')).toHaveText(quantity);

  await Promise.all([
    page.waitForResponse((res) => res.request().method() === 'DELETE' && res.url().includes('/storefront/cart/items/')),
    page.getByRole('dialog', { name: 'Cart' }).locator('.fct-cart-lines li').first().getByRole('button', { name: /^Remove / }).click(),
  ]);
  await expect(page.getByRole('dialog', { name: 'Cart' }).locator('.fct-cart-lines li')).toHaveCount(0);
});

test('an unknown coupon shows its error in the drawer', async ({ page }) => {
  await addFirstProductToCart(page);

  const drawer = page.getByRole('dialog', { name: 'Cart' });
  await drawer.getByLabel('Coupon code').fill('NO-SUCH-COUPON-E2E');
  await drawer.getByRole('button', { name: 'Apply' }).click();
  await expect(drawer.locator('form.fct-coupon').getByRole('alert')).not.toBeEmpty();
});

test('on a phone the sticky buy bar shows once the buy row is above the screen, even after a jump, and hides at the footer', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  await page.goto('/products');
  await page.locator('#grid .fct-product-card a').first().click();
  const bar = page.locator('.fct-product-info [data-part="sticky-buy"]');
  await expect(page.locator('.fct-product-info [data-part="buy"]')).toBeVisible();
  await expect(bar).toBeHidden();

  // One jump from "buy row below the screen" to "buy row above it": no observer threshold is crossed
  const top = await page.locator('.fct-product-info [data-part="buy"]').evaluate((buy) => buy.getBoundingClientRect().bottom + scrollY + 10);
  await page.evaluate((y) => window.scrollTo(0, y), top);
  const footerTop = await page.locator('footer').first().evaluate((footer) => footer.getBoundingClientRect().top);
  test.skip(footerTop < 844, 'This product page is too short to have room between the buy row and the footer.');
  await expect(bar).toBeVisible();
  await expect(bar.locator('[data-part="sticky-price"]')).toHaveText(/\d/);

  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(bar).toBeHidden();
  await context.close();
});
