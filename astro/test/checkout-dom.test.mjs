// <fct-checkout> rendered in a real (linkedom) DOM
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { installDom, json, routeFetch, settle } from './dom.mjs';
import { checkoutCart, checkoutRoutes } from './checkout-fixtures.mjs';

const { document } = installDom();
const { getClient } = await import('../../elements/src/client.js');
await import('../../elements/src/elements/checkout.js');

const SNAPSHOT = new URL('./snapshots/checkout-plain.html', import.meta.url);

/** Mount <fct-checkout> with this inner HTML and wait for it to load. */
async function mount(inner = '', attributes = '') {
  getClient().tokenStore.set('cart_token', 'tok');
  const calls = routeFetch(checkoutRoutes());
  document.body.innerHTML = `<fct-checkout receipt-url="/receipt" ${attributes}>${inner}</fct-checkout>`;
  await settle(30);
  return { element: document.querySelector('fct-checkout'), calls };
}

test('a plain <fct-checkout> renders as its snapshot: one form, as before the element kit', async () => {
  const { element } = await mount();
  const html = element.outerHTML.replace(/></g, '>\n<');
  if (process.env.UPDATE_SNAPSHOT) {
    writeFileSync(SNAPSHOT, html + '\n');
  }
  assert.equal(html + '\n', readFileSync(SNAPSHOT, 'utf8'));
});

/** Place an order that the store refuses with these field errors; returns the field that got focus. */
async function failPlace(element, error) {
  routeFetch({ ...checkoutRoutes(), 'POST checkout': () => json(422, { error }), 'PATCH cart/customer': () => json(200, { cart: checkoutCart() }) });
  // Valid on our side, so the order goes to the store, which refuses it
  const set = (name, value) => {
    const input = element.querySelector(`[name="${name}"]`);
    if (input.type === 'checkbox') {
      input.checked = true;
    } else {
      input.value = value;
    }
  };
  set('billing_email', 'ann@example.test');
  set('billing_full_name', 'Ann');
  set('agree_terms', 'yes');
  let focused = null;
  element.querySelectorAll('input, select, textarea').forEach((input) => {
    input.focus = () => (focused = input.name);
  });
  element.querySelector('.fct-pay').click();
  await settle(20);
  return focused;
}

test('a refused order moves focus to the first invalid field in page order', async () => {
  const { element } = await mount();
  // The server lists the later field first
  const focused = await failPlace(element, {
    code: 'invalid_param',
    message: 'Check the fields.',
    fields: { agree_terms: 'Accept the terms.', billing_email: 'Enter your email.' },
  });

  assert.equal(focused, 'billing_email');
  assert.equal(element.querySelector('#fct-field-billing_email').getAttribute('aria-invalid'), 'true');
  // Our words, not the store's: the field is ticked here, so the box's own message shows
  assert.equal(element.querySelector('#fct-field-agree_terms-error').textContent, 'Please tick this box to continue.');
});

test('a refusal with no field error shows the message and leaves focus alone', async () => {
  const { element } = await mount();
  const focused = await failPlace(element, { code: 'payment_failed', message: 'The card was declined.' });

  assert.equal(focused, null);
  assert.equal(element.querySelector('fct-checkout > .fct-error').textContent, 'The card was declined.');
});

const partTags = (element) => [...element.children].map((child) => child.tagName.toLowerCase());

test('a page with only some parts gets the missing ones after them, in the default order', async () => {
  const { element } = await mount('<fct-checkout-payment></fct-checkout-payment><fct-checkout-contact></fct-checkout-contact>');

  assert.deepEqual(partTags(element), [
    'fct-checkout-payment',
    'fct-checkout-contact',
    'fct-checkout-address',
    'fct-checkout-shipping',
    'fct-order-bump',
    'fct-order-summary',
  ]);
});

