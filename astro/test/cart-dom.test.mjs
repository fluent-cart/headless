// Cart web components rendered in a real (linkedom) DOM
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { installDom, json, routeFetch, settle } from './dom.mjs';
import { checkoutCart } from './checkout-fixtures.mjs';

const { document } = installDom();
const { getClient } = await import('../../elements/src/client.js');
const { $cart, $cartOpen } = await import('../../elements/src/stores/cart.js');
await import('../../elements/src/elements/index.js');

const usd = (amount) => ({ amount, currency_code: 'USD' });
const withCoupon = () => ({ ...checkoutCart(), coupons: [{ code: 'TEN', title: 'Ten off', discount: usd('6.00') }] });

beforeEach(() => {
  getClient().tokenStore.set('cart_token', 'tok');
  $cartOpen.set(false);
  $cart.set(checkoutCart());
});

async function mount(html, routes = {}) {
  const calls = routeFetch({ 'GET cart': { cart: $cart.get() }, ...routes });
  document.body.innerHTML = html;
  await settle();
  return calls;
}

test('the drawer shows each line with its parts, the totals and a checkout link', async () => {
  await mount('<fct-cart checkout-url="/pay"></fct-cart>');
  const drawer = document.querySelector('dialog.fct-cart');

  assert.equal(drawer.querySelectorAll('.fct-cart-lines [data-part="line"]').length, 2);
  const kettle = drawer.querySelector('[data-key="a1"]');
  assert.equal(kettle.querySelector('[data-part="line-title"]').textContent, 'Kettle – Steel');
  assert.ok(kettle.querySelector('[data-part="media"][data-fct-frame]'), 'A line with no image gets the placeholder frame.');
  assert.equal(kettle.querySelector('.fct-qty output').textContent, '1');
  assert.equal(drawer.querySelector('[data-key="b2"] .fct-line-terms').textContent, '$10.00/month');
  // Only the subtotal: shipping and tax need the address, at checkout
  assert.equal(drawer.querySelector('[data-part="grand"] dt').textContent, 'Subtotal');
  assert.equal(drawer.querySelector('[data-part="grand"] dd').textContent, '$60.00');
  assert.equal(drawer.querySelector('[data-row="total"]'), null);
  assert.equal(drawer.querySelector('[data-part="totals-note"]').textContent, 'Shipping and taxes calculated at checkout');
  assert.equal(drawer.querySelector('[data-part="checkout"]').getAttribute('href'), '/pay');
  assert.equal(drawer.querySelector('[data-part="foot"]').hidden, false);
  assert.equal(drawer.querySelectorAll('fct-coupon').length, 1);
});

test('an empty cart shows a short line and Continue shopping, which closes the drawer', async () => {
  $cart.set({ ...checkoutCart(), lines: [], item_count: 0 });
  await mount('<fct-cart></fct-cart>');
  $cartOpen.set(true);
  const drawer = document.querySelector('dialog.fct-cart');

  assert.equal(drawer.querySelector('[data-part="empty"] p').textContent, 'Your cart is empty.');
  assert.equal(drawer.querySelector('[data-part="foot"]').hidden, true);
  drawer.querySelector('[data-part="empty"] button').click();
  assert.equal($cartOpen.get(), false);
  assert.equal(drawer.open, false);
});

test('a click on the backdrop closes the drawer; a click inside does not', async () => {
  await mount('<fct-cart></fct-cart>');
  $cartOpen.set(true);
  const drawer = document.querySelector('dialog.fct-cart');

  drawer.querySelector('[data-part="body"]').click();
  assert.equal($cartOpen.get(), true);
  drawer.click();
  assert.equal($cartOpen.get(), false);
});

test('a refused coupon shows its error under the field and keeps the typed code', async () => {
  await mount('<fct-coupon></fct-coupon>', {
    'POST cart/coupons': () => json(422, { error: { code: 'invalid_coupon', message: 'This coupon does not exist.' } }),
  });
  const coupon = document.querySelector('fct-coupon');
  coupon.querySelector('input').value = 'NOPE';
  coupon.querySelector('form').dispatchEvent(new Event('submit', { cancelable: true }));
  await settle();

  assert.equal(coupon.querySelector('form.fct-coupon [role="alert"]').textContent, 'This coupon does not exist.');
  assert.equal(coupon.querySelector('input').value, 'NOPE');
});

