// Search and sharing tags of the built pages: read-only on the store
import { test, expect } from './fixtures.mjs';

const PAUSE_MS = 3000;
// Same pacing as the other browse specs: the store limits storefront calls per IP
test.afterEach(async () => {
  await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
});

test('a product page has its canonical URL, share tags, and valid Product and BreadcrumbList JSON-LD', async ({ page }) => {
  await page.goto('/products');
  const href = await page.locator('#grid .fct-product-card a').first().getAttribute('href');
  await page.goto(href);

  const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
  expect(new URL(canonical).pathname).toBe(new URL(href, page.url()).pathname.replace(/\/?$/, '/'));
  await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'product');
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /^https?:\/\//);
  await expect(page.locator('meta[property="product:price:amount"]')).toHaveAttribute('content', /^\d+(\.\d+)?$/);
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);

  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  const data = blocks.map((text) => JSON.parse(text));
  const product = data.find((item) => item['@type'] === 'Product');
  expect(product.name).toBeTruthy();
  expect(product.description).not.toMatch(/<[a-z]/i);
  expect(['Offer', 'AggregateOffer']).toContain(product.offers['@type']);
  expect(product.offers.priceCurrency).toMatch(/^[A-Z]{3}$/);
  expect(product.offers.url).toBe(canonical);
  if ('aggregateRating' in product) {
    expect(product.aggregateRating.reviewCount).toBeGreaterThanOrEqual(1);
  }
  const crumbs = data.find((item) => item['@type'] === 'BreadcrumbList');
  expect(crumbs.itemListElement.map((item) => item.position)).toEqual([1, 2, 3]);
  expect(crumbs.itemListElement[2].item).toBe(canonical);
});

test('robots.txt points to the sitemap; the sitemap lists catalog pages only; private pages are noindex', async ({ page, request }) => {
  const robots = await (await request.get('/robots.txt')).text();
  const sitemapUrl = /^Sitemap: (.+)$/m.exec(robots)[1];
  const index = await (await request.get(new URL(sitemapUrl).pathname)).text();
  const first = /<loc>([^<]+)<\/loc>/.exec(index)[1];
  const urls = [...(await (await request.get(new URL(first).pathname)).text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => new URL(match[1]).pathname);
  expect(urls).toContain('/products/');
  expect(urls.some((path) => path.startsWith('/products/') && path !== '/products/')).toBe(true);
  expect(urls.filter((path) => /^\/(account|checkout|receipt|status)(\/|$)/.test(path))).toEqual([]);

  await page.goto('/status');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
});
