import { expect } from '@playwright/test';

/**
 * Open the first in-stock product from /products and add its default variant to the cart.
 * Returns the product title. The cart drawer is open afterwards.
 */
export async function addFirstProductToCart(page) {
  // E2E_PRODUCT_SLUG picks a one-time product for the purchase tests
  if (process.env.E2E_PRODUCT_SLUG) {
    await page.goto('/products/' + process.env.E2E_PRODUCT_SLUG);
  } else {
    await page.goto('/products');
    const card = page.locator('#grid .fct-product-card:not([data-sold-out])').first();
    await expect(card).toBeVisible();
    await card.locator('a').first().click();
  }

  const title = (await page.getByRole('heading', { level: 1 }).textContent()).trim();
  await page.locator('fct-add-to-cart button').click();

  const drawer = page.getByRole('dialog', { name: 'Cart' });
  await expect(drawer).toBeVisible();
  await expect(drawer.locator('.fct-cart-lines li').first()).toContainText(title);

  return title;
}

const VALUES = {
  billing_full_name: 'E2E Shopper',
  billing_first_name: 'E2E',
  billing_last_name: 'Shopper',
  billing_address_1: '1 Test Street',
  billing_city: 'Austin',
  billing_postcode: '73301',
  billing_phone: '5555550100',
  shipping_full_name: 'E2E Shopper',
  shipping_address_1: '1 Test Street',
  shipping_city: 'Austin',
  shipping_postcode: '73301',
};

/**
 * Fill the manifest-built checkout form: every field by its key, so the test
 * follows the store's Settings → Checkout Fields. Each field saves on change.
 */
export async function fillCheckout(page, email) {
  await page.goto('/checkout');
  const form = page.locator('form.fct-checkout');
  await expect(form.locator('[name="billing_email"]')).toBeVisible();

  await form.locator('[name="billing_email"]').fill(email);
  for (const country of ['billing_country', 'shipping_country']) {
    const select = form.locator(`select[name="${country}"]`);
    if (await select.isVisible()) {
      await select.selectOption('US');
    }
  }
  for (const state of ['billing_state', 'shipping_state']) {
    const select = form.locator(`select[name="${state}"]`);
    if (await select.isVisible()) {
      await select.selectOption('TX');
    }
  }
  for (const [name, value] of Object.entries(VALUES)) {
    const input = form.locator(`input[name="${name}"]`);
    if (await input.isVisible()) {
      await input.fill(value);
      await input.blur();
    }
  }
  const terms = form.locator('input[name="agree_terms"]');
  if (await terms.isVisible()) {
    await terms.check();
  }

  const rate = page.locator('.fct-shipping-rates input[type="radio"]').first();
  if (await rate.isVisible().catch(() => false)) {
    await rate.check();
  }
}

/** Choose a gateway in the payment step by its title. */
export async function chooseGateway(page, title) {
  const payment = page.locator('.fct-payment');
  await expect(payment).toBeVisible();
  await payment.getByLabel(title, { exact: false }).check();
}

/** The receipt shows the order with its payment status heading. */
export async function expectReceipt(page, status) {
  await page.waitForURL(/\/receipt\?order=[^&]+&token=/, { timeout: 60_000 });
  await expect(page.locator('fct-receipt')).toContainText(status, { timeout: 30_000 });
}

/**
 * The newest 6-digit sign-in code mailed to `email`, from a Mailpit catcher
 * (GET /api/v1/search, GET /api/v1/message/{id}).
 */
export async function readSignInCode(email, since) {
  const base = process.env.E2E_MAILPIT_URL.replace(/\/$/, '');
  for (let attempt = 0; attempt < 20; attempt++) {
    const search = await fetch(`${base}/api/v1/search?query=${encodeURIComponent('to:' + email)}&limit=5`).then((r) => r.json());
    const message = (search.messages || []).find((item) => Date.parse(item.Created) >= since);
    if (message) {
      const full = await fetch(`${base}/api/v1/message/${message.ID}`).then((r) => r.json());
      const code = /\b(\d{6})\b/.exec(full.Text || full.HTML || '');
      if (code) {
        return code[1];
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(`No sign-in code reached ${email} in the mail catcher.`);
}

export function uniqueEmail() {
  return `e2e+${Date.now()}@example.com`;
}
