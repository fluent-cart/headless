// The collection page in a real browser: no layout shift (plain and filtered URLs), filters and the URL,
// the phone drawer, the quick view and quick add
import { test, expect } from '@playwright/test';

const PAUSE_MS = 3000;
test.afterEach(async () => {
  await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
});

const SIZES = [
  ['desktop', { viewport: { width: 1280, height: 900 } }],
  ['390', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }],
];

for (const path of ['/collections/all', '/collections/all?available=1&sale=1&sort=price-asc'])
for (const [size, options] of SIZES) {
  test(`${path}, ${size}: CLS under 0.02`, async ({ browser }) => {
    const context = await browser.newContext(options);
    const page = await context.newPage();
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
    await page.goto(path);
    // Filtered cards move to the end of the list: wait for the first one shown, not the first in the DOM
    await expect(page.locator('#tf-results > li[data-part="item"]:not([hidden]) .tf-card').first()).toBeVisible();
    await page.waitForTimeout(2000);
    const { cls, shifts } = await page.evaluate(() => ({ cls: window.__cls, shifts: window.__shifts }));
    console.log(`CLS ${path} ${size}: ${cls.toFixed(4)}`);
    expect(cls, shifts.join('\n')).toBeLessThan(0.02);
    // Nothing wider than the screen (a chip row or a swatch row once widened the whole page)
    const widths = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    expect(widths[0], 'page width vs. viewport').toBeLessThanOrEqual(widths[1]);
    await context.close();
  });
}

test('desktop: a filter narrows the grid, goes into the URL, and a reload keeps it', async ({ page }) => {
  await page.goto('/collections/all');
  const shoes = page.getByRole('checkbox', { name: /Mens Shoes/ });
  await shoes.check();
  await expect(page).toHaveURL(/collection=mens-shoes/);
  await expect(page.locator('[data-tf-count]')).toHaveText(/^\d+ products?$/);
  const shown = await page.locator('#tf-results > li[data-part="item"]:not([hidden]) [data-tf-card]').evaluateAll((cards) => cards.map((card) => card.dataset.collections));
  expect(shown.length).toBeGreaterThan(0);
  expect(shown.every((collections) => collections.split(' ').includes('mens-shoes'))).toBe(true);
  await expect(page.getByRole('button', { name: 'Remove filter: Mens Shoes' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('checkbox', { name: /Mens Shoes/ })).toBeChecked();
  await page.getByLabel('Sort by').selectOption('price-asc');
  await expect(page).toHaveURL(/sort=price-asc/);
  const prices = await page.locator('#tf-results > li[data-part="item"]:not([hidden]) [data-tf-card]').evaluateAll((cards) => cards.map((card) => Number(card.dataset.price)));
  expect(prices).toEqual([...prices].sort((a, b) => a - b));
});

test('390 px: Filter opens a modal drawer; Show N products closes it and focus returns', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  await page.goto('/collections/all');
  const open = page.getByRole('button', { name: 'Filter', exact: true });
  await open.click();
  const drawer = page.getByRole('dialog', { name: 'Filters' });
  await expect(drawer).toBeVisible();
  await drawer.getByRole('checkbox', { name: /In stock/ }).check();
  await expect(page).toHaveURL(/available=1/);
  await drawer.getByRole('button', { name: /^Show \d+ products?$/ }).click();
  await expect(drawer).toBeHidden();
  await expect(open).toBeFocused();
  await context.close();
});

test('quick view: "Choose options" opens a dialog with the variants; Escape closes it and focus returns', async ({ page }) => {
  await page.goto('/collections/all');
  const button = page.getByRole('button', { name: /^Choose options: / }).first();
  await button.focus();
  await page.keyboard.press('Enter');
  const dialog = page.locator('dialog.tf-quick-view');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('heading', { level: 2 })).toBeVisible();
  await expect(dialog.getByRole('group', { name: 'Options' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: /Add to cart|Sold out/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(button).toBeFocused();
});

test('quick add: a one-variant product goes in the cart and the cart drawer opens', async ({ page }) => {
  await page.goto('/collections/all');
  const add = page.getByRole('button', { name: /^Quick add: / }).first();
  await add.click();
  await expect(page.getByRole('dialog', { name: 'Cart' })).toBeVisible();
  await expect(page.locator('fct-cart .fct-cart-lines li').first()).toBeVisible();
});
