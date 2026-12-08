// The address model: a shipping cart's main box is the delivery address, with
// "Use a different billing address"; a digital cart has one billing box.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { installDom, json, routeFetch, settle } from './dom.mjs';
import { checkoutCart } from './checkout-fixtures.mjs';
import { astroRenderer } from './render.mjs';

const { document } = installDom();
const { getClient } = await import('../../elements/src/client.js');
await import('../../elements/src/elements/checkout.js');

let renderer;
const markup = {};
before(async () => {
  renderer = await astroRenderer();
  for (const layout of ['classic', 'split']) {
    markup[layout] = (await renderer.render('CheckoutForm', { layout })).replace(/<script[\s\S]*?<\/script>/g, '');
  }
});
after(() => renderer?.close());

const US = [{ value: 'US', label: 'United States' }, { value: 'DE', label: 'Germany' }];
const f = (key, section, extra = {}) => ({ key, type: 'text', label: key, required: false, section, value: null, condition: null, submit_to: 'customer', config: {}, autocomplete: null, ...extra });
const ship = { key: 'ship_to_different', value: 'yes' };
/** The field list a test store sends for a cart that ships (checkout manifest) */
const shippingFields = () => [
  f('billing_full_name', 'contact', { label: 'Full Name', required: true }),
  f('billing_email', 'contact', { type: 'email', label: 'Email', required: true }),
  f('billing_country', 'billing_address', { type: 'select', label: 'Country', required: true, options: US }),
  f('billing_address_1', 'billing_address', { label: 'Street Address' }),
  f('billing_city', 'billing_address', { label: 'Town / City' }),
  f('billing_postcode', 'billing_address', { label: 'Postal / ZIP Code' }),
  f('is_business', 'business', { type: 'checkbox', label: 'I am purchasing as a business' }),
  f('billing_company_name', 'business', { label: 'Company Name', condition: { key: 'is_business', value: 'yes' } }),
  f('ship_to_different', 'shipping_address', { type: 'checkbox', label: 'Ship to a different address?' }),
  f('shipping_full_name', 'shipping_address', { label: 'Full Name', required: true, condition: ship }),
  f('shipping_country', 'shipping_address', { type: 'select', label: 'Country', required: true, options: US, condition: ship }),
  f('shipping_address_1', 'shipping_address', { label: 'Street Address', condition: ship }),
  f('shipping_address_2', 'shipping_address', { label: 'Apartment', condition: ship }),
  f('shipping_city', 'shipping_address', { label: 'Town / City', condition: ship }),
  f('shipping_postcode', 'shipping_address', { label: 'Postal / ZIP Code', condition: ship }),
  f('order_notes', 'order', { type: 'textarea', label: 'Order Notes' }),
];
/** A test store's digital-only manifest: no shipping fields, and no order notes either */
const digitalFields = () => shippingFields().filter((field) => !/^(ship_to_different|shipping_|order_notes$)/.test(field.key));

/** A store that keeps what the PATCHes saved and answers the manifest with it, as core does */
function store({ fields, requiresShipping, saved = {} }) {
  const values = { ...saved };
  const patches = [];
  const calls = routeFetch({
    'GET cart': { cart: checkoutCart() },
    'GET checkout/manifest': () => json(200, { fields: fields.map((field) => ({ ...field, value: values[field.key] ?? field.value })), requires_shipping: requiresShipping, gateways: [] }),
    'GET cart/shipping-rates': { rates: [{ id: '3', title: 'Standard', cost: { amount: '5.00', currency_code: 'USD' }, selected: true }], message: null },
    'PATCH cart/customer': (body) => {
      patches.push(body);
      Object.assign(values, body);
      return json(200, { cart: checkoutCart() });
    },
  });
  return { values, patches, calls };
}

async function mount(layout, options) {
  getClient().tokenStore.set('cart_token', 'tok');
  const fake = store(options);
  document.body.innerHTML = markup[layout];
  await settle(40);
  return { element: document.querySelector('fct-checkout'), ...fake };
}

const shown = (element, key) => {
  const input = element.querySelector(`[name="${key}"]`);
  return !!input && !input.closest('[hidden]');
};
const isHidden = (node) => node.hasAttribute('hidden');
const box = (element, title) => [...element.querySelectorAll('fieldset')].find((fieldset) => fieldset.querySelector('legend')?.textContent === title);
async function change(element, key, value) {
  const input = element.querySelector(`[name="${key}"]`);
  if (input.type === 'checkbox') input.checked = value; else input.value = value;
  input.dispatchEvent(new Event('change'));
  await settle(20);
}

