// GA4 ecommerce events: dataLayer pushes and the 'fct:analytics' DOM event, from every element
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { installDom, json, routeFetch, settle } from './dom.mjs';
import { checkoutRoutes, manifestFields } from './checkout-fixtures.mjs';

const { document, window } = installDom();
const session = new Map();
globalThis.sessionStorage = { getItem: (k) => (session.has(k) ? session.get(k) : null), setItem: (k, v) => session.set(k, String(v)), removeItem: (k) => session.delete(k) };
globalThis.window = window;
// linkedom has no IntersectionObserver: lists count as seen when observed
let observed = [];
globalThis.IntersectionObserver = class {
  constructor(callback) { this.callback = callback; }
  observe(target) { observed.push(() => this.callback([{ target, isIntersecting: true }])); }
  unobserve() {}
};

const { getClient } = await import('../../elements/src/client.js');
const { $cart, $cartOpen } = await import('../../elements/src/stores/cart.js');
const analytics = await import('../../elements/src/analytics.js');
const { startAnalytics } = await import('../../elements/src/analytics-dom.js');
await import('../../elements/src/elements/index.js');
await import('../../elements/src/elements/checkout.js');
const { trackPurchase } = await import('../../elements/src/elements/receipt.js');
await import('../../elements/src/elements/sign-in.js');

const usd = (amount) => ({ amount, currency_code: 'USD' });
const line = (extra = {}) => ({
  key: '12', variation_id: 12, product_id: 7, sku: 'KET-STEEL', title: 'Kettle', variant_title: 'Steel', quantity: 1,
  unit_price: usd('40.00'), subtotal: usd('40.00'), discount: usd('0.00'), total: usd('40.00'), image: null,
  payment_type: 'onetime', subscription: null, in_stock: true, ...extra,
});
const cartOf = (lines) => ({
  lines, item_count: lines.reduce((n, l) => n + l.quantity, 0), coupons: [], requires_shipping: true, reverse_charge: false,
  totals: { subtotal: usd('40.00'), discount: usd('0.00'), shipping: usd('0.00'), tax: usd('0.00'), fees: usd('0.00'), total: usd('40.00') },
});

/** Every event sent, from the dataLayer, and every 'fct:analytics' DOM event */
let heard = [];
document.addEventListener('fct:analytics', (event) => heard.push(event.detail));
const events = () => window.dataLayer.filter((entry) => entry.event);
const last = (name) => events().filter((entry) => entry.event === name).at(-1);

beforeEach(() => {
  window.dataLayer = [];
  heard = [];
  observed = [];
  delete globalThis.FCT_ANALYTICS;
  document.documentElement.removeAttribute('data-fct-analytics');
  getClient().tokenStore.set('cart_token', 'tok');
  $cartOpen.set(false);
});

test('item_id is the SKU, else the variant id as a string, in one helper', () => {
  assert.equal(analytics.itemId({ sku: 'KET-STEEL', id: 12 }), 'KET-STEEL');
  assert.equal(analytics.itemId({ sku: null, id: 12 }), '12');
  assert.equal(analytics.cartLineItem(line({ sku: null })).item_id, '12');
  assert.equal(analytics.receiptLineItem({ variation_id: 12, sku: 'KET-STEEL', title: 'Kettle', variation_title: 'Steel', quantity: 1, unit_price: usd('40.00'), total: usd('40.00') }).item_id, 'KET-STEEL');
});

test('each event clears ecommerce first, then pushes { event, ecommerce }, and the DOM event carries the same', () => {
  analytics.track('view_cart', { currency: 'USD', value: 1, items: [] });
  assert.deepEqual(window.dataLayer, [{ ecommerce: null }, { event: 'view_cart', ecommerce: { currency: 'USD', value: 1, items: [] } }]);
  assert.deepEqual(heard, [{ event: 'view_cart', ecommerce: { currency: 'USD', value: 1, items: [] } }]);
});

