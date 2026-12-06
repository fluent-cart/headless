// Creates orders. Runs only with E2E_ORDERS=1 and E2E_STRIPE=1, against a store whose Stripe is in test mode.
// Test mode only: it skips when the store's Stripe key is live (live-guard.mjs).
import { test, expect } from './fixtures.mjs';
import { addFirstProductToCart, chooseGateway, expectReceipt, fillCheckout, uniqueEmail } from './helpers.mjs';
import { refusal, storeGateways } from './live-guard.mjs';

test.beforeAll(async () => {
  const why = refusal(await storeGateways(), 'stripe');
  test.skip(Boolean(why), why || '');
});

async function payWithCard(page, number) {
  await addFirstProductToCart(page);
  await fillCheckout(page, uniqueEmail());
  await chooseGateway(page, process.env.E2E_STRIPE_TITLE || 'Card');

  // The Payment Element is an iframe from js.stripe.com, loaded only now
  const card = page.frameLocator('.fct-payment iframe[title*="Secure payment input"]').first();
  await card.locator('[name="number"]').fill(number);
  await card.locator('[name="expiry"]').fill('12 / 34');
  await card.locator('[name="cvc"]').fill('123');
  const postal = card.locator('[name="postalCode"]');
  if (await postal.isVisible().catch(() => false)) {
    await postal.fill('73301');
  }

  await page.getByRole('button', { name: 'Pay', exact: true }).click();
}

test('Stripe: card 4242 → receipt "Paid"', async ({ page }) => {
  await payWithCard(page, '4242 4242 4242 4242');
  await expectReceipt(page, 'Paid');
});

test('Stripe: 3DS card 3184 → challenge → receipt "Paid"', async ({ page }) => {
  await payWithCard(page, '4000 0027 6000 3184');

  // Stripe's test challenge: an iframe inside an iframe with a "Complete" button
  const challenge = page.frameLocator('iframe[name^="__privateStripeFrame"][src*="three-ds"], iframe[src*="authorize"]').first()
    .frameLocator('iframe').first();
  await challenge.getByRole('button', { name: /complete/i }).click();

  await expectReceipt(page, 'Paid');
});

test('Stripe: declined card 0002 shows the decline and Pay works again', async ({ page }) => {
  await payWithCard(page, '4000 0000 0000 0002');

  await expect(page.locator('fct-checkout > .fct-error')).toContainText(/declined/i);
  await expect(page.getByRole('button', { name: 'Pay', exact: true })).toBeEnabled();
});
