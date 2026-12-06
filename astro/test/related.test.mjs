// RelatedProducts: the selection rules, and the section it renders
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { astroRenderer } from './render.mjs';
import { product } from './fixtures.mjs';
import { relatedProducts } from '../src/related.js';

const col = (slug) => ({ id: slug.length, slug, name: slug, type: 'category' });
const p = (id, collections, extra = {}) => product({ id, slug: 'p' + id, title: 'P' + id, collections: collections.map(col), ...extra });

const current = p(1, ['mugs', 'kitchen']);
const catalog = [
  current,
  p(2, ['shoes']),
  p(3, ['kitchen']),
  p(4, ['mugs', 'kitchen']),
  p(5, ['mugs'], { in_stock: false }),
  p(6, []),
  p(7, ['mugs']),
  p(8, ['hats']),
];
const ids = (list) => list.map((item) => item.id);

test('same collection first (most shared first), then the catalog in its order; never itself, never sold out; 4 by default', () => {
  assert.deepEqual(ids(relatedProducts(current, catalog)), [4, 3, 7, 2]);
});

test('ties keep catalog order, and the limit is respected', () => {
  assert.deepEqual(ids(relatedProducts(current, catalog, { limit: 2 })), [4, 3]);
  assert.deepEqual(ids(relatedProducts(current, catalog, { limit: 6 })), [4, 3, 7, 2, 6, 8]);
  assert.deepEqual(relatedProducts(current, catalog, { limit: 0 }), []);
});

test('a product with no collection gets the catalog in order; a catalog of one gets nothing', () => {
  assert.deepEqual(ids(relatedProducts(p(6, []), catalog)), [1, 2, 3, 4]);
  assert.deepEqual(relatedProducts(current, [current]), []);
});

let renderer;
before(async () => (renderer = await astroRenderer()));
after(() => renderer?.close());

test('RelatedProducts renders a titled grid of the chosen cards, named for analytics; nothing when none qualify', async () => {
  const html = await renderer.render('RelatedProducts', { product: current, products: catalog });
  assert.match(html, /<section class="fct-related-products" aria-labelledby="fct-related-1">/);
  assert.match(html, /<h2 id="fct-related-1" data-part="title">You may also like<\/h2>/);
  assert.match(html, /data-fct-list-id="related_products" data-fct-list-name="Related products"/);
  assert.deepEqual([...html.matchAll(/data-product-id="(\d+)"/g)].map((match) => Number(match[1])), [4, 3, 7, 2]);
  assert.equal((await renderer.render('RelatedProducts', { product: current, products: [current] })).trim(), '');
});
