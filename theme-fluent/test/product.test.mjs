// Product page extras in a linkedom DOM: the lightbox, frequently bought together, recently viewed
import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom, json, routeFetch, settle } from '../../astro/test/dom.mjs';

const { document, window } = installDom();
const store = new Map();
const storage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.localStorage = storage;

const { galleryImages } = await import('../src/scripts/gallery.js');
const { openLightbox } = await import('../src/scripts/lightbox.js');
const { startBundle } = await import('../src/scripts/bundle.js');
const { rememberProduct, renderRecent, RECENT } = await import('../src/scripts/recent.js');
const { getClient } = await import('../../astro/src/client.js');
const { $cartOpen } = await import('../../astro/src/stores/cart.js');

const press = (node, key) => {
  const event = new Event('keydown', { bubbles: true });
  event.key = key;
  node.dispatchEvent(event);
};

function gallery() {
  document.body.innerHTML = `<div data-tf-gallery><button data-part="zoom-open"></button>
    <figure data-part="main" hidden><img src="a.jpg" srcset="a-300.jpg 300w" alt="Front"></figure>
    <figure data-part="main"><img src="b.jpg" alt="Back"></figure>
    <figure data-part="main" hidden><img src="c.jpg" alt="Side"></figure></div>`;
  return document.querySelector('[data-tf-gallery]');
}

test('the gallery\'s pictures, in order, with the one shown marked', () => {
  assert.deepEqual(galleryImages(gallery()).map((image) => [image.src, image.current]), [['a.jpg', false], ['b.jpg', true], ['c.jpg', false]]);
});

test('lightbox: opens on the picture shown, arrows and buttons move it, the count is announced, closing returns focus', () => {
  const root = gallery();
  const opener = root.querySelector('[data-part="zoom-open"]');
  let focused = null;
  opener.focus = () => (focused = 'opener');
  const box = openLightbox(root, opener);
  const dialog = box.box;
  dialog.close = () => {
    dialog.removeAttribute('open');
    dialog.dispatchEvent(new Event('close'));
  };
  const image = dialog.querySelector('[data-part="image"]');
  const count = dialog.querySelector('[data-part="count"]');
  assert.equal(image.getAttribute('src'), 'b.jpg');
  assert.equal(count.getAttribute('aria-live'), 'polite');
  assert.equal(count.textContent, '2 of 3');
  press(dialog, 'ArrowRight');
  assert.equal(image.getAttribute('src'), 'c.jpg');
  assert.equal(image.getAttribute('alt'), 'Side');
  dialog.querySelector('[data-part="next"]').click();
  assert.equal(count.textContent, '1 of 3', 'Past the last: back to the first.');
  assert.equal(image.getAttribute('srcset'), 'a-300.jpg 300w');
  press(dialog, 'ArrowLeft');
  assert.equal(count.textContent, '3 of 3');
  assert.equal(dialog.getAttribute('aria-label'), 'Product images');
  dialog.querySelector('[data-part="close"]').click();
  assert.equal(focused, 'opener');
});

test('lightbox: a swipe moves to the next picture; a tap zooms in', () => {
  const root = gallery();
  const { box } = openLightbox(root, null);
  const stage = box.querySelector('[data-part="stage"]');
  const pointer = (type, x) => {
    const event = new Event(type, { bubbles: true });
    event.clientX = x;
    event.clientY = 10;
    stage.dispatchEvent(event);
  };
  pointer('pointerdown', 300);
  pointer('pointerup', 200);
  assert.equal(box.querySelector('[data-part="count"]').textContent, '3 of 3');
  const click = new Event('click');
  click.clientX = 10;
  click.clientY = 10;
  stage.dispatchEvent(click);
  assert.ok(stage.hasAttribute('data-zoomed'));
  box.dispatchEvent(new Event('close'));
});

function bundle() {
  document.body.innerHTML = `<section data-tf-bundle data-product-id="7" data-currency="USD">
    <input type="checkbox" checked data-own data-variant-id="70" data-price="79.99" data-prices='{"70":"79.99","71":"89.99"}'>
    <input type="checkbox" checked data-variant-id="80" data-price="43.99">
    <input type="checkbox" checked data-variant-id="90" data-price="69.99">
    <strong data-part="total"></strong><button data-part="add"></button><p data-part="status"></p></section>`;
  // linkedom does not set .checked from the checked attribute of parsed HTML; a browser does
  document.querySelectorAll('[data-tf-bundle] input').forEach((input) => (input.checked = true));
  return document.querySelector('[data-tf-bundle]');
}

test('bundle: the total and the button follow the ticks; the product line follows the variant picked', () => {
  const root = bundle();
  startBundle(root);
  assert.equal(root.querySelector('[data-part="total"]').textContent, '$193.97');
  assert.equal(root.querySelector('[data-part="add"]').textContent, 'Add 3 items to cart');
  const [, cap] = root.querySelectorAll('input');
  cap.checked = false;
  cap.dispatchEvent(new Event('change', { bubbles: true }));
  assert.equal(root.querySelector('[data-part="total"]').textContent, '$149.98');
  assert.equal(root.querySelector('[data-part="add"]').textContent, 'Add 2 items to cart');
  document.dispatchEvent(new CustomEvent('fct:variant-change', { detail: { productId: 7, variantId: 71 } }));
  assert.equal(root.querySelector('[data-own]').getAttribute('data-variant-id'), '71');
  assert.equal(root.querySelector('[data-part="total"]').textContent, '$159.98');
});

test('bundle: the button adds each ticked item, then opens the cart', async () => {
  const root = bundle();
  getClient().tokenStore.set('cart_token', 'tok');
  const cart = { lines: [], item_count: 0, coupons: [], totals: { total: { amount: '0', currency_code: 'USD' } } };
  const calls = routeFetch({ 'GET cart': { cart }, 'POST cart/items': () => json(200, { cart }) });
  $cartOpen.set(false);
  startBundle(root);
  root.querySelector('[data-part="add"]').click();
  await settle(20);
  assert.deepEqual(calls.filter((call) => call.method === 'POST').map((call) => call.body.variation_id), [70, 80, 90]);
  assert.equal($cartOpen.get(), true);
});

test('recently viewed: newest first, no duplicates, at most 8; the current product left out; hidden when empty', () => {
  store.clear();
  for (let n = 1; n <= 10; n += 1) rememberProduct({ slug: `p${n}`, title: `P${n}`, image: '', price: '$1.00' }, storage);
  rememberProduct({ slug: 'p3', title: 'P3', image: '', price: '$1.00' }, storage);
  const list = JSON.parse(store.get(RECENT));
  assert.equal(list.length, 8);
  assert.deepEqual(list.slice(0, 3).map((item) => item.slug), ['p3', 'p10', 'p9']);
  document.body.innerHTML = `<section data-tf-recent data-limit="4" hidden><ul data-part="list"></ul></section>`;
  const section = document.querySelector('[data-tf-recent]');
  assert.equal(renderRecent(section, 'p3', storage, document), 4);
  assert.equal(section.hidden, false);
  assert.deepEqual([...section.querySelectorAll('a')].map((link) => link.getAttribute('href')), ['/products/p10', '/products/p9', '/products/p8', '/products/p7']);
  store.clear();
  rememberProduct({ slug: 'only', title: 'Only', image: '', price: '' }, storage);
  assert.equal(renderRecent(section, 'only', storage, document), 0);
  assert.equal(section.hidden, true);
});