test('each section renders once, in its own part', async () => {
  const { element } = await mount('<fct-checkout-contact></fct-checkout-contact><fct-checkout-payment></fct-checkout-payment>');
  const sectionsIn = (tag) => [...element.querySelector(tag).querySelectorAll('fieldset')].map((fieldset) => /fct-section-([a-z_]+)/.exec(fieldset.className)[1]);

  assert.deepEqual(sectionsIn('fct-checkout-contact'), ['contact']);
  // Business details are a row at the end of the address, not a section of their own
  assert.deepEqual(sectionsIn('fct-checkout-address'), ['billing_address', 'shipping_address', 'custom_section']);
  assert.ok(element.querySelector('.fct-section-billing_address [name="company_name"]'));
  assert.deepEqual(sectionsIn('fct-order-bump'), ['offers']);
  // Notes follow the shipping methods; only the submit step stays above Pay
  assert.deepEqual(sectionsIn('fct-checkout-shipping'), ['order']);
  assert.deepEqual(sectionsIn('fct-checkout-payment'), ['terms']);
  assert.equal(element.querySelectorAll('fieldset').length, 7, 'Nine manifest fields in eight sections, business folded into the address, none twice.');
  assert.equal(element.querySelectorAll('.fct-shipping-rates').length, 1);
  assert.ok(element.querySelector('fct-checkout-shipping .fct-shipping-rates'));
  assert.equal(element.querySelectorAll('.fct-payment').length, 1);
  assert.equal(element.querySelectorAll('.fct-pay').length, 1);
  assert.equal(element.querySelectorAll('.fct-checkout-totals').length, 0, 'The summary part draws the totals, not a second box.');
  assert.equal(element.querySelector('fct-order-summary [data-part="grand"] dd').textContent, '$65.00');
});

test('parts placed anywhere inside, e.g. in layout columns, are used where they are', async () => {
  const { element } = await mount('<div class="main"><fct-checkout-address></fct-checkout-address></div><aside><fct-order-summary></fct-order-summary></aside>');

  assert.ok(element.querySelector('.main > fct-checkout-address [name="billing_full_name"]'));
  assert.ok(element.querySelector('aside > fct-order-summary [data-part="lines"]'));
  assert.equal(element.querySelectorAll('fct-order-summary').length, 1);
  assert.equal(element.querySelectorAll('fct-checkout-address').length, 1);
});

test('with parts, a refused order moves focus to the first invalid field in page order', async () => {
  // The payment part (terms) comes before the contact part (email) on this page
  const { element } = await mount('<fct-checkout-payment></fct-checkout-payment><fct-checkout-contact></fct-checkout-contact>');
  const focused = await failPlace(element, {
    code: 'invalid_param',
    message: 'Check the fields.',
    fields: { billing_email: 'Enter your email.', agree_terms: 'Accept the terms.' },
  });

  assert.equal(focused, 'agree_terms');
});

test('<fct-order-summary> alone shows the cart lines and totals', async () => {
  // loadCart() runs once per page; this test file already ran it, so set the cart directly
  const { $cart } = await import('../../elements/src/stores/cart.js');
  $cart.set(checkoutCart());
  document.body.innerHTML = '<fct-order-summary heading="Your order"></fct-order-summary>';
  await settle(10);
  const summary = document.querySelector('fct-order-summary');

  assert.equal(summary.querySelector('[data-part="title"]').textContent, 'Your order');
  assert.equal(summary.querySelectorAll('[data-part="line"]').length, 2);
  assert.match(summary.querySelector('[data-key="a1"] [data-part="line-title"]').textContent, /^Kettle – Steel/);
  assert.equal(summary.querySelector('[data-key="b2"] [data-part="line-total"]').textContent, '$20.00');
  assert.equal(summary.querySelector('[data-key="b2"] [data-part="quantity"]').textContent, 'Quantity 2');
  assert.deepEqual([...summary.querySelectorAll('[data-row]')].map((row) => row.getAttribute('data-row')), ['subtotal', 'shipping', 'tax', 'total']);
});

test('Pay shows the amount due and follows a changed total', async () => {
  const { element } = await mount();
  const { $cart } = await import('../../elements/src/stores/cart.js');
  assert.equal(element.querySelector('.fct-pay').textContent, 'Pay $65.00');

  const cart = checkoutCart();
  $cart.set({ ...cart, totals: { ...cart.totals, total: { amount: '70.50', currency_code: 'USD' } } });
  assert.equal(element.querySelector('.fct-pay').textContent, 'Pay $70.50');

  $cart.set({ ...cart, lines: cart.lines.slice(0, 1), totals: { ...cart.totals, total: { amount: '0.00', currency_code: 'USD' } } });
  assert.equal(element.querySelector('.fct-pay').textContent, 'Pay');
});

