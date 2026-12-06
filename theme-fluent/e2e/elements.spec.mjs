// The element gallery: every variant renders, nothing shifts or overflows, the carousel and copy buttons work
import { test, expect } from '@playwright/test';

test.afterEach(async () => {
  await new Promise((resolve) => setTimeout(resolve, 3000));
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
  test(`/elements ${label}: indexable, every card variant, no overflow, CLS under 0.02`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/elements');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Element gallery');
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
    for (const look of ['minimal', 'overlay', 'horizontal', 'compact', 'editorial', 'bordered']) {
      await expect(page.locator(`#card-${look} .fct-product-card[data-variant="${look}"]`).first()).toBeVisible();
    }
    for (const layout of ['carousel', 'list', 'bento', 'staggered']) {
      await expect(page.locator(`.fct-product-grid[data-variant="${layout}"]`)).toHaveCount(1);
    }
    for (const look of ['full-bleed', 'centered', 'collage']) {
      await expect(page.locator(`.fct-hero[data-variant="${look}"]`)).toBeVisible();
    }
    for (const look of ['overlay', 'circles', 'chips']) {
      await expect(page.locator(`.fct-collection-tiles[data-variant="${look}"]`)).toBeVisible();
    }
    for (const part of ['.fct-banner', '.fct-image-text', '.fct-usp', '.fct-testimonials[data-variant="slider"]', '.fct-logo-strip', '.fct-newsletter[data-variant="banner"]']) {
      await expect(page.locator(part).first()).toBeVisible();
    }
    // Product page: the plan cards and compare table render; header and footer variants
    for (const look of ['logo-centered', 'minimal']) await expect(page.locator(`.fct-store-header[data-variant="${look}"]`)).toHaveCount(1);
    for (const look of ['compact', 'newsletter']) await expect(page.locator(`.fct-store-footer[data-variant="${look}"]`)).toHaveCount(1);
    await expect(page.locator('.fct-variant-picker[data-variant="plans"] [data-part="option"]').first()).toBeVisible();
    await expect(page.locator('.fct-variant-compare table')).toBeVisible();
    await expect(page.locator('.fct-product-info[data-variant="side-panel"]')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    const cls = await layoutShift(page);
    console.log(`CLS /elements ${label}: ${cls.toFixed(4)}`);
    expect(cls).toBeLessThan(0.02);
  });
}

test('/elements: the gallery switcher shows one layout at a time and its code line follows; a slider dot shows its picture', async ({ page }) => {
  await page.goto('/elements', { waitUntil: 'networkidle' });
  const switcher = page.locator('#gallery [data-tf-switcher]');
  await switcher.scrollIntoViewIfNeeded();
  const code = page.locator('#gallery .tf-code code');
  await expect(code).toHaveText('<ProductGallery product={product} />', { useInnerText: true });
  await switcher.getByRole('button', { name: 'grid-2col' }).click();
  await expect(switcher.getByRole('button', { name: 'grid-2col' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-tf-panel="thumbs-left"]')).toBeHidden();
  expect(await page.locator('[data-tf-panel="grid-2col"] [data-part="main"]:visible').count()).toBeGreaterThan(1);
  await expect(code).toHaveText('<ProductGallery product={product} variant="grid-2col" />');
  await switcher.getByRole('button', { name: 'slider' }).click();
  await expect(code).toHaveText('<ProductGallery product={product} variant="slider" />');
  const slider = page.locator('[data-tf-panel="slider"] .fct-product-gallery[data-variant="slider"]');
  const track = slider.locator('[data-part="track"]');
  await slider.locator('[data-part="thumb"][data-index="2"]').click();
  await expect.poll(() => track.evaluate((node) => node.scrollLeft)).toBeGreaterThan(0);
  await expect(slider.locator('[data-part="thumb"][data-index="2"]')).toHaveAttribute('aria-current', 'true');
});

test('/elements: the checkout previews switch by CSS alone (tabs, accordion); no checkout script on the page', async ({ page }) => {
  await page.goto('/elements');
  const tabs = page.locator('#checkout-payment li').nth(2);
  await tabs.scrollIntoViewIfNeeded();
  // The radio covers its label in these looks: check it as a click on the tab would
  await tabs.locator('input[value="paypal"]').check();
  await expect(tabs.locator('input[value="paypal"]')).toBeChecked();
  const accordion = page.locator('#checkout-payment li').nth(3);
  await accordion.locator('input[value="cash"]').check();
  // The form sits right under the chosen method
  const formTop = await accordion.locator('.fct-payment-form').evaluate((node) => node.getBoundingClientRect().top);
  const cashBottom = await accordion.locator('.fct-gateway:has(input[value="cash"])').evaluate((node) => node.getBoundingClientRect().bottom);
  expect(Math.abs(formTop - cashBottom)).toBeLessThan(2);
  expect(await page.evaluate(() => [...document.scripts].some((script) => /checkout/.test(script.src)))).toBe(false);
});

test('/elements: the carousel buttons move the row and turn off at the start; Copy copies the code line', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/elements');
  const row = page.locator('.fct-product-grid[data-variant="carousel"]');
  await row.scrollIntoViewIfNeeded();
  const prev = page.getByRole('button', { name: 'Previous products' });
  const next = page.getByRole('button', { name: 'Next products' });
  await expect(prev).toBeDisabled();
  await next.click();
  await expect.poll(() => row.evaluate((node) => node.scrollLeft)).toBeGreaterThan(0);
  await expect(prev).toBeEnabled();
  const copy = page.locator('#card-overlay [data-tf-copy]');
  await copy.click();
  await expect(copy).toHaveText('Copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('<ProductCard product={product} variant="overlay" imageRatio="portrait" />');
});
