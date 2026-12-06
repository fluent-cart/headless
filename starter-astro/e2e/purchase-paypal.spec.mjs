// Creates an order. Runs only with E2E_ORDERS=1 and a PayPal sandbox buyer
// (E2E_PAYPAL_BUYER_EMAIL, E2E_PAYPAL_BUYER_PASSWORD), against a store whose PayPal is in sandbox mode.
// Sandbox only: the store's API does not say PayPal's mode, so the spec checks the login popup's
// domain and stops before any credential is typed unless it is sandbox.paypal.com (live-guard.mjs).
import { test, expect } from './fixtures.mjs';
import { addFirstProductToCart, chooseGateway, expectReceipt, fillCheckout, uniqueEmail } from './helpers.mjs';
import { allowLive, refusal, storeGateways } from './live-guard.mjs';

test.beforeAll(async () => {
  const why = refusal(await storeGateways(), 'paypal');
  test.skip(Boolean(why), why || '');
});

test('PayPal: Buttons → sandbox approval in the popup → receipt "Paid"', async ({ page }) => {
  await addFirstProductToCart(page);
  await fillCheckout(page, uniqueEmail());
  await chooseGateway(page, 'PayPal');

  // The PayPal Buttons replace the Pay button; the SDK loads only now
  await expect(page.getByRole('button', { name: 'Pay', exact: true })).toBeHidden();
  const buttons = page.frameLocator('.fct-payment iframe[title*="PayPal"]').first();
  const [popup] = await Promise.all([
    page.waitForEvent('popup'),
    buttons.locator('[data-funding-source="paypal"]').click(),
  ]);

  await popup.waitForLoadState();
  const host = new URL(popup.url()).host;
  if (!/(^|\.)sandbox\.paypal\.com$/.test(host) && !allowLive()) {
    await popup.close();
    test.skip(true, `PayPal opened ${host}, not sandbox.paypal.com: the store's PayPal is live. Sandbox only; no credentials were entered.`);
  }
  await popup.locator('#email').fill(process.env.E2E_PAYPAL_BUYER_EMAIL);
  const next = popup.locator('#btnNext');
  if (await next.isVisible().catch(() => false)) {
    await next.click();
  }
  await popup.locator('#password').fill(process.env.E2E_PAYPAL_BUYER_PASSWORD);
  await popup.locator('#btnLogin').click();
  await popup.locator('[data-testid="submit-button-initial"], #payment-submit-btn').first().click();

  await expectReceipt(page, 'Paid');
});
