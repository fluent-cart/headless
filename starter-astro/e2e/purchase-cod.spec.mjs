// Creates an order. Runs only with E2E_ORDERS=1 against a staging store with Cash on Delivery on.
// No money moves, but the order is real: it sends the store's order emails to its admins and the test address.
import { test, expect } from './fixtures.mjs';
import { addFirstProductToCart, chooseGateway, expectReceipt, fillCheckout, uniqueEmail } from './helpers.mjs';

test('Cash on Delivery: browse → cart → checkout → receipt "Pending payment"', async ({ page }) => {
  await addFirstProductToCart(page);
  await fillCheckout(page, uniqueEmail());
  await chooseGateway(page, process.env.E2E_COD_TITLE || 'Cash on Delivery');

  await page.getByRole('button', { name: 'Pay', exact: true }).click();

  await expectReceipt(page, 'Pending payment');
  await expect(page.locator('fct-receipt')).toContainText('Total');
});