for (const layout of ['classic', 'split']) {
  test(`${layout}, a cart that ships: the main box is Delivery with the shipping fields shown; billing is hidden behind "Use a different billing address"`, async () => {
    const { element } = await mount(layout, { fields: shippingFields(), requiresShipping: true });
    const delivery = box(element, 'Delivery');
    assert.ok(delivery, 'A box titled Delivery.');
    assert.equal(isHidden(delivery), false);
    // The ship-to-different bug: the shipping fields stayed hidden
    for (const key of ['shipping_full_name', 'shipping_country', 'shipping_address_1', 'shipping_city', 'shipping_postcode']) {
      assert.ok(shown(element, key), `${key} shows in the delivery box`);
      assert.ok(delivery.contains(element.querySelector(`[name="${key}"]`)), `${key} is in the delivery box`);
    }
    const toggle = element.querySelector('[name="ship_to_different"]');
    assert.equal(toggle.closest('label').textContent.trim(), 'Use a different billing address');
    // Unticked (linkedom leaves .checked undefined when the attribute is absent)
    assert.notEqual(toggle.checked, true);
    assert.equal(toggle.hasAttribute('checked'), false);
    for (const key of ['billing_full_name', 'billing_country', 'billing_city']) {
      assert.equal(shown(element, key), false, `${key} hidden while billing = delivery`);
    }
    assert.ok(shown(element, 'billing_email'), 'The email stays in Contact.');
  });
}

test('unticked: an edit in the delivery box saves the same value to shipping_* and billing_*, with ship_to_different no', async () => {
  const { element, patches } = await mount('classic', { fields: shippingFields(), requiresShipping: true });
  await change(element, 'shipping_city', 'Austin');
  assert.deepEqual(patches.at(-1), { shipping_city: 'Austin', billing_city: 'Austin' });
  await change(element, 'shipping_full_name', 'Ada Lovelace');
  assert.deepEqual(patches.at(-1), { shipping_full_name: 'Ada Lovelace', billing_full_name: 'Ada Lovelace' });
  assert.ok(!patches.some((body) => body.ship_to_different === 'yes'));
});

test('ticked: the billing box opens (name first, as Delivery); delivery edits go to shipping_* only, billing edits to billing_*; unticking copies delivery back to billing', async () => {
  const { element, patches, values } = await mount('classic', { fields: shippingFields(), requiresShipping: true });
  await change(element, 'shipping_city', 'Austin');
  await change(element, 'ship_to_different', true);

  const tick = patches.find((body) => body.ship_to_different === 'yes');
  assert.ok(tick, 'ship_to_different yes is saved');
  assert.equal(tick.shipping_city, 'Austin', 'With the whole delivery address, so the shipping side is complete');
  const billing = box(element, 'Billing address');
  assert.ok(billing && !isHidden(billing), 'The billing box opens.');
  const keys = [...billing.querySelectorAll('[name]')].map((input) => input.name);
  // Changed on purpose: the same order as the delivery box (it was country first)
  assert.deepEqual(keys.slice(0, 2), ['billing_full_name', 'billing_country'], 'Name, then country, as in Delivery.');
  assert.ok(keys.includes('billing_full_name') && keys.includes('billing_city'));
  for (const key of keys) assert.ok(shown(element, key), `${key} shows`);

  await change(element, 'billing_city', 'Paris');
  assert.deepEqual(patches.at(-1), { billing_city: 'Paris' });
  await change(element, 'shipping_city', 'Dallas');
  assert.deepEqual(patches.at(-1), { shipping_city: 'Dallas' });

  await change(element, 'ship_to_different', false);
  assert.equal(values.ship_to_different, 'no');
  assert.equal(values.billing_city, 'Dallas', 'Billing is the delivery address again.');
  assert.equal(isHidden(box(element, 'Billing address')), true);
});

test('a cart saved with ship_to_different yes loads into the model: delivery shows the shipping address, the billing box is open with the billing address', async () => {
  const { element } = await mount('classic', {
    fields: shippingFields(),
    requiresShipping: true,
    saved: { ship_to_different: 'yes', shipping_city: 'Berlin', shipping_country: 'DE', billing_city: 'Paris', billing_country: 'US' },
  });
  assert.equal(element.querySelector('[name="ship_to_different"]').hasAttribute('checked'), true, 'Ticked.');
  assert.ok(box(element, 'Delivery').contains(element.querySelector('[name="shipping_city"]')));
  assert.equal(element.querySelector('[name="shipping_city"]').value, 'Berlin');
  assert.equal(isHidden(box(element, 'Billing address')), false);
  assert.equal(element.querySelector('[name="billing_city"]').value, 'Paris');
});

test('a cart saved with only a billing address (ship_to_different no) shows it in the delivery box', async () => {
  const { element } = await mount('classic', { fields: shippingFields(), requiresShipping: true, saved: { billing_city: 'Lyon', billing_full_name: 'Ann' } });
  assert.equal(element.querySelector('[name="shipping_city"]').value, 'Lyon');
  assert.equal(element.querySelector('[name="shipping_full_name"]').value, 'Ann');
});

// Changed on purpose: split's digital box was "Billing details"
for (const [layout, title] of [['classic', 'Billing address'], ['split', 'Billing address']]) {
  test(`${layout}, a digital cart: one box titled "${title}", no billing toggle, no shipping method`, async () => {
    const { element } = await mount(layout, { fields: digitalFields(), requiresShipping: false });
    const main = box(element, title);
    assert.ok(main && !isHidden(main), `A ${title} box.`);
    assert.ok(main.contains(element.querySelector('[name="billing_country"]')));
    assert.equal(element.querySelector('[name="ship_to_different"]'), null);
    assert.equal(box(element, 'Delivery'), undefined);
    assert.equal(element.querySelector('.fct-shipping-rates').hidden, true);
    assert.equal(element.querySelector('fct-checkout-shipping').hidden, true, 'No empty shipping part to add a gap.');
  });
}