test('cart, manifest and rates start together, and a manifest with checkout_mode needs no GET store', async () => {
  const { getClient: client } = await import('../../elements/src/client.js');
  client().tokenStore.set('cart_token', 'tok');
  const routes = checkoutRoutes();
  const manifest = { ...routes['GET checkout/manifest'], checkout_mode: 'headless' };
  // Hold every answer until all three requests have started
  let release;
  const gate = new Promise((resolve) => (release = resolve));
  const held = (body) => async () => {
    await gate;
    return json(200, body);
  };
  // loadCart() runs once per page, and an earlier test changed the cart: start from the fixture
  const { $cart } = await import('../../elements/src/stores/cart.js');
  $cart.set(checkoutCart());
  const calls = routeFetch({
    ...routes,
    'GET checkout/manifest': held(manifest),
    'GET cart/shipping-rates': held(routes['GET cart/shipping-rates']),
  });
  document.body.innerHTML = '<fct-checkout receipt-url="/receipt"></fct-checkout>';
  const element = document.querySelector('fct-checkout');
  await settle(5);

  assert.ok(element.hasAttribute('data-loading'), 'Loading until the first render.');
  // Manifest and rates are held, so both started before either answered
  assert.deepEqual(calls.map((call) => call.path).filter((path) => path !== 'cart').sort(), ['cart/shipping-rates', 'checkout/manifest']);
  release();
  await settle(30);

  assert.equal(element.hasAttribute('data-loading'), false);
  assert.ok(element.querySelector('[name="billing_email"]'), 'The form rendered.');
  assert.equal(element.querySelector('.fct-pay').textContent, 'Pay $65.00');
  assert.equal(calls.filter((call) => call.path === 'store').length, 0, 'No GET store.');
});

test('with no cart token the checkout says the cart is empty and asks the store nothing more', async () => {
  const { getClient: client } = await import('../../elements/src/client.js');
  client().tokenStore.remove('cart_token');
  const calls = routeFetch(checkoutRoutes());
  document.body.innerHTML = '<fct-checkout></fct-checkout>';
  await settle(10);

  assert.equal(document.querySelector('fct-checkout form').textContent, 'Your cart is empty.');
  // The empty layout (no one-screen skeleton): the same mark the inline script sets before the first paint
  assert.equal(document.querySelector('fct-checkout').hasAttribute('data-empty'), true);
  assert.equal(calls.filter((call) => ['checkout/manifest', 'cart/shipping-rates', 'store'].includes(call.path)).length, 0);
  assert.equal(document.querySelector('fct-checkout').hasAttribute('data-loading'), false);
});

test('preload-gateway="stripe" preloads Stripe.js before the API answers, without running it', async () => {
  const { getClient: client } = await import('../../elements/src/client.js');
  client().tokenStore.set('cart_token', 'tok');
  let release;
  const gate = new Promise((resolve) => (release = resolve));
  routeFetch({ 'GET cart': async () => { await gate; return json(200, { cart: checkoutCart() }); } });
  document.head.querySelectorAll('[href^="https://js.stripe.com"], [src^="https://js.stripe.com"]').forEach((node) => node.remove());
  document.body.innerHTML = '<fct-checkout preload-gateway="stripe"></fct-checkout>';
  // The Stripe adapter module loads first (a dynamic import)
  for (let i = 0; i < 100 && !document.head.querySelector('link[href="https://js.stripe.com/v3/"]'); i++) {
    await new Promise((resolve) => setTimeout(resolve, 5));
  }

  const preloads = document.head.querySelectorAll('link[rel="preload"][as="script"][href="https://js.stripe.com/v3/"]');
  assert.equal(preloads.length, 1);
  assert.equal(document.querySelectorAll('script[src^="https://js.stripe.com"]').length, 0, 'Fetched, not run.');
  release();
  await settle(10);
});

test('a page that already preloads Stripe.js gets no second preload', async () => {
  document.head.querySelectorAll('[href^="https://js.stripe.com"]').forEach((node) => node.remove());
  document.head.insertAdjacentHTML('beforeend', '<link rel="preload" as="script" href="https://js.stripe.com/v3/">');
  routeFetch({});
  document.body.innerHTML = '<fct-checkout preload-gateway="stripe"></fct-checkout>';
  await settle(5);
  assert.equal(document.head.querySelectorAll('link[href="https://js.stripe.com/v3/"]').length, 1);
});

test('a field is checked when the shopper leaves it, not while typing', async () => {
  const { element } = await mount();
  const email = element.querySelector('#fct-field-billing_email');
  const error = element.querySelector('#fct-field-billing_email-error');

  email.value = 'ann@';
  email.dispatchEvent(new Event('input'));
  assert.equal(error.textContent, '', 'No error while typing.');

  email.dispatchEvent(new Event('blur'));
  assert.equal(error.textContent, 'Enter a valid email address.');
  assert.equal(email.getAttribute('aria-invalid'), 'true');

  email.value = 'ann@example.test';
  email.dispatchEvent(new Event('input'));
  assert.equal(error.textContent, '', 'A fixed value clears the error at once.');
  assert.equal(email.getAttribute('aria-invalid'), 'false');

  const name = element.querySelector('#fct-field-billing_full_name');
  name.value = '  ';
  name.dispatchEvent(new Event('blur'));
  assert.equal(element.querySelector('#fct-field-billing_full_name-error').textContent, 'Enter your full name.');

  const company = element.querySelector('#fct-field-company_name');
  company.dispatchEvent(new Event('blur'));
  assert.equal(element.querySelector('#fct-field-company_name-error').textContent, '', 'An optional empty field is fine.');
});

