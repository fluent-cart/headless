// Product search on a real store: the header icon, the live combobox, the search page. Read-only
import { test, expect } from './fixtures.mjs';

const PAUSE_MS = 3000;
// Same pacing as the other browse specs: the store limits storefront calls per IP
test.afterEach(async () => {
  await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
});

/** A word from the first product title: a query the store has a match for */
async function aQuery(page) {
  await page.goto('/products');
  const title = await page.locator('#grid .fct-product-card [data-part="title"]').first().textContent();
  return title.trim().split(/\s+/).find((word) => word.length >= 3) ?? title.trim().slice(0, 3);
}

for (const [name, options] of [['desktop', { viewport: { width: 1280, height: 900 } }], ['mobile 390×844', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]]) {
  test(`header search on ${name}: no layout shift on load, the icon opens the field, results come as you type`, async ({ browser }) => {
    const context = await browser.newContext(options);
    const page = await context.newPage();
    const query = await aQuery(page);

    await page.addInitScript(() => {
      window.__cls = 0;
      window.__shifts = [];
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (!entry.hadRecentInput) {
            window.__cls += entry.value;
            window.__shifts.push(entry.sources.map((source) => source.node && source.node.nodeName).join(','));
          }
        }
      }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto('/');
    const toggle = page.locator('.fct-store-header [data-part="toggle"]');
    await expect(toggle).toBeVisible();
    const before = await toggle.boundingBox();
    await page.waitForTimeout(1500);
    const { cls, shifts } = await page.evaluate(() => ({ cls: window.__cls, shifts: window.__shifts }));
    expect(cls, `shifts: ${shifts.join(' | ')}`).toBeLessThan(0.01);
    expect(await toggle.boundingBox()).toEqual(before);

    await toggle.click();
    const input = page.getByRole('combobox', { name: 'Search products' });
    await expect(input).toBeFocused();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await input.pressSequentially(query, { delay: 40 });
    const listbox = page.getByRole('listbox', { name: 'Products' });
    await expect(listbox).toBeVisible();
    await expect(input).toHaveAttribute('aria-expanded', 'true');
    await expect(listbox.getByRole('option').first()).toBeVisible();
    await expect(listbox.getByRole('option').last()).toHaveText(new RegExp(`See all results for “${query}”`));

    await input.press('ArrowDown');
    const first = listbox.getByRole('option').first();
    await expect(first).toHaveAttribute('aria-selected', 'true');
    await expect(input).toHaveAttribute('aria-activedescendant', await first.getAttribute('id'));
    await page.screenshot({ path: `test-results/search-${name.split(' ')[0]}.png` });
    await input.press('Enter');
    await expect(page).toHaveURL(/\/products\/[^/?]+\/?$/);
    await context.close();
  });
}

test('the search page lists the matching products from the built cards, and says when nothing matches', async ({ page }) => {
  const query = await aQuery(page);
  await page.goto(`/search?q=${encodeURIComponent(query)}`);
  await expect(page.locator('#search-title')).toHaveText(`Results for “${query}”`);
  const cards = page.locator('#results .fct-product-card:visible');
  await expect(cards.first()).toBeVisible();
  const titles = await cards.locator('[data-part="title"]').allTextContents();
  expect(titles.filter((title) => !title.toLowerCase().includes(query.toLowerCase())), `query "${query}", titles ${JSON.stringify(titles)}`).toEqual([]);
  await expect(page.locator('#search-status')).toHaveText(/^\d+ products?$/);
  await expect(page.getByRole('combobox')).toHaveValue(query);

  await page.goto('/search?q=zzqxzzqx');
  await expect(page.locator('#results [data-part="empty"]')).toBeVisible();
  await expect(page.locator('#results .fct-product-card:visible')).toHaveCount(0);
});
