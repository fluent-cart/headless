// The customer portal in a real browser, as the seeded test customer (portal.test@fluentcart.test).
// Needs WP-CLI on the store (WP_PATH: the WordPress folder) and a seeded test customer whose notes
// carry the seed tag below. The customer token comes from WP-CLI, so a run sends no email.
// No live cancel: the cancel confirm is dismissed and no cancel request may go out.
import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';

const PAUSE_MS = 3000;
const EMAIL = 'portal.test@fluentcart.test';
const WP_PATH = process.env.WP_PATH;
const wp = (code) => execFileSync('wp', ['eval', code], { cwd: WP_PATH, encoding: 'utf8' }).trim();

let session = null;
test.beforeAll(() => {
  // Only the tagged test customer, never anyone else
  const out = wp(`
    $user = get_user_by('email', '${EMAIL}');
    $customer = \\FluentCart\\App\\Models\\Customer::query()->where('email', '${EMAIL}')->first();
    if (!$user || !$customer || strpos((string) $customer->notes, '_fct_portal_test=2026-12-04') === false) { echo '{}'; return; }
    $t = \\FluentCartHeadless\\Storefront\\Services\\CustomerTokenAuth::issueToken((int) $user->ID);
    echo wp_json_encode(['token' => $t['token'], 'expires_at' => gmdate('Y-m-d\\\\TH:i:s\\\\Z', $t['expires_at']), 'customer_id' => (int) $customer->id]);
  `);
  session = JSON.parse(out || '{}');
});

test.beforeEach(async ({ context, baseURL }) => {
  test.skip(!session || !session.token, 'The portal test customer is not seeded on this store.');
  const url = new URL(baseURL);
  const cookie = (name, value) => ({ name, value: encodeURIComponent(value), domain: url.hostname, path: '/', sameSite: 'Lax' });
  await context.addCookies([
    cookie('fct_customer_token', session.token),
    cookie('fct_customer_token_expires_at', session.expires_at),
    cookie('fct_customer', JSON.stringify({ email: EMAIL, first_name: 'Portal', last_name: 'Tester' })),
  ]);
});

test.afterEach(async () => {
  await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
});

async function layoutShift(page) {
  return page.evaluate(() => new Promise((resolve) => {
    let total = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) if (!entry.hadRecentInput) total += entry.value;
    }).observe({ type: 'layout-shift', buffered: true });
    setTimeout(() => resolve(total), 1500);
  }));
}

for (const [label, viewport] of [['desktop', { width: 1280, height: 900 }], ['390', { width: 390, height: 844 }]]) {
  test(`dashboard ${label}: greeting, counts, recent orders with the refunded one, the active subscription`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/account');
    const dashboard = page.locator('fct-account-dashboard');
    // Redesign: one page header (h1 "Dashboard"), the greeting is its subtitle (was an "Hi, Portal" heading)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dashboard');
    await expect(dashboard.locator('[data-part="subtitle"]')).toHaveText('Welcome back, Portal.');
    await expect(page.locator('[data-tf-me] [data-tf-name]')).toHaveText(label === 'desktop' ? 'Portal Tester' : /.*/);
    await expect(dashboard.locator('[data-part="stats"] li')).toHaveText([/^5\s*Orders$/, /^1\s*Active subscription$/, /^1\s*Download$/]);
    await expect(dashboard.locator('[data-part="recent-orders"] li')).toHaveCount(3);
    await expect(dashboard.locator('[data-part="recent-orders"] [data-status="refunded"]')).toHaveCount(1);
    await expect(dashboard.locator('[data-part="subscriptions"] li a')).toHaveText(['Style Club Membership - Monthly']);
    // Every item has a picture from the store (G1–G3), no first-letter tiles
    await expect(dashboard.locator('[data-part="recent-orders"] img.fct-thumb').first()).toBeVisible();
    await expect(dashboard.locator('.fct-thumb[data-fallback]')).toHaveCount(0);
    await expect(page.locator('.tf-account-nav [aria-current="page"]')).toHaveText('Dashboard');
    console.log(`CLS portal dashboard ${label}: ${(await layoutShift(page)).toFixed(4)}`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  });
}