test('the off switch: data-fct-analytics="off" or FCT_ANALYTICS = false sends nothing', () => {
  document.documentElement.setAttribute('data-fct-analytics', 'off');
  analytics.track('view_cart', { items: [] });
  document.documentElement.removeAttribute('data-fct-analytics');
  globalThis.FCT_ANALYTICS = false;
  analytics.trackEvent('login', { method: 'email_code' });
  assert.deepEqual(window.dataLayer, []);
  assert.deepEqual(heard, []);
});

test('the analytics code makes no network call', () => {
  for (const file of ['../../elements/src/analytics.js', '../../elements/src/analytics-dom.js']) {
    const source = readFileSync(new URL(file, import.meta.url), 'utf8');
    assert.doesNotMatch(source, /\bfetch\(|sendBeacon|XMLHttpRequest|new Image\(/, file);
  }
});

test('view_item_list once per list when it comes on screen, select_item on a card click, view_item on a product page', () => {
  const item = (id, name) => JSON.stringify({ item_id: id, item_name: name, price: 20, quantity: 1 });
  document.body.innerHTML = `
    <ul data-fct-list-id="featured_new_in" data-fct-list-name="New in">
      <li><article data-fct-item='${item('KET', 'Kettle')}'><a href="/products/kettle">Kettle</a></article></li>
      <li hidden><article data-fct-item='${item('CUP', 'Cup')}'><a href="/products/cup">Cup</a></article></li>
      <li><article data-fct-item='${item('7', 'Mug')}'><a href="/products/mug">Mug</a></article></li>
    </ul>
    <div data-fct-view-item='${JSON.stringify({ currency: 'USD', value: 20, items: [{ item_id: 'KET', item_name: 'Kettle', price: 20, quantity: 1 }] })}'></div>`;
  startAnalytics(document.body);
  observed.forEach((fire) => fire());
  observed.forEach((fire) => fire());

  const lists = events().filter((entry) => entry.event === 'view_item_list');
  assert.equal(lists.length, 1, 'Once per list.');
  assert.equal(lists[0].ecommerce.item_list_name, 'New in');
  assert.deepEqual(lists[0].ecommerce.items.map((entry) => [entry.item_id, entry.index]), [['KET', 0], ['7', 1]], 'Hidden cards are not shown, so not sent.');

  document.body.querySelectorAll('a')[2].dispatchEvent(new Event('click', { bubbles: true }));
  const select = last('select_item');
  assert.equal(select.ecommerce.item_list_id, 'featured_new_in');
  assert.deepEqual(select.ecommerce.items.map((entry) => [entry.item_id, entry.index, entry.item_list_name]), [['7', 1, 'New in']]);

  assert.deepEqual(last('view_item').ecommerce, { currency: 'USD', value: 20, items: [{ item_id: 'KET', item_name: 'Kettle', price: 20, quantity: 1 }] });
});

test('add_to_cart: the line added, with its SKU, price from the API and the product category', async () => {
  $cart.set(cartOf([]));
  routeFetch({ 'GET cart': { cart: cartOf([]) }, 'POST cart/items': () => json(200, { cart: cartOf([line({ quantity: 2 })]) }) });
  document.body.innerHTML = `<div data-fct-product='{"item_category":"Gear","item_brand":"Hario"}'><fct-add-to-cart variation-id="12" quantity="2"></fct-add-to-cart></div>`;
  await settle();
  document.querySelector('fct-add-to-cart button').click();
  await settle(10);

  assert.deepEqual(last('add_to_cart').ecommerce, {
    currency: 'USD',
    value: 80,
    items: [{ item_id: 'KET-STEEL', item_name: 'Kettle', item_variant: 'Steel', price: 40, quantity: 2, item_category: 'Gear', item_brand: 'Hario' }],
  });
});

test('the drawer: view_cart on open; remove_from_cart for a removed line and a lowered quantity; add_to_cart for a raised one', async () => {
  const two = line({ quantity: 3, subtotal: usd('120.00'), total: usd('120.00') });
  $cart.set(cartOf([two]));
  routeFetch({
    'GET cart': { cart: cartOf([two]) },
    'PATCH cart/items/12': (body) => json(200, { cart: cartOf([line({ quantity: body.quantity })]) }),
    'DELETE cart/items/12': () => json(200, { cart: cartOf([]) }),
  });
  document.body.innerHTML = '<fct-cart></fct-cart>';
  await settle();
  $cartOpen.set(true);
  // Analytics loads on the first event
  await settle();
  assert.deepEqual(last('view_cart').ecommerce, { currency: 'USD', value: 120, items: [{ item_id: 'KET-STEEL', item_name: 'Kettle', item_variant: 'Steel', price: 40, quantity: 3 }] });

  document.querySelector('[aria-label="Decrease quantity"]').click();
  await settle(10);
  assert.equal(last('remove_from_cart').ecommerce.items[0].quantity, 1);
  assert.equal(last('remove_from_cart').ecommerce.value, 40);

  document.querySelector('[aria-label="Increase quantity"]').click();
  await settle(10);
  assert.equal(last('add_to_cart').ecommerce.items[0].quantity, 1);

  const before = events().filter((entry) => entry.event === 'remove_from_cart').length;
  document.querySelector('.fct-remove').click();
  await settle(10);
  const removes = events().filter((entry) => entry.event === 'remove_from_cart');
  assert.equal(removes.length, before + 1);
  assert.equal(removes.at(-1).ecommerce.items[0].quantity, 3);
});

/** A checkout on a one-line cart: begin_checkout, then a rate pick and Pay */
async function checkout() {
  const cart = cartOf([line()]);
  $cart.set(cart);
  const base = checkoutRoutes();
  routeFetch({
    ...base,
    'GET cart': { cart },
    'GET cart/shipping-rates': { rates: [{ id: '3', title: 'Standard', cost: usd('5.00'), selected: true }, { id: '4', title: 'Express', cost: usd('12.00'), selected: false }], message: null },
    'PUT cart/shipping-rate': () => json(200, { cart }),
    'PATCH cart/customer': () => json(200, { cart }),
    'POST checkout': () => json(200, { order_uuid: 'o-1', receipt_token: 'rt', payment_session: { type: 'complete', gateway: 'offline_payment' } }),
  });
  document.body.innerHTML = '<fct-checkout receipt-url="/receipt"></fct-checkout>';
  await settle(30);
  return document.querySelector('fct-checkout');
}

test('the checkout: begin_checkout once, add_shipping_info on a rate pick, add_payment_info on Pay', async () => {
  const element = await checkout();
  assert.equal(events().filter((entry) => entry.event === 'begin_checkout').length, 1);
  assert.deepEqual(last('begin_checkout').ecommerce, { currency: 'USD', value: 40, items: [{ item_id: 'KET-STEEL', item_name: 'Kettle', item_variant: 'Steel', price: 40, quantity: 1 }] });

  const express = element.querySelector('#fct-rate-4');
  express.checked = true;
  express.dispatchEvent(new Event('change'));
  await settle(10);
  assert.equal(last('add_shipping_info').ecommerce.shipping_tier, 'Express');

  element.navigate = () => {};
  const set = (name, value) => {
    const input = element.querySelector(`[name="${name}"]`);
    if (input.type === 'checkbox') input.checked = true; else input.value = value;
  };
  set('billing_email', 'ann@example.test');
  set('billing_full_name', 'Ann');
  set('agree_terms', 'yes');
  element.querySelector('.fct-pay').click();
  await settle(20);
  assert.equal(last('add_payment_info').ecommerce.payment_type, 'offline_payment');
});

const order = (extra = {}) => ({
  uuid: 'o-9', invoice_no: 'INV-9', status: 'processing', payment_status: 'paid', payment_method: 'stripe', currency_code: 'USD',
  lines: [{ variation_id: 12, sku: 'KET-STEEL', title: 'Kettle', variation_title: 'Steel', quantity: 2, unit_price: usd('40.00'), total: usd('80.00') }],
  totals: { subtotal: usd('80.00'), discount: usd('0.00'), shipping: usd('5.00'), tax: usd('6.40'), total: usd('91.40'), paid: usd('91.40') },
  ...extra,
});

test('purchase: transaction id, value without tax and shipping, tax, shipping and items; once per order', () => {
  session.clear();
  trackPurchase(order());
  trackPurchase(order());
  const purchases = events().filter((entry) => entry.event === 'purchase');
  assert.equal(purchases.length, 1, 'A reload sends nothing.');
  assert.deepEqual(purchases[0].ecommerce, {
    transaction_id: 'INV-9', currency: 'USD', value: 80, tax: 6.4, shipping: 5,
    items: [{ item_id: 'KET-STEEL', item_name: 'Kettle', item_variant: 'Steel', price: 40, quantity: 2 }],
  });

  trackPurchase(order({ uuid: 'o-10', invoice_no: 'INV-10', payment_status: 'pending' }));
  assert.equal(events().filter((entry) => entry.event === 'purchase').length, 1, 'A pending card payment waits.');
  trackPurchase(order({ uuid: 'o-11', invoice_no: 'INV-11', payment_status: 'pending', payment_method: 'offline_payment' }));
  assert.equal(last('purchase').ecommerce.transaction_id, 'INV-11', 'Cash on delivery counts.');
});

test('a first sign-in sends sign_up then login; both carry only the method', async () => {
  routeFetch({ 'POST auth/verify': () => json(200, { customer: { email: 'new@example.test', first_name: 'Nia', last_name: '' }, customer_token: 't', expires_at: '2027-01-01T00:00:00Z', created: true, cart: null }) });
  document.body.innerHTML = '<fct-sign-in></fct-sign-in>';
  await settle();
  const element = document.querySelector('fct-sign-in');
  element.email = 'new@example.test';
  await element.verify('123456');
  assert.deepEqual(events().map((entry) => entry.event), ['sign_up', 'login']);
  assert.deepEqual(last('sign_up'), { event: 'sign_up', method: 'email_code' });
});

test('login carries only the method', async () => {
  routeFetch({ 'POST auth/code': () => json(200, { sent: true }), 'POST auth/verify': () => json(200, { customer: { email: 'ann@example.test', first_name: 'Ann' }, customer_token: 't', cart: null }) });
  document.body.innerHTML = '<fct-sign-in></fct-sign-in>';
  await settle();
  const element = document.querySelector('fct-sign-in');
  element.email = 'ann@example.test';
  await element.verify('123456').catch(() => null);
  assert.deepEqual(events().filter((entry) => entry.event === 'login'), [{ event: 'login', method: 'email_code' }]);
});

test('no payload holds personal data: no "@" in any event of a full run', async () => {
  session.clear();
  await checkout();
  trackPurchase(order({ uuid: 'o-pii' }));
  analytics.trackEvent('login', { method: 'email_code' });
  for (const entry of window.dataLayer) {
    assert.doesNotMatch(JSON.stringify(entry), /@/, `${entry.event}: ${JSON.stringify(entry)}`);
  }
});

test('a list marked data-fct-list-pending sends nothing on view; trackListView sends what it shows', async () => {
  const { trackListView } = await import('../../elements/src/analytics-dom.js');
  const item = (id) => JSON.stringify({ item_id: id, item_name: id, price: 1, quantity: 1 });
  document.body.innerHTML = `<div id="pending-root"><ul data-fct-list-id="search_results" data-fct-list-name="Search results" data-fct-list-pending>
    <li><article data-fct-item='${item('A')}'><a href="/a">A</a></article></li>
    <li hidden><article data-fct-item='${item('B')}'><a href="/b">B</a></article></li></ul></div>`;
  // Its own root: startAnalytics runs once per root
  startAnalytics(document.getElementById('pending-root'));
  assert.equal(observed.length, 1, 'The list is observed.');
  observed.forEach((fire) => fire());
  assert.equal(events().filter((entry) => entry.event === 'view_item_list').length, 0, 'Pending: nothing on view.');

  const list = document.querySelector('ul');
  list.removeAttribute('data-fct-list-pending');
  trackListView(list);
  assert.deepEqual(last('view_item_list').ecommerce.items.map((entry) => entry.item_id), ['A']);
});
