// CheckoutForm: no Stripe preload when Stripe is not the first method, or payments run on WordPress
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { astroRenderer } from './render.mjs';

let renderer;
before(async () => {
  // The store info is read once per build: one answer per test file
  globalThis.fctTestFetch = async () => new Response(JSON.stringify({
    store: { name: 'Shop', url: 'https://shop.example.com/', logo: null, currency: 'USD', currencies: ['USD'], countries: [], number_format: {} },
    checkout_mode: 'headless',
    gateways: [{ slug: 'paypal', title: 'PayPal', storefront_support: 'onsite', client: {} }, { slug: 'stripe', title: 'Card', storefront_support: 'onsite', client: {} }],
    features: { licenses: false },
  }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  renderer = await astroRenderer();
});
after(() => renderer?.close());

test('with PayPal first, no Stripe link and no preload attribute', async () => {
  const html = await renderer.render('CheckoutForm', {});
  assert.doesNotMatch(html, /stripe\.com/);
  assert.doesNotMatch(html, /preload-gateway/);
  assert.match(html, /<fct-checkout receipt-url="\/receipt">/);
});