test('label-style sets the class of the WordPress checkout and keeps a real label on every field', async () => {
  // An unknown value takes the default, grouped, in both layouts
  for (const [attributes, style, placeholder] of [
    ['label-style="floating"', 'floating', ' '],
    ['label-style="placeholder"', 'placeholder', 'Email *'],
    ['label-style="docked"', 'docked', null],
    ['label-style="grouped"', 'grouped', 'Email'],
    ['label-style="sideways"', 'grouped', 'Email'],
    ['layout="split"', 'grouped', 'Email'],
    ['layout="split" label-style="floating"', 'floating', ' '],
  ]) {
    const attribute = attributes;
    const { element } = await mount('', attributes);
    assert.ok(element.querySelector('form').classList.contains(`fct-field-labels-${style}`), attribute);
    const email = element.querySelector('#fct-field-billing_email');
    assert.equal(email.getAttribute('placeholder'), placeholder, attribute);
    assert.equal(element.querySelector('label[for="fct-field-billing_email"]').textContent, 'Email *', `${attribute}: the label stays`);
  }
});

test('payment-view: the store setting by default, the attribute wins, and logos show when a gateway has one', async () => {
  const { checkoutRoutes: routes } = await import('./checkout-fixtures.mjs');
  const withLogo = (style) => {
    const base = routes();
    const gateways = [{ slug: 'offline_payment', title: 'Cash on delivery', storefront_support: 'onsite', logo: 'https://shop.example/cod.svg', client: {} }];
    return { ...base, 'GET checkout/manifest': { ...base['GET checkout/manifest'], gateways, checkout_method_style: style, checkout_mode: 'headless' } };
  };
  const mountWith = async (style, attributes = '') => {
    getClient().tokenStore.set('cart_token', 'tok');
    routeFetch(withLogo(style));
    document.body.innerHTML = `<fct-checkout ${attributes}></fct-checkout>`;
    await settle(30);
    return document.querySelector('fct-checkout');
  };

  let element = await mountWith('radio');
  assert.ok(element.querySelector('[role="radiogroup"].fct-payment-view-radio'), 'The store setting.');
  element = await mountWith('radio', 'payment-view="logo"');
  assert.ok(element.querySelector('[role="radiogroup"].fct-payment-view-logo'), 'The attribute wins.');
  const label = element.querySelector('label[for="fct-gateway-offline_payment"]');
  assert.equal(label.querySelector('[data-part="logo"]').getAttribute('src'), 'https://shop.example/cod.svg');
  assert.equal(label.querySelector('[data-part="logo"]').getAttribute('alt'), '', 'The name is the label text; the logo is decoration.');
  assert.equal(label.querySelector('[data-part="name"]').textContent, 'Cash on delivery');
  assert.ok(element.querySelector('input[type="radio"][value="offline_payment"]'), 'Still a radio for the keyboard.');
});

test('<fct-order-summary coupon> holds one open coupon field, kept across cart changes; coupon="collapsed" hides it behind a link', async () => {
  await import('../../elements/src/elements/index.js');
  const { $cart } = await import('../../elements/src/stores/cart.js');
  $cart.set(checkoutCart());
  document.body.innerHTML = '<fct-order-summary coupon="collapsed"></fct-order-summary>';
  await settle(5);
  assert.ok(document.querySelector('fct-order-summary fct-coupon[collapsed] [data-part="toggle"]'));

  document.body.innerHTML = '<fct-order-summary coupon></fct-order-summary>';
  await settle(5);
  const summary = document.querySelector('fct-order-summary');
  const coupon = summary.querySelector('fct-coupon');
  assert.equal(coupon.hasAttribute('collapsed'), false);
  assert.equal(coupon.querySelector('form.fct-coupon').hidden, false, 'Open, as on the WordPress checkout.');
  assert.equal(coupon.querySelector('[data-part="toggle"]'), null);
  $cart.set({ ...checkoutCart(), item_count: 9 });
  assert.equal(summary.querySelector('fct-coupon'), coupon);
  assert.equal(summary.querySelectorAll('fct-coupon').length, 1);
});

const PARTS_HTML = '<fct-checkout-contact></fct-checkout-contact><fct-checkout-address></fct-checkout-address><fct-checkout-shipping></fct-checkout-shipping><fct-order-bump></fct-order-bump><fct-checkout-payment></fct-checkout-payment><fct-order-summary></fct-order-summary>';

