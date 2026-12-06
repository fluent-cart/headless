// The theme's home page in a real browser: no layout shift in any preset at two sizes, and keyboard use
import { test, expect } from '@playwright/test';

const PAUSE_MS = 3000;
test.afterEach(async () => {
  await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
});

const SIZES = [
  ['desktop', { viewport: { width: 1280, height: 900 } }],
  ['390', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }],
];

for (const preset of ['plain', 'bold', 'luxe'])
for (const [size, options] of SIZES) {
  test(`home, ${preset}, ${size}: CLS under 0.02 while it loads and the slideshow turns`, async ({ browser }) => {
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
    await page.goto(`/?preset=${preset}`);
    await expect(page.locator('[data-tf-slideshow]')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-preset', preset);
    // Past one slide change (6 s) and the announcement's first turn (5 s)
    await page.waitForTimeout(6800);
    const { cls, shifts } = await page.evaluate(() => ({ cls: window.__cls, shifts: window.__shifts }));
    console.log(`CLS home ${preset} ${size}: ${cls.toFixed(4)}`);
    expect(cls, shifts.join('\n')).toBeLessThan(0.02);
    // Nothing wider than the screen (a chip row or a swatch row once widened the whole page)
    const widths = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    expect(widths[0], 'page width vs. viewport').toBeLessThanOrEqual(widths[1]);
    await context.close();
  });
}

test('desktop keyboard: the Shop menu opens with Enter, Escape closes it and focus returns', async ({ page }) => {
  await page.goto('/');
  const toggle = page.getByRole('button', { name: 'Shop' });
  await toggle.focus();
  await page.keyboard.press('Enter');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  const panel = page.locator('#tf-mega');
  await expect(panel).toBeVisible();
  await page.keyboard.press('Tab');
  // The image link repeats the heading link and is out of the tab order
  await expect(panel.locator('a:not([tabindex="-1"])').first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(toggle).toBeFocused();
});

test('390 px: the menu button opens the drawer with every collection; Escape closes it and focus returns', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  await page.goto('/');
  const button = page.getByRole('button', { name: 'Menu' });
  await expect(button).toBeVisible();
  await button.click();
  const drawer = page.getByRole('dialog', { name: 'Menu' });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole('link', { name: /^Shop all \d+$/ })).toBeVisible();
  await expect(drawer.getByRole('link', { name: /Menswear \d+/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden();
  await expect(button).toBeFocused();
  await expect(button).toHaveAttribute('aria-expanded', 'false');
  await context.close();
});

test('slideshow: labelled controls; pause stops it; the dots never cover the copy at 390 px', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  await page.goto('/');
  const pause = page.getByRole('button', { name: 'Pause slideshow' });
  await expect(page.getByRole('button', { name: /^Show slide 1:/ })).toBeVisible();
  await pause.click();
  await expect(page.getByRole('button', { name: 'Play slideshow' })).toBeVisible();
  const current = await page.locator('[data-part="slide"][data-active]').getAttribute('aria-label');
  await page.waitForTimeout(6500);
  await expect(page.locator('[data-part="slide"][data-active]')).toHaveAttribute('aria-label', current);
  const copy = await page.locator('[data-part="slide"][data-active] .tf-slide-copy').boundingBox();
  const controls = await page.locator('.tf-hero-controls').boundingBox();
  expect(controls.y).toBeGreaterThanOrEqual(copy.y + copy.height - 1);
  await context.close();
});

test('the announcement bar closes and stays closed on the next page, with no flash', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Dismiss announcements' }).click();
  await expect(page.getByRole('region', { name: 'Announcements' })).toBeHidden();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-announce-dismissed', '');
  await expect(page.getByRole('region', { name: 'Announcements' })).toBeHidden();
});
