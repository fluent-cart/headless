// VariantPicker for a product with options (advanced variations): one group per option at build time.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { astroRenderer } from './render.mjs';

let renderer;
before(async () => (renderer = await astroRenderer()));
after(() => renderer?.close());

const money = (amount) => ({ amount, currency_code: 'USD' });
const image = (file) => ({ url: `https://store.example.test/${file}`, alt: '', width: 800, height: 1000, sizes: [{ url: `https://store.example.test/thumb-${file}`, width: 150 }] });
const variant = (id, colour, size, inStock = true) => ({ id, title: `${colour} / ${size}`, sku: null, price: money('68.00'), compare_at_price: null, in_stock: inStock, payment_type: 'onetime', subscription: null, image: image(`${colour}.jpg`), options: { colour, size } });
const shirt = {
  id: 9, slug: 'shirt', title: 'Shirt', default_variant_id: 2,
  options: [
    { name: 'Colour', slug: 'colour', values: [{ name: 'Sand', slug: 'sand' }, { name: 'Clay', slug: 'clay' }] },
    { name: 'Size', slug: 'size', values: [{ name: 'S', slug: 's' }, { name: 'XL', slug: 'xl' }] },
  ],
  // No Clay in XL
  variants: [variant(1, 'sand', 's'), variant(2, 'sand', 'xl'), variant(3, 'clay', 's')],
};

test('one group per option, legend = the option name, the default variant\'s values checked', async () => {
  const html = await renderer.render('VariantPicker', { product: shirt });
  assert.match(html, /<div class="fct-variant-picker" data-product-id="9" data-options/);
  assert.deepEqual([...html.matchAll(/data-option="([a-z]+)"><legend data-part="label">([^<]+)</g)].map((m) => [m[1], m[2]]), [['colour', 'Colour'], ['size', 'Size']]);
  assert.match(html, /name="fct-variant-9-colour" value="sand" checked/);
  assert.match(html, /name="fct-variant-9-size" value="xl" checked/);
  // With XL chosen, Clay (no Clay in XL) is disabled from the first paint
  assert.match(html, /name="fct-variant-9-colour" value="clay" disabled/);
  assert.match(html, /<script type="application\/json" data-part="variants">\[\{"id":1,"options":\{"colour":"sand","size":"s"\}/);
});

test('with swatches, the option that decides the picture shows pictures; the other stays text', async () => {
  const html = await renderer.render('VariantPicker', { product: shirt, variant: 'swatches' });
  const colour = html.slice(html.indexOf('data-option="colour"'), html.indexOf('data-option="size"'));
  const size = html.slice(html.indexOf('data-option="size"'));
  assert.match(colour, /data-picture[^>]*>.*?<img data-part="option-swatch" src="https:\/\/store\.example\.test\/thumb-sand\.jpg"/s);
  assert.match(colour, /class="fct-visually-hidden"[^>]*>Sand</);
  assert.doesNotMatch(size, /<img/);
});

test('select look: one select per option', async () => {
  const html = await renderer.render('VariantPicker', { product: shirt, variant: 'select' });
  assert.equal((html.match(/<select data-part="select"/g) || []).length, 2);
  assert.match(html, /<select data-part="select" name="fct-variant-9-size" aria-label="Size">/);
  assert.match(html, /<option value="clay" disabled>Clay<\/option>/);
});

test('a product without options keeps the variant list', async () => {
  const html = await renderer.render('VariantPicker', { product: { ...shirt, options: [] } });
  assert.match(html, /<fieldset class="fct-variant-picker" data-product-id="9">/);
  assert.match(html, /value="1"/);
  assert.doesNotMatch(html, /data-options/);
});