test('classic with parts: the email alone in Contact, the name with the address, a Delivery title and a sign-in link', async () => {
  getClient().tokenStore.remove('customer_token');
  const { element } = await mount(PARTS_HTML, 'layout="classic" sign-in-url="/account/sign-in"');
  const contact = element.querySelector('fct-checkout-contact');

  assert.deepEqual([...contact.querySelectorAll('input, select')].map((input) => input.name), ['billing_email']);
  assert.equal(contact.querySelector('[data-part="sign-in"] a').getAttribute('href'), '/account/sign-in');
  assert.match(contact.querySelector('[data-part="sign-in"]').textContent, /^Have an account\? Sign in$/);
  const billing = element.querySelector('fct-checkout-address .fct-section-billing_address');
  assert.equal(billing.querySelector('legend').textContent, 'Delivery', 'The fixture cart ships.');
  assert.equal(billing.querySelector('.fct-field input').name, 'billing_full_name', 'The name leads the address.');
  assert.equal(element.querySelector('#fct-rates-title').textContent, 'Shipping method');
});

test('split with a pay part: Pay, terms and the status line go after the billing details', async () => {
  const { element } = await mount('<fct-checkout-contact></fct-checkout-contact><fct-checkout-payment></fct-checkout-payment><fct-checkout-address></fct-checkout-address><fct-checkout-pay></fct-checkout-pay>', 'layout="split"');
  const pay = element.querySelector('fct-checkout-pay');
  assert.ok(pay.querySelector('.fct-pay'));
  assert.ok(pay.querySelector('.fct-section-terms'));
  assert.equal(element.querySelector('fct-checkout-payment .fct-pay'), null);
  assert.equal(element.querySelector('.fct-section-billing_address legend').textContent, 'Billing details');
  assert.equal(element.querySelector('.fct-section-contact legend').textContent, 'Contact information');
});

test('a cart that ships nothing shows the required billing fields and keeps the optional ones behind a link', async () => {
  getClient().tokenStore.set('cart_token', 'tok');
  const routes = checkoutRoutes();
  const optional = { key: 'billing_city', type: 'text', label: 'City', required: false, section: 'billing_address', value: null, condition: null, submit_to: 'customer', config: {}, autocomplete: null };
  routeFetch({ ...routes, 'GET checkout/manifest': { ...routes['GET checkout/manifest'], requires_shipping: false, fields: [...routes['GET checkout/manifest'].fields, optional] } });
  document.body.innerHTML = `<fct-checkout>${PARTS_HTML}</fct-checkout>`;
  await settle(30);
  const billing = document.querySelector('.fct-section-billing_address');

  assert.ok(billing.hasAttribute('data-collapsed'));
  assert.equal(billing.querySelector('legend').textContent, 'Billing address');
  assert.ok(billing.querySelector('#fct-field-billing_city').closest('.fct-field').hasAttribute('data-optional'));
  assert.equal(billing.querySelector('#fct-field-billing_country').closest('.fct-field').hasAttribute('data-optional'), false, 'Required for tax.');
  billing.querySelector('[data-part="more-fields"]').click();
  assert.equal(billing.hasAttribute('data-collapsed'), false);
  assert.equal(billing.querySelector('[data-part="more-fields"]'), null);
});

test('the summary bar shows the total and opens the summary in place', async () => {
  const { $cart } = await import('../../elements/src/stores/cart.js');
  $cart.set(checkoutCart());
  document.body.innerHTML = '<fct-order-summary-toggle for="sum"></fct-order-summary-toggle><div id="sum"></div>';
  await settle(3);
  const button = document.querySelector('fct-order-summary-toggle button');
  assert.equal(button.textContent, 'Show order summary$65.00');
  assert.equal(button.getAttribute('aria-controls'), 'sum');
  button.click();
  assert.equal(button.getAttribute('aria-expanded'), 'true');
  assert.ok(document.getElementById('sum').hasAttribute('data-open'));
  assert.match(button.textContent, /^Hide order summary/);
});

test('the order summary says what a subscription charges after today', async () => {
  const { $cart } = await import('../../elements/src/stores/cart.js');
  $cart.set(checkoutCart());
  document.body.innerHTML = '<fct-order-summary></fct-order-summary>';
  await settle(3);
  assert.equal(document.querySelector('[data-part="recurring"]').textContent, 'then $20.00 / month', 'Two of a $10.00 monthly line.');
});

test('the order summary never prints "null" for a piece it leaves out', async () => {
  const { $cart } = await import('../../elements/src/stores/cart.js');
  const cart = checkoutCart();
  $cart.set({ ...cart, lines: cart.lines.slice(0, 1) });
  document.body.innerHTML = '<fct-order-summary></fct-order-summary>';
  await settle(3);
  assert.doesNotMatch(document.querySelector('fct-order-summary').textContent, /null/);
});

