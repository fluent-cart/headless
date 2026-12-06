// The checkout address model in a real browser: delivery box, "Use a different billing
// address", and the digital-only form. Makes storefront carts and saves their address only
import { test, expect } from './fixtures.mjs';

const PAUSE_MS = 3000;
// Same pacing as the other browse specs: the store limits storefront calls per IP
test.afterEach(async () => {
  await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
});

async function add(page, slug) {
  await page.goto(`/products/${slug}`);
  await page.locator('.fct-product-info fct-add-to-cart button').click();
  await expect(page.getByRole('dialog', { name: 'Cart' })).toBeVisible();
  await page.keyboard.press('Escape');
}

for (const path of ['/checkout', '/checkout/split']) {
  test(`${path}, a cart that ships: the delivery box shows; "Use a different billing address" opens and closes the billing box`, async ({ page }) => {
    await add(page, 'casual-classic-hoodie');
    await page.goto(path);
    const delivery = page.locator('fieldset', { has: page.locator('legend', { hasText: /^Delivery$/ }) });
    await expect(delivery).toBeVisible();
    for (const name of ['shipping_full_name', 'shipping_country', 'shipping_address_1', 'shipping_city', 'shipping_postcode']) {
      await expect(delivery.locator(`[name="${name}"]`), name).toBeVisible();
    }
    const toggle = page.getByLabel('Use a different billing address');
    await expect(toggle).not.toBeChecked();
    const billing = page.locator('fieldset', { has: page.locator('legend', { hasText: /^Billing address$/ }) });
    await expect(billing).toBeHidden();

    await toggle.check();
    await expect(billing).toBeVisible();
    await expect(billing.locator('[name="billing_country"]')).toBeVisible();
    await expect(billing.locator('[name="billing_city"]')).toBeVisible();
    await expect(delivery.locator('[name="shipping_city"]')).toBeVisible();

    await toggle.uncheck();
    await expect(billing).toBeHidden();
  });
}

test('a digital-only cart: one billing box, no billing toggle, no shipping method', async ({ page }) => {
  await add(page, 'sneaker-care-guide');
  await page.goto('/checkout');
  await expect(page.locator('fieldset', { has: page.locator('legend', { hasText: /^Billing address$/ }) })).toBeVisible();
  await expect(page.locator('[name="ship_to_different"]')).toHaveCount(0);
  await expect(page.locator('legend', { hasText: /^Delivery$/ })).toHaveCount(0);
  await expect(page.locator('.fct-shipping-rates')).toBeHidden();
});

test('a mixed cart (digital and a hoodie) is a cart that ships', async ({ page }) => {
  await add(page, 'sneaker-care-guide');
  await add(page, 'casual-classic-hoodie');
  await page.goto('/checkout');
  await expect(page.locator('legend', { hasText: /^Delivery$/ })).toBeVisible();
  await expect(page.getByLabel('Use a different billing address')).toBeVisible();
});
