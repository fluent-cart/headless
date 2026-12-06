// The product page in a real browser: no layout shift, the lightbox from the keyboard, swatch chips,
// frequently bought together and recently viewed
import { test, expect } from '@playwright/test';

const PAUSE_MS = 3000;
test.afterEach(async () => {
  await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
});
const PRODUCT = '/products/casual-classic-hoodie';

for (const [size, options] of [['desktop', { viewport: { width: 1280, height: 900 } }], ['390', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]]) {
  test(`product page, ${size}: CLS under 0.02 and nothing wider than the screen`, async ({ browser }) => {
    const context = await browser.newContext(options);
    const page = await context.newPage();
    // A product seen before: "Recently viewed" fills in on this visit
    await page.goto('/products/classic-cap');
    await page.addInitScript(() => {
      window.__cls = 0;
      window.__shifts = [];
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (!entry.hadRecentInput) {
            window.__cls += entry.value;
            window.__shifts.push(`${entry.value.toFixed(4)}: ` + entry.sources.map((source) => source.node && (source.node.className || source.node.nodeName)).join(', '));
          }
        }
      }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto(PRODUCT);
    await expect(page.locator('.fct-product-info h1')).toBeVisible();
    await page.waitForTimeout(2500);
    const { cls, shifts } = await page.evaluate(() => ({ cls: window.__cls, shifts: window.__shifts }));
    console.log(`CLS product ${size}: ${cls.toFixed(4)}`);
    expect(cls, shifts.join('\n')).toBeLessThan(0.02);
    const widths = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    expect(widths[0]).toBeLessThanOrEqual(widths[1]);
    await context.close();
  });
}

test('lightbox: opens from the keyboard, arrow keys move it, Escape closes it and focus returns', async ({ page }) => {
  await page.goto(PRODUCT);
  const open = page.getByRole('button', { name: 'View images full screen' });
  await open.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Product images' });
  await expect(dialog).toBeVisible();
  const count = dialog.locator('[data-part="count"]');
  await expect(count).toHaveText(/^1 of \d+$/);
  await page.keyboard.press('ArrowRight');
  await expect(count).toHaveText(/^2 of \d+$/);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();
});

test('swatch chips: each colour chip shows its picture; picking one changes the gallery', async ({ page }) => {
  await page.goto(PRODUCT);
  const chips = page.locator('.fct-variant-picker [data-part="option-swatch"]');
  expect(await chips.count()).toBeGreaterThan(1);
  const before = await page.locator('.fct-product-gallery [data-part="main"]:not([hidden]) img').getAttribute('src');
  await page.locator('.fct-variant-picker label', { hasText: 'Mustard' }).click();
  await expect(page.locator('.fct-product-gallery [data-part="main"]:not([hidden]) img')).not.toHaveAttribute('src', before);
});

test('frequently bought together: the button adds the ticked items and opens the cart; recently viewed lists the product before', async ({ page }) => {
  await page.goto('/products/classic-cap');
  await page.goto(PRODUCT);
  const recent = page.getByRole('region', { name: 'Recently viewed' });
  await expect(recent.getByRole('link', { name: /Classic Cap/ })).toBeVisible();
  const add = page.getByRole('button', { name: /^Add \d items to cart$/ });
  await add.click();
  await expect(page.getByRole('dialog', { name: 'Cart' })).toBeVisible();
  expect(await page.locator('fct-cart .fct-cart-lines > li').count()).toBeGreaterThanOrEqual(2);
});