test('with parts: "ship to a different address" ends the address, and order notes open from "Add a note"', async () => {
  getClient().tokenStore.set('cart_token', 'tok');
  const routes = checkoutRoutes();
  const f = (key, extra) => ({ key, type: 'text', label: key, required: false, section: 'shipping_address', value: null, condition: null, submit_to: 'customer', config: {}, autocomplete: null, ...extra });
  const fields = [
    ...routes['GET checkout/manifest'].fields.filter((field) => field.section !== 'shipping_address'),
    f('ship_to_different', { type: 'checkbox', label: 'Ship to a different address?' }),
    f('shipping_city', { label: 'City', condition: { key: 'ship_to_different', value: 'yes' } }),
  ];
  routeFetch({ ...routes, 'GET checkout/manifest': { ...routes['GET checkout/manifest'], fields } });
  document.body.innerHTML = `<fct-checkout>${PARTS_HTML}</fct-checkout>`;
  await settle(30);
  const billing = document.querySelector('.fct-section-billing_address');
  const lastFields = [...billing.querySelectorAll('.fct-field')].slice(-2).map((wrapper) => wrapper.querySelector('input').name);
  assert.deepEqual(lastFields, ['company_name', 'ship_to_different']);
  assert.ok(document.querySelector('.fct-section-shipping_address.fct-section-follows [name="shipping_city"]'));

  const notes = document.querySelector('.fct-section-order');
  assert.equal(notes.querySelector('legend'), null, 'No title for one field.');
  const add = notes.querySelector('[data-part="add-note"]');
  const box = notes.querySelector('[data-part="notes"]');
  assert.equal(box.hidden, true);
  assert.equal(add.getAttribute('aria-controls'), box.id);
  add.click();
  assert.equal(box.hidden, false);
  assert.equal(add.getAttribute('aria-expanded'), 'true');
});

test('a cart with no country starts on the browser region when the store sells there, and saves it once', async () => {
  getClient().tokenStore.set('cart_token', 'tok');
  const routes = checkoutRoutes();
  const fields = routes['GET checkout/manifest'].fields.map((field) => (field.key === 'billing_country' ? { ...field, value: null, options: [{ value: 'DE', label: 'Germany' }, { value: 'US', label: 'United States' }] } : field));
  const calls = routeFetch({
    ...routes,
    'GET checkout/manifest': { ...routes['GET checkout/manifest'], fields },
    'PATCH cart/customer': () => json(200, { cart: checkoutCart() }),
  });
  const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { language: 'de-DE' } });
  try {
    document.body.innerHTML = '<fct-checkout></fct-checkout>';
    await settle(60);
  } finally {
    Object.defineProperty(globalThis, 'navigator', original);
  }
  const patches = calls.filter((call) => call.method === 'PATCH').map((call) => call.body);
  assert.deepEqual(patches, [{ billing_country: 'DE', billing_state: '' }], 'Saved like a pick, once. Calls: ' + JSON.stringify(calls.map((call) => call.method + ' ' + call.path)));
  assert.ok(calls.filter((call) => call.path === 'cart/shipping-rates').length >= 2, 'The rates follow.');
});

test('a saved country is never changed by the preset', async () => {
  const { element, calls } = await mount();
  assert.equal(element.querySelector('#fct-field-billing_country').value, 'US');
  assert.equal(calls.filter((call) => call.method === 'PATCH').length, 0);
});

test('grouped (the default): runs of text fields share one box; the empty choice names a select; one error line per box', async () => {
  const { element } = await mount(PARTS_HTML, 'layout="classic"');
  assert.ok(element.querySelector('form').classList.contains('fct-field-labels-grouped'));
  const group = element.querySelector('.fct-section-billing_address > .fct-field-group');
  // The fixture's business field has no checkbox before it, so it joins the address box
  assert.deepEqual([...group.querySelectorAll('input, select')].map((input) => input.name), ['billing_full_name', 'billing_country', 'company_name']);
  assert.equal(group.querySelector('select option').textContent, 'Country');
  assert.equal(element.querySelector('#fct-field-billing_full_name').getAttribute('placeholder'), 'Full name');
  assert.ok(element.querySelector('label[for="fct-field-billing_full_name"]'), 'The label stays, hidden by theme.css');
  // A checkbox row is not in a box
  assert.equal(element.querySelector('.fct-field-group .fct-field-checkbox'), null);

  const name = element.querySelector('#fct-field-billing_full_name');
  name.value = '';
  name.dispatchEvent(new Event('blur'));
  const line = group.nextElementSibling;
  assert.equal(line.getAttribute('data-part'), 'group-errors');
  assert.equal(line.getAttribute('aria-hidden'), 'true', 'Screen readers hear the field message, not this copy.');
  assert.equal(line.textContent, 'Enter your full name.');
  assert.equal(element.querySelector('#fct-field-billing_full_name-error').textContent, 'Enter your full name.');
});