test('order detail: lines, totals, addresses, and View receipt opens the printable receipt', async ({ page }) => {
  await page.goto('/account/orders');
  await page.getByRole('link', { name: 'View order #PORTAL-TEST-1' }).click();
  const order = page.locator('fct-account-order');
  // Redesign: the order number is the page's one heading (was an h2 under an "Order" h1)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Order #PORTAL-TEST-1');
  await expect(order.locator('[data-part="lines"] img.fct-thumb')).toHaveCount(2);
  await expect(order.locator('[data-part="timeline"] li')).toHaveText([/^Placed/, /^Paid/, /^Not shipped yet/]);
  await expect(order.locator('[data-part="lines"] li')).toHaveCount(2);
  // Redesign: the address headings sit under the card's "Addresses" title (h4, was h3)
  await expect(order.locator('[data-part="addresses"] h4')).toHaveText(['Billing address', 'Shipping address']);
  await expect(page.locator('.tf-account-nav [aria-current="page"]')).toHaveText('Orders');
  await order.getByRole('link', { name: 'View receipt' }).click();
  await expect(page).toHaveURL(/\/receipt\?order=[^&]+&token=[0-9a-f]{64}$/);
  await expect(page.locator('fct-receipt')).toContainText('PORTAL-TEST-1');
});

test('a digital order: Placed → Paid → Delivered; Buy again puts the item in the cart and opens it', async ({ page }) => {
  await page.goto('/account/orders');
  await page.getByRole('link', { name: 'View order #PORTAL-TEST-5' }).click();
  const order = page.locator('fct-account-order');
  await expect(order.locator('[data-part="timeline"] li')).toHaveText([/^Placed/, /^Paid/, /^Delivered\s*Access granted/]);
  await order.locator('[data-part="buy-again"]').click();
  await expect(order.locator('[data-part="buy-again-status"]')).toHaveText('Added 1 item to your cart.');
  await expect(page.getByRole('dialog', { name: 'Cart' })).toContainText('Sneaker Care Guide');
});

test('subscription: the payment method note, and a dismissed cancel sends nothing', async ({ page }) => {
  const cancels = [];
  page.on('request', (request) => request.url().includes('/cancel') && cancels.push(request.url()));
  await page.goto('/account/subscriptions');
  await page.locator('fct-account-subscriptions a').first().click();
  const sub = page.locator('fct-account-subscription');
  await expect(sub.locator('[data-part="payment-method-note"]')).toContainText('cannot be changed online');
  page.once('dialog', (dialog) => dialog.dismiss());
  await sub.getByRole('button', { name: 'Cancel subscription' }).click();
  await page.waitForTimeout(1000);
  expect(cancels).toEqual([]);
  await expect(sub.locator('.fct-status[data-status="active"]')).toBeVisible();
});

test('downloads: a readable size, and the file downloads', async ({ page }) => {
  await page.goto('/account/downloads');
  const link = page.locator('fct-account-downloads [data-part="download"]').first();
  // Redesign: one card per product with its cover; the size on its own line (was "(51 B)")
  await expect(page.locator('fct-account-downloads [data-part="product-head"]')).toContainText('Sneaker Care Guide');
  await expect(page.locator('fct-account-downloads [data-part="product-head"] img.fct-thumb')).toBeVisible();
  await expect(page.locator('fct-account-downloads [data-part="file"] small')).toHaveText('51 B');
  const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
  expect(download.suggestedFilename()).toBe('portal-test-sneaker-care-guide.txt');
});

test('licenses: the key with a Copy button; on a phone the current tab is in view', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/account/licenses');
  // Redesign: the key in a read-only field (was a code element)
  await expect(page.locator('fct-account-licenses [data-part="key"] input')).toHaveValue(/^PORTALTEST-/);
  const tab = page.locator('.tf-account-nav [aria-current="page"]');
  await expect(tab).toHaveText('Licenses');
  await expect(tab).toBeInViewport({ ratio: 1 });
  await page.getByRole('button', { name: 'Copy key' }).click();
  await expect(page.getByRole('button', { name: 'Copy key' })).toHaveText('Copied');
});

test('sign out: the menu button ends the session and the account asks to sign in', async ({ page }) => {
  await page.goto('/account');
  await expect(page.locator('fct-account-dashboard [data-part="stats"]')).toBeVisible();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/account\/sign-in$/);
  await expect(page.locator('fct-sign-in input[type="email"]')).toBeVisible();
  await page.goto('/account');
  await expect(page.locator('fct-account-dashboard')).toContainText('Sign in to see your account');
});
