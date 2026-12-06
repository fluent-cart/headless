// Product structured data: valid JSON-LD with the fields Google reads
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { astroRenderer } from './render.mjs';
import { image, product, usd, variant } from './fixtures.mjs';
import { plainText, productJsonLd } from '../src/seo.js';

let renderer;
before(async () => (renderer = await astroRenderer()));
after(() => renderer?.close());

const URL_ = 'https://shop.example/products/kettle';
/** Every JSON-LD block of the rendered HTML, parsed */
async function blocks(props) {
  const html = await renderer.render('ProductSchema', props);
  return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((match) => JSON.parse(match[1]));
}

test('a simple product: Product with name, plain-text description, images, sku, brand, one Offer and its rating', async () => {
  const [data] = await blocks({
    product: product({
      variants: [variant(1, { sku: 'KET-1', price: usd('49.50') })],
      price_range: { min: usd('49.50'), max: usd('49.50') },
      collections: [{ id: 3, slug: 'gear', name: 'Gear', type: 'category' }, { id: 9, slug: 'hario', name: 'Hario', type: 'brand' }],
      description: '<p>Steel <strong>kettle</strong> &amp; lid.</p><ul><li>1&nbsp;litre</li></ul>',
    }),
    url: URL_,
  });
  assert.equal(data['@context'], 'https://schema.org');
  assert.equal(data['@type'], 'Product');
  assert.equal(data.name, 'Pour-over kettle');
  assert.equal(data.description, 'Steel kettle & lid. 1 litre');
  assert.deepEqual(data.image, ['https://shop.example.com/img-1.jpg', 'https://shop.example.com/img-2.jpg']);
  assert.equal(data.sku, 'KET-1');
  assert.deepEqual(data.brand, { '@type': 'Brand', name: 'Hario' });
  assert.deepEqual(data.offers, { '@type': 'Offer', priceCurrency: 'USD', price: '49.50', availability: 'https://schema.org/InStock', url: URL_, sku: 'KET-1' });
  assert.deepEqual(data.aggregateRating, { '@type': 'AggregateRating', ratingValue: 4.6, reviewCount: 12 });
});

test('a variant range: AggregateOffer with lowPrice, highPrice and the count; sold out shows OutOfStock', async () => {
  const [data] = await blocks({
    product: product({ variants: [variant(1), variant(2, { price: usd('35.00') })], price_range: { min: usd('20.00'), max: usd('35.00') }, in_stock: false }),
    url: URL_,
  });
  assert.deepEqual(data.offers, { '@type': 'AggregateOffer', priceCurrency: 'USD', lowPrice: '20.00', highPrice: '35.00', offerCount: 2, availability: 'https://schema.org/OutOfStock', url: URL_ });
  assert.equal(data.sku, undefined, 'No SKU on the default variant: none given.');
});

test('a product with no reviews has no aggregateRating; no brand, no image list when there are none', async () => {
  const [data] = await blocks({ product: product({ rating: { average: 0, count: 0 }, images: [], collections: [] }), url: URL_ });
  assert.equal('aggregateRating' in data, false);
  assert.equal('brand' in data, false);
  assert.equal('image' in data, false);
  assert.ok(data.offers.price, 'The required offer fields stay.');
});

test('crumbs make a BreadcrumbList with absolute URLs; the last crumb is this page', async () => {
  const [, crumbs] = await blocks({ product: product(), url: URL_, crumbs: [{ name: 'Home', url: '/' }, { name: 'Shop', url: '/products' }, { name: 'Pour-over kettle' }] });
  assert.equal(crumbs['@type'], 'BreadcrumbList');
  assert.deepEqual(crumbs.itemListElement, [
    { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://shop.example/' },
    { '@type': 'ListItem', position: 2, name: 'Shop', item: 'https://shop.example/products' },
    { '@type': 'ListItem', position: 3, name: 'Pour-over kettle', item: URL_ },
  ]);
});

test('no text can close the script tag: "<" is escaped in the JSON', async () => {
  const html = await renderer.render('ProductSchema', { product: product({ title: 'Kettle </script><script>alert(1)</script>' }), url: URL_ });
  assert.equal(html.split('</script>').length - 1, 1, 'Only the block\'s own closing tag.');
  const [data] = await blocks({ product: product({ title: 'A <b> title' }), url: URL_ });
  assert.equal(data.name, 'A <b> title');
});

test('plainText decodes numeric entities and drops scripts', () => {
  assert.equal(plainText('<p>Caf&#233; &#x2014; <script>x()</script>open</p>'), 'Café — open');
  assert.equal(productJsonLd(product({ description: '', excerpt: 'Slow pours.' })).description, 'Slow pours.');
});