test('a state list with no states is hidden', async () => {
  getClient().tokenStore.set('cart_token', 'tok');
  const routes = checkoutRoutes();
  const state = { key: 'billing_state', type: 'select', label: 'State', required: false, section: 'billing_address', value: null, condition: null, submit_to: 'customer', config: {}, autocomplete: null, options: [] };
  routeFetch({ ...routes, 'GET checkout/manifest': { ...routes['GET checkout/manifest'], fields: [...routes['GET checkout/manifest'].fields, state] } });
  document.body.innerHTML = '<fct-checkout></fct-checkout>';
  await settle(30);
  assert.equal(document.querySelector('#fct-field-billing_state').closest('.fct-field').hidden, true);
});

test('Pay checks every field before asking the store: all are marked, focus goes to the first, one line under Pay', async () => {
  const { element, calls } = await mount();
  let focused = null;
  element.querySelectorAll('input, select, textarea').forEach((input) => {
    input.focus = () => (focused = focused || input.name);
  });
  element.querySelector('.fct-pay').click();
  await settle(10);

  assert.equal(calls.filter((call) => call.method === 'POST').length, 0, 'Nothing is sent.');
  assert.equal(element.querySelector('#fct-field-billing_email').getAttribute('aria-invalid'), 'true');
  assert.equal(element.querySelector('#fct-field-billing_full_name').getAttribute('aria-invalid'), 'true');
  assert.equal(element.querySelector('#fct-field-agree_terms').getAttribute('aria-invalid'), 'true');
  assert.equal(focused, 'billing_email');
  assert.equal(element.querySelector('fct-checkout > p.fct-error').textContent, 'Check the highlighted fields.');
});

test('a store field error never shows a field key: our message, or the store text in words', async () => {
  const { element } = await mount();
  routeFetch({ ...checkoutRoutes(), 'PATCH cart/customer': () => json(422, { error: { code: 'invalid_param', message: 'Invalid', fields: { billing_email: 'The billing_email must be a valid email address.', some_hidden_key: 'The some_hidden_key is wrong.' } } }) });
  const email = element.querySelector('#fct-field-billing_email');
  email.value = 'ann@x';
  email.dispatchEvent(new Event('change'));
  await settle(10);
  assert.equal(element.querySelector('#fct-field-billing_email-error').textContent, 'Enter a valid email address.');
  assert.equal(element.fieldMessage('some_hidden_key', 'The some_hidden_key is wrong.'), 'The some hidden key is wrong.');
});

test('no rates: "Enter your address" until the address can be quoted, the store message after', async () => {
  getClient().tokenStore.set('cart_token', 'tok');
  const routes = checkoutRoutes();
  const f = (key, extra = {}) => ({ key, type: 'text', label: key, required: false, section: 'billing_address', value: null, condition: null, submit_to: 'customer', config: {}, autocomplete: null, ...extra });
  const fields = [...routes['GET checkout/manifest'].fields, f('billing_postcode'), f('billing_city')];
  const none = { rates: [], message: 'No shipping options available for the provided address' };
  routeFetch({ ...routes, 'GET checkout/manifest': { ...routes['GET checkout/manifest'], fields }, 'GET cart/shipping-rates': none });
  document.body.innerHTML = '<fct-checkout></fct-checkout>';
  await settle(30);
  const element = document.querySelector('fct-checkout');
  assert.equal(element.querySelector('[data-part="rates-message"]').textContent, 'Enter your address to see shipping options.');

  element.values.billing_postcode = '10001';
  element.values.billing_city = 'New York';
  element.renderRates(none);
  assert.equal(element.querySelector('[data-part="rates-message"]').textContent, 'No shipping options available for the provided address');
});

