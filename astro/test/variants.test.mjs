// Design variants of ProductCard and ProductGrid: the attributes and parts a variant adds, and defaults unchanged
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { astroRenderer } from './render.mjs';
import { image, product, usd, variant } from './fixtures.mjs';

let renderer;
before(async () => (renderer = await astroRenderer()));
after(() => renderer?.close());
const render = (...args) => renderer.render(...args);
const count = (html, needle) => html.split(needle).length - 1;
const sale = () => product({ variants: [variant(1, { compare_at_price: usd('30.00') })] });

test('a card with no variant renders as before: no data-variant, no ratio, the flag over the picture', async () => {
  const html = await render('ProductCard', { product: sale() });
  assert.doesNotMatch(html, /data-variant=/);
  assert.doesNotMatch(html, /data-ratio=/);
  assert.match(html, /data-part="media"[^>]*>[\s\S]*data-part="flag" data-flag="sale"[\s\S]*<\/div>\s*<div data-part="body">/);
  assert.doesNotMatch(html, /data-part="excerpt"|data-part="swatches"|data-part="quick-add"/);
  const standard = await render('ProductCard', { product: sale(), variant: 'standard' });
  assert.doesNotMatch(standard, /data-variant=/, '"standard" is the default look.');
});

test('every card variant sets data-variant; imageRatio sets data-ratio', async () => {
  for (const look of ['minimal', 'overlay', 'horizontal', 'compact', 'editorial', 'bordered']) {
    const html = await render('ProductCard', { product: product(), variant: look });
    assert.match(html, new RegExp(`data-variant="${look}"`), look);
  }
  assert.match(await render('ProductCard', { product: product(), imageRatio: 'landscape' }), /data-ratio="landscape"/);
});

test('editorial: the short description as plain text, a portrait picture unless told otherwise', async () => {
  const html = await render('ProductCard', { product: product({ excerpt: '<p>Slow, <em>even</em> pours.</p>' }), variant: 'editorial' });
  assert.match(html, /<p data-part="excerpt">Slow, even pours\.<\/p>/);
  assert.match(html, /data-ratio="portrait"/);
  assert.match(await render('ProductCard', { product: product(), variant: 'editorial', imageRatio: 'square' }), /data-ratio="square"/);
  assert.doesNotMatch(await render('ProductCard', { product: product(), variant: 'overlay' }), /data-part="excerpt"/, 'Only editorial shows it.');
});

test('horizontal and compact cards show Sale / Sold out as a text badge by the price, not over the picture', async () => {
  for (const look of ['horizontal', 'compact']) {
    const html = await render('ProductCard', { product: sale(), variant: look });
    assert.equal(count(html, 'data-part="flag"'), 1, look);
    assert.match(html, /data-part="meta"[\s\S]*data-part="flag" data-flag="sale" data-inline/, look);
  }
  const soldOut = await render('ProductCard', { product: product({ in_stock: false, variants: [variant(1, { in_stock: false })] }), variant: 'compact' });
  assert.match(soldOut, /data-flag="sold-out" data-inline>Sold out/);
});

test('showRating={false} hides the stars', async () => {
  assert.match(await render('ProductCard', { product: product() }), /data-part="rating"/);
  assert.doesNotMatch(await render('ProductCard', { product: product(), showRating: false }), /data-part="rating"/);
});

test('showSwatches: up to five variant pictures, then +N; nothing when no variant has a picture', async () => {
  const many = product({ variants: Array.from({ length: 7 }, (_, index) => variant(index + 1, { image: image(10 + index) })) });
  const html = await render('ProductCard', { product: many, showSwatches: true });
  assert.equal(count(html.split('data-part="swatches"')[1] || '', '<img'), 5);
  assert.match(html, /data-part="more">\+2</);
  assert.match(html, /aria-label="7 options"/);
  assert.doesNotMatch(await render('ProductCard', { product: product(), showSwatches: true }), /data-part="swatches"/);
});

test('quickAdd: Add to cart for a one-variant product (outside the link); Choose options for one with variants; none when sold out', async () => {
  const one = await render('ProductCard', { product: product(), quickAdd: true });
  assert.match(one, /<\/a>\s*<fct-add-to-cart variation-id="1" quantity="1" data-part="quick-add">/, 'A button is never inside the card link.');
  assert.match(one, /aria-label="Add Pour-over kettle to cart"/);
  const options = await render('ProductCard', { product: product({ variants: [variant(1), variant(2)] }), quickAdd: true });
  assert.match(options, /<a class="fct-button" data-variant="secondary" data-part="quick-add" href="\/products\/kettle"[^>]*>Choose options/);
  const soldOut = await render('ProductCard', { product: product({ in_stock: false, variants: [variant(1, { in_stock: false })] }), quickAdd: true });
  assert.doesNotMatch(soldOut, /data-part="quick-add"/);
});

test('a grid with no variant renders as before; columns and variant set their attributes', async () => {
  const plain = await render('ProductGrid', { products: [product()] });
  assert.doesNotMatch(plain, /data-variant=|data-columns=|data-fct-carousel|fct-carousel-controls/);
  assert.match(await render('ProductGrid', { products: [product()], columns: 4 }), /data-columns="4"/);
  for (const layout of ['list', 'bento', 'staggered']) {
    assert.match(await render('ProductGrid', { products: [product()], variant: layout }), new RegExp(`class="fct-product-grid"[^>]*data-variant="${layout}"`), layout);
  }
});

test('card passes ProductCard options to every card; a list shows horizontal cards unless told otherwise', async () => {
  const html = await render('ProductGrid', { products: [product(), product({ id: 8, slug: 'mug' })], card: { variant: 'minimal', imageRatio: 'square' } });
  assert.equal(count(html, 'data-variant="minimal"'), 2);
  assert.equal(count(html, 'data-ratio="square"'), 2);
  assert.equal(count(await render('ProductGrid', { products: [product()], variant: 'list' }), 'data-variant="horizontal"'), 1);
  assert.equal(count(await render('ProductGrid', { products: [product()], variant: 'list', card: { variant: 'compact' } }), 'data-variant="compact"'), 1);
});

test('carousel: a focusable, labelled row and Previous / Next buttons that control it', async () => {
  const html = await render('ProductGrid', { products: [product()], variant: 'carousel', listName: 'New arrivals' });
  const id = /id="(fct-carousel-new_arrivals)"/.exec(html);
  assert.ok(id, 'A stable id from the list name.');
  assert.match(html, /tabindex="0"/);
  assert.match(html, /aria-label="New arrivals"/);
  assert.match(html, new RegExp(`data-fct-carousel-prev aria-controls="${id[1]}" aria-label="Previous products"`));
  assert.match(html, new RegExp(`data-fct-carousel-next aria-controls="${id[1]}" aria-label="Next products"`));
});
