// CheckoutForm: Stripe.js starts loading early when Stripe is the first payment method
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { astroRenderer } from './render.mjs';

const gateway = (slug, extra = {}) => ({ slug, title: slug, storefront_support: 'onsite', client: {}, ...extra });
const store = (gateways, mode = 'headless') => ({
  store: { name: 'Shop', url: 'https://shop.example.com/', logo: null, currency: 'USD', currencies: ['USD'], countries: [], number_format: {} },
  checkout_mode: mode,
  gateways,
  features: { licenses: false },
});

let renderer;
let answer;
before(async () => {
  globalThis.fctTestFetch = async () => new Response(JSON.stringify(answer), { status: 200, headers: { 'Content-Type': 'application/json' } });
  renderer = await astroRenderer();
});
after(() => renderer?.close());

test('with Stripe first, the form preconnects to Stripe and tells the element to fetch Stripe.js', async () => {
  answer = store([gateway('stripe', { client: { publishable_key: 'pk_test' } }), gateway('paypal')]);
  const html = await renderer.render('CheckoutForm', { layout: 'classic' });
  assert.match(html, /<link rel="preconnect" href="https:\/\/js\.stripe\.com">/);
  assert.match(html, /<link rel="preconnect" href="https:\/\/api\.stripe\.com">/);
  // No preload in the HTML: on a slow line it would compete with this page's own scripts
  assert.doesNotMatch(html, /rel="preload"/);
  assert.match(html, /<fct-checkout receipt-url="\/receipt" class="fct-checkout-columns fct-checkout-classic" layout="classic" sign-in-url="\/account\/sign-in" preload-gateway="stripe">/);
});

test('classic: summary bar, a summary with the coupon, then the form parts', async () => {
  const html = await renderer.render('CheckoutForm', { layout: 'classic', labelStyle: 'docked', paymentView: 'radio' });
  assert.match(html, /label-style="docked" payment-view="radio"/);
  const order = [...html.matchAll(/<(fct-order-summary-toggle|fct-order-summary|fct-checkout-[a-z]+|fct-order-bump)\b/g)].map((m) => m[1]);
  assert.deepEqual(order, ['fct-order-summary-toggle', 'fct-order-summary', 'fct-checkout-contact', 'fct-checkout-address', 'fct-checkout-shipping', 'fct-order-bump', 'fct-checkout-payment']);
  assert.match(html, /<fct-order-summary coupon(="")?>/);
  assert.match(html, /<fct-order-summary-toggle for="fct-summary-classic" data-part="summary-bar">/);
  assert.match(html, /<div data-part="aside" id="fct-summary-classic">/);
});

test('split: a panel with Back to store, the store name and the summary; then email, billing, shipping, payment, Pay', async () => {
  const html = await renderer.render('CheckoutForm', { layout: 'split', backUrl: '/shop' });
  assert.match(html, /class="fct-checkout-columns fct-checkout-split" layout="split"/);
  assert.match(html, /<a data-part="back" href="\/shop"><span aria-hidden="true">←<\/span> Back to store<\/a>/);
  assert.match(html, /<p data-part="store">Shop<\/p>/);
  assert.match(html, /<fct-order-summary heading="Your order" coupon(="")?>/, 'The coupon field is in the panel too.');
  assert.match(html, /show-label="Details" hide-label="Hide details"/);
  const order = [...html.matchAll(/<(fct-checkout-[a-z]+|fct-order-bump)\b/g)].map((m) => m[1]);
  // Payment is the last section before Pay (changed on purpose: it was second, after the email)
  assert.deepEqual(order, ['fct-checkout-contact', 'fct-checkout-address', 'fct-checkout-shipping', 'fct-order-bump', 'fct-checkout-payment', 'fct-checkout-pay']);
});

test('looks: no data attributes by default; each option sets its own, the defaults set none', async () => {
  answer = store([gateway('stripe', { client: { publishable_key: 'pk_test' } })]);
  const plain = await renderer.render('CheckoutForm', { layout: 'classic' });
  assert.doesNotMatch(plain, /data-(summary|payment|pay|express)=/);
  assert.doesNotMatch(plain, /fct-checkout-trust|fct-coupon-link/);
  const defaults = await renderer.render('CheckoutForm', { layout: 'classic', summary: 'card', payment: 'cards', pay: 'full', express: 'divider', coupon: 'inline' });
  assert.doesNotMatch(defaults, /data-(summary|payment|pay|express)=/);
  const looks = await renderer.render('CheckoutForm', { layout: 'classic', summary: 'collapsible', payment: 'accordion', pay: 'lock', express: 'boxed' });
  assert.match(looks, /data-summary="collapsible" data-payment="accordion" data-pay="lock" data-express="boxed"/);
});