test('the store country comes before the browser region', async () => {
  getClient().tokenStore.set('cart_token', 'tok');
  const routes = checkoutRoutes();
  const fields = routes['GET checkout/manifest'].fields.map((field) => (field.key === 'billing_country' ? { ...field, value: null, options: [{ value: 'DE', label: 'Germany' }, { value: 'US', label: 'United States' }] } : field));
  const calls = routeFetch({
    ...routes,
    'GET checkout/manifest': { ...routes['GET checkout/manifest'], fields, default_country: 'US' },
    'PATCH cart/customer': () => json(200, { cart: checkoutCart() }),
  });
  const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { language: 'de-DE' } });
  try {
    document.body.innerHTML = '<fct-checkout></fct-checkout>';
    await settle(60);
  } finally {
    Object.defineProperty(globalThis, 'navigator', original);
  }
  assert.deepEqual(calls.filter((call) => call.method === 'PATCH').map((call) => call.body), [{ billing_country: 'US', billing_state: '' }]);
});

test('a settled card box has no fixed height and no clip, only a minimum of its settled height', async () => {
  const { releaseCardBox } = await import('../../elements/src/elements/checkout.js');
  document.body.innerHTML = '<div class="fct-payment-element" data-gateway="stripe" data-loading></div>';
  const box = document.querySelector('.fct-payment-element');
  box.getBoundingClientRect = () => ({ height: 147 });
  releaseCardBox(box);

  assert.equal(box.hasAttribute('data-loading'), false, 'theme.css fixes the height and clips only with data-loading.');
  assert.equal(box.style.height || '', '');
  assert.equal(box.style.overflow || '', '');
  assert.equal(box.style.minHeight, '147px');
});

for (const layout of ['classic', 'split']) {
  test(`CheckoutForm ${layout}: in page order, only terms and the captcha sit between the payment box and Pay`, async () => {
    const { astroRenderer } = await import('./render.mjs');
    const renderer = await astroRenderer();
    try {
      const html = (await renderer.render('CheckoutForm', { layout })).replace(/<script[\s\S]*?<\/script>/g, '');
      getClient().tokenStore.set('cart_token', 'tok');
      routeFetch(checkoutRoutes());
      document.body.innerHTML = html;
      await settle(30);
    } finally {
      await renderer.close();
    }
    // Every block of the form, in document order
    const blocks = [...document.querySelectorAll('fieldset[class*="fct-section-"], .fct-shipping-rates, .fct-payment, .fct-pay')].map((node) =>
      node.matches('.fct-payment') ? 'PAYMENT' : node.matches('.fct-pay') ? 'PAY' : node.matches('.fct-shipping-rates') ? 'rates' : /fct-section-([a-z_]+)/.exec(node.className)[1],
    );
    const between = blocks.slice(blocks.indexOf('PAYMENT') + 1, blocks.indexOf('PAY'));
    assert.ok(blocks.indexOf('PAYMENT') >= 0 && blocks.indexOf('PAY') > blocks.indexOf('PAYMENT'), blocks.join(' > '));
    assert.deepEqual(between.filter((name) => !['terms', 'captcha'].includes(name)), [], `Between the payment box and Pay: ${blocks.join(' > ')}`);
    // The contact first, the payment after the address, the shipping methods and the notes
    for (const before of ['contact', 'billing_address', 'rates', 'order']) {
      assert.ok(blocks.indexOf(before) >= 0 && blocks.indexOf(before) < blocks.indexOf('PAYMENT'), `${before} before Payment: ${blocks.join(' > ')}`);
    }
  });
}

test('with parts: order notes follow the shipping methods, and nothing sits between the payment fields and Pay', async () => {
  getClient().tokenStore.set('cart_token', 'tok');
  routeFetch(checkoutRoutes());
  document.body.innerHTML = `<fct-checkout>${PARTS_HTML}</fct-checkout>`;
  await settle(30);

  const shipping = document.querySelector('fct-checkout-shipping');
  const notes = document.querySelector('.fct-section-order');
  assert.equal(notes.closest('fct-checkout-shipping'), shipping, 'Notes are in the shipping part.');
  assert.ok(shipping.querySelector('.fct-shipping-rates').compareDocumentPosition(notes) & 4, 'After the shipping methods.');

  const payment = document.querySelector('fct-checkout-payment');
  assert.equal(payment.querySelector('.fct-section-order'), null);
  const kinds = [...payment.children].map((child) => (child.matches('.fct-payment') ? 'payment' : child.matches('.fct-pay') ? 'pay' : child.tagName === 'FORM' ? 'form' : 'other'));
  const between = kinds.slice(kinds.indexOf('payment') + 1, kinds.indexOf('pay'));
  // Only the submit step (terms, captcha) may stand between them
  const form = payment.querySelector(':scope > form');
  const sections = form ? [...form.querySelectorAll(':scope > fieldset')].map((fieldset) => fieldset.section) : [];
  assert.ok(between.every((kind) => kind === 'form'));
  assert.ok(sections.every((section) => ['terms', 'captcha'].includes(section)), `Only terms and the captcha above Pay, not ${sections}.`);
});
