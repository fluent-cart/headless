// Signs in by emailed code. Runs only with E2E_MAILPIT_URL (the catcher that receives the
// store's mail) and E2E_CUSTOMER_EMAIL (a customer of the store). A guest customer gets a
// WordPress user at the first sign-in.
import { test, expect } from './fixtures.mjs';
import { readSignInCode } from './helpers.mjs';

test('sign in with the emailed code, then every account page loads', async ({ page }) => {
  const email = process.env.E2E_CUSTOMER_EMAIL;
  await page.goto('/account/sign-in');

  const since = Date.now() - 1000;
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Send code' }).click();
  await expect(page.getByLabel('Code from the email')).toBeVisible();

  await page.getByLabel('Code from the email').fill(await readSignInCode(email, since));
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL('**/account');
  await expect(page.locator('fct-customer-menu')).toContainText('Sign out');

  for (const [path, tag] of [
    // /account is the dashboard now; the profile moved to /account/profile (portal project, 2026-12-04)
    ['/account', 'fct-account-dashboard'],
    ['/account/profile', 'fct-account-profile'],
    ['/account/addresses', 'fct-account-addresses'],
    ['/account/orders', 'fct-account-orders'],
    ['/account/downloads', 'fct-account-downloads'],
    ['/account/subscriptions', 'fct-account-subscriptions'],
  ]) {
    await page.goto(path);
    const section = page.locator(tag);
    await expect(section).not.toContainText('Loading…');
    await expect(section).not.toContainText('Sign in to see your account');
    // load() swaps the loading text for an alert when the API fails
    await expect(section.locator('[role="alert"]')).toHaveCount(0);
  }

  await page.locator('fct-customer-menu').getByRole('button', { name: 'Sign out' }).click();
  await expect(page.locator('fct-customer-menu')).toContainText('Sign in');
});

test('a wrong code is refused', async ({ page }) => {
  await page.goto('/account/sign-in');
  await page.getByLabel('Email').fill(process.env.E2E_CUSTOMER_EMAIL);
  await page.getByRole('button', { name: 'Send code' }).click();

  await page.getByLabel('Code from the email').fill('000000');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.locator('fct-sign-in [role="alert"], fct-sign-in .fct-error').first()).toContainText(/not valid|expired/);
});