test('an applied coupon is listed with a remove button, and the field clears', async () => {
  const calls = await mount('<fct-coupon></fct-coupon>', { 'POST cart/coupons': () => json(200, { cart: withCoupon() }) });
  const coupon = document.querySelector('fct-coupon');
  coupon.querySelector('input').value = 'TEN';
  coupon.querySelector('form').dispatchEvent(new Event('submit', { cancelable: true }));
  await settle();

  assert.deepEqual(calls.find((call) => call.method === 'POST').body, { code: 'TEN' });
  assert.equal(coupon.querySelector('input').value, '');
  assert.equal(coupon.querySelector('[data-part="coupon"] span').textContent, 'Ten off −$6.00');
  assert.equal(coupon.querySelector('[data-part="remove"]').getAttribute('aria-label'), 'Remove coupon TEN');
  assert.equal(coupon.querySelector('[data-part="applied"]').hidden, false);
});

test('the drawer keeps one coupon element across renders, so its state survives', async () => {
  await mount('<fct-cart></fct-cart>');
  const before = document.querySelector('fct-cart fct-coupon');
  before.querySelector('input').value = 'HALF';
  $cart.set({ ...checkoutCart(), item_count: 4 });

  assert.equal(document.querySelector('fct-cart fct-coupon'), before);
  assert.equal(before.querySelector('input').value, 'HALF');
});

test('the badge shows the item count and opens the drawer', async () => {
  await mount('<fct-cart-badge></fct-cart-badge><fct-cart></fct-cart>');
  const badge = document.querySelector('fct-cart-badge');

  assert.equal(badge.querySelector('[data-part="count"]').textContent, '3');
  assert.equal(badge.querySelector('button').getAttribute('aria-label'), 'Cart, 3 items');
  $cart.set({ ...checkoutCart(), item_count: 1 });
  assert.equal(badge.querySelector('[data-part="count"]').getAttribute('data-count'), '1');
  assert.equal(badge.querySelector('button').getAttribute('aria-label'), 'Cart, 1 item');

  badge.querySelector('button').click();
  assert.equal($cartOpen.get(), true);
});

test('the badge keeps a server-rendered button and updates only its count', async () => {
  await mount('<fct-cart-badge><button class="mine">Bag <span data-part="count">7</span></button></fct-cart-badge>');
  const badge = document.querySelector('fct-cart-badge');

  assert.equal(badge.querySelectorAll('button').length, 1);
  assert.equal(badge.querySelector('button').className, 'mine');
  assert.ok(badge.querySelector('button').hasAttribute('data-fct-cart-open'));
  assert.equal(badge.querySelector('[data-part="count"]').textContent, '3');
});

test('add to cart shows Adding…, then Added, opens the drawer and restores its label', async () => {
  await mount('<fct-add-to-cart variation-id="12" quantity="2"><button>Add to bag</button></fct-add-to-cart>', {
    'POST cart/items': async () => {
      await settle(2);
      return json(200, { cart: checkoutCart() });
    },
  });
  const element = document.querySelector('fct-add-to-cart');
  const button = element.querySelector('button');

  button.click();
  await Promise.resolve();
  assert.equal(button.getAttribute('aria-busy'), 'true');
  assert.match(button.textContent, /Adding…/);
  assert.ok(button.querySelector('.fct-spinner'));

  await settle(5);
  assert.equal(button.textContent, 'Added');
  assert.equal($cartOpen.get(), true);
  await new Promise((resolve) => setTimeout(resolve, 1600));
  assert.equal(button.textContent, 'Add to bag');
  assert.equal(button.hasAttribute('aria-busy'), false);
});

test('a refused add shows the error and restores the button at once', async () => {
  await mount('<fct-add-to-cart variation-id="12"></fct-add-to-cart>', {
    'POST cart/items': () => json(422, { error: { code: 'out_of_stock', message: 'Sold out.' } }),
  });
  const element = document.querySelector('fct-add-to-cart');
  element.querySelector('button').click();
  await settle();

  assert.equal(element.querySelector('[data-part="error"]').textContent, 'Sold out.');
  assert.equal(element.querySelector('button').textContent, 'Add to cart');
  assert.equal($cartOpen.get(), false);
});

test('a collapsed coupon opens from its link and moves focus to the code field', async () => {
  await mount('<fct-coupon collapsed></fct-coupon>');
  const coupon = document.querySelector('fct-coupon');
  const toggle = coupon.querySelector('[data-part="toggle"]');
  const form = coupon.querySelector('form.fct-coupon');

  assert.equal(toggle.textContent, 'Have a discount code?');
  assert.equal(form.hidden, true);
  assert.equal(toggle.getAttribute('aria-expanded'), 'false');
  assert.equal(toggle.getAttribute('aria-controls'), form.id);

  let focused = false;
  coupon.querySelector('input').focus = () => (focused = true);
  toggle.click();
  assert.equal(form.hidden, false);
  assert.equal(toggle.getAttribute('aria-expanded'), 'true');
  assert.ok(focused);
});
