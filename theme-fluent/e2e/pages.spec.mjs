// The theme's other pages in a real browser: 404, search, checkout, sign-in, and the skip link
import { test, expect } from '@playwright/test';

const PAUSE_MS = 3000;
test.afterEach(async () => {
  await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
});

test('an unknown address shows the 404 page: noindex, a search field, collections, a way home', async ({ page }) => {
  const response = await page.goto('/no-such-page');
  expect(response.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('We could not find that page');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  await expect(page.locator('main').getByRole('combobox', { name: 'Search products' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Popular collections' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Go to the home page' })).toHaveAttribute('href', '/');
});

test('the search page shows the matching built cards for ?q=, and its empty state', async ({ page }) => {
  await page.goto('/search?q=hoodie');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Results for “hoodie”');
  // The search answers asynchronously: wait for its result line before reading the cards
  await expect(page.locator('[data-tf-search-page] [data-part="results-status"]')).toHaveText(/^\d+ products?$/);
  const titles = await page.locator('#tf-search-results > li[data-part="item"]:not([hidden]) .tf-card-title').allTextContents();
  expect(titles.length).toBeGreaterThan(0);
  expect(titles.filter((title) => !title.toLowerCase().includes('hoodie'))).toEqual([]);
  await expect(page.locator('main input[name="q"]')).toHaveValue('hoodie');
  await page.goto('/search?q=zzqxzzqx');
  await expect(page.locator('#tf-search-results [data-part="empty"]')).toBeVisible();
});

test('the checkout: the focused frame (store name, secure checkout, back to cart) and the kit form', async ({ page }) => {
  await page.goto('/collections/all');
  await page.getByRole('button', { name: /^Quick add: / }).first().click();
  await expect(page.getByRole('dialog', { name: 'Cart' })).toBeVisible();
  await page.goto('/checkout');
  await expect(page.locator('.tf-checkout-header .tf-brand')).toBeVisible();
  await expect(page.getByText('Secure checkout')).toBeVisible();
  await expect(page.locator('.fct-pay')).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
});

test('sign-in and the account pages use the theme frame and are noindex', async ({ page }) => {
  await page.goto('/account/sign-in');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sign in');
  await expect(page.locator('fct-sign-in input[type="email"]')).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  await page.goto('/account/orders');
  await expect(page.getByRole('navigation', { name: 'Account sections' }).getByRole('link', { name: 'Orders' })).toHaveAttribute('aria-current', 'page');
});

test('keyboard: the first Tab reaches "Skip to content", which moves focus past the header', async ({ page }) => {
  await page.goto('/collections/all');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to content' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main$/);
});

test('checkout in steps: one step at a time; Continue checks the step and moves on; Back returns (no order is placed)', async ({ page }) => {
  await page.goto('/collections/all');
  await page.getByRole('button', { name: /^Quick add: / }).first().click();
  await expect(page.getByRole('dialog', { name: 'Cart' })).toBeVisible();
  await page.goto('/checkout/steps');
  const contact = page.locator('section[data-step="1"]');
  const delivery = page.locator('section[data-step="2"]');
  await expect(contact.locator('input[type="email"]')).toBeVisible({ timeout: 20000 });
  // Before its script runs only the first step shows; then the checkout is marked
  await expect(delivery).toBeHidden();
  await expect(page.locator('fct-checkout[data-step-current="1"]')).toHaveCount(1);
  // The checkout has drawn its first full form (the loading state is over) before anyone types
  await expect(page.locator('fct-checkout:not([data-loading])')).toHaveCount(1, { timeout: 20000 });
  await expect(page.locator('[data-step-label="1"]')).toHaveAttribute('aria-current', 'step');
  // An empty email: the step does not move, and says why
  await contact.locator('input[type="email"]').fill('');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.locator('[data-part="step-status"]')).toHaveText(/Check the highlighted fields/);
  await expect(delivery).toBeHidden();
  await contact.locator('input[type="email"]').fill('steps.preview@fluentcart.test');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(delivery).toBeVisible();
  await expect(contact).toBeHidden();
  await expect(page.locator('[data-step-label="1"]')).toHaveAttribute('data-done', '');
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(contact).toBeVisible();
  await expect(page.locator('.fct-checkout-trust')).toHaveCount(1);
});