test('coupon="link": the summary has no coupon field; a "Have a discount code?" details holds <fct-coupon>', async () => {
  for (const layout of ['classic', 'split']) {
    const html = await renderer.render('CheckoutForm', { layout, coupon: 'link' });
    assert.match(html, /<fct-order-summary( heading="Your order")?><\/fct-order-summary>/, layout);
    assert.match(html, /<details class="fct-coupon-link" data-part="coupon-link"><summary>Have a discount code\?<\/summary><fct-coupon><\/fct-coupon><\/details>/, layout);
  }
});

test('trust: a padlock line under Pay with the accepted methods and the returns line', async () => {
  const html = await renderer.render('CheckoutForm', { layout: 'classic', trust: { returns: 'Free returns within 30 days.' } });
  assert.match(html, /<fct-checkout-payment><\/fct-checkout-payment>\s*<p class="fct-checkout-trust" data-part="trust">/);
  assert.match(html, /<span>Secure checkout\. We accept [^<]+\.<\/span>/);
  assert.match(html, /data-part="trust-returns">Free returns within 30 days\.</);
  const bare = await renderer.render('CheckoutForm', { layout: 'classic', trust: true });
  assert.doesNotMatch(bare, /trust-returns/);
  // The names, given (the store's list is read once per build, so this test passes them)
  const own = await renderer.render('CheckoutTrust', { methods: ['Card', 'PayPal'] });
  assert.match(own, /<span>Secure checkout\. We accept Card, PayPal\.<\/span>/);
  assert.match(await renderer.render('CheckoutTrust', { methods: [] }), /<span>Secure checkout\.<\/span>/);
});

test('steps: the classic columns, three labelled sections in order, Pay in the last, nav buttons, and the steps chunk loaded only for steps', async () => {
  answer = store([gateway('stripe', { client: { publishable_key: 'pk_test' } })]);
  const html = await renderer.render('CheckoutForm', { layout: 'steps' });
  assert.match(html, /class="fct-checkout-columns fct-checkout-classic fct-checkout-steps" layout="steps"/);
  assert.match(html, /<ol class="fct-steps" data-part="steps" aria-label="Checkout steps">/);
  const sections = [...html.matchAll(/<section data-step="(\d)" aria-label="([^"]+)">/g)].map((m) => `${m[1]} ${m[2]}`);
  assert.deepEqual(sections, ['1 Contact', '2 Delivery', '3 Payment']);
  assert.match(html.split('data-step="3"')[1], /<fct-checkout-payment><\/fct-checkout-payment>\s*<fct-checkout-pay><\/fct-checkout-pay>/);
  assert.match(html, /data-step-back hidden>Back<\/button>/);
  assert.match(html, /data-step-next>Continue<\/button>/);
  // The script is emitted as a file: read the component for the conditional import
  const { readFileSync } = await import('node:fs');
  const source = readFileSync(new URL('../src/components/CheckoutForm.astro', import.meta.url), 'utf8');
  assert.match(source, /if \(document\.querySelector\('fct-checkout\[layout="steps"\]'\)\) \{\s*import\('@fluent-cart\/astro\/elements\/checkout-steps'\);/, 'The steps chunk is asked for only when a steps checkout is on the page.');
});

test('steps CSS: before the steps script marks the checkout, steps 2 and 3 do not show (nothing jumps when it starts)', async () => {
  const { readFileSync } = await import('node:fs');
  const css = readFileSync(new URL('../../elements/src/theme.css', import.meta.url), 'utf8');
  assert.match(css, /:where\(\.fct-checkout-steps:not\(\[data-step-current\]\) section\[data-step\]:not\(\[data-step='1'\]\)\) \{ display: none; \}/);
});

test('the checkout marks an empty cart before the first paint (no cart cookie), so its skeleton does not collapse', async () => {
  const html = await renderer.render('CheckoutForm', { layout: 'classic' });
  const inline = /<\/fct-checkout>\s*<script>([\s\S]*?)<\/script>/.exec(html);
  assert.ok(inline, 'an inline script right after <fct-checkout>');
  assert.match(inline[1], /fct_cart_token=/);
  assert.match(inline[1], /setAttribute\('data-empty', ''\)/);
  // The empty rules come after the loading rules they override (same, zero specificity)
  const css = readFileSync(new URL('../../elements/src/theme.css', import.meta.url), 'utf8');
  const loading = css.indexOf("[data-loading]) > [data-part='main']) { position: relative; min-height: 100svh; }");
  const empty = css.indexOf(".fct-checkout-columns[data-empty] > [data-part='main']) { min-height: 8rem; }");
  assert.ok(loading > 0 && empty > loading);
});
