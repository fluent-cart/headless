// Product page variants: Price, VariantPicker (and PlanPicker), VariantCompare, ProductInfo, ProductGallery
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { astroRenderer } from './render.mjs';
import { image, product, usd, variant } from './fixtures.mjs';

let renderer;
before(async () => (renderer = await astroRenderer()));
after(() => renderer?.close());
const render = (...args) => renderer.render(...args);
const count = (html, needle) => html.split(needle).length - 1;
const plan = (id, interval, amount, extra = {}) => variant(id, { title: interval, price: usd(amount), payment_type: 'subscription', subscription: { interval, times: 0, trial_days: 0, signup_fee: null, signup_fee_label: '' }, ...extra });

test('Price: no variant and no badge by default; "Save N%" only for a real sale, rounded down', async () => {
  const plain = await render('Price', { price: usd('15.00'), compareAt: usd('20.00') });
  assert.doesNotMatch(plain, /data-variant=|data-part="savings"/);
  assert.match(await render('Price', { price: usd('15.00'), compareAt: usd('20.00'), showSavings: true }), /data-part="savings">Save 25%</);
  assert.match(await render('Price', { price: usd('16.99'), compareAt: usd('20.00'), showSavings: true }), /Save 15%/, '15.05% shows as 15, never 16');
  assert.doesNotMatch(await render('Price', { price: usd('20.00'), compareAt: usd('20.00'), showSavings: true }), /savings/);
  assert.doesNotMatch(await render('Price', { price: usd('20.00'), showSavings: true }), /savings/);
  for (const look of ['stacked', 'large']) {
    assert.match(await render('Price', { price: usd('15.00'), variant: look }), new RegExp(`class="fct-price" data-variant="${look}"`));
  }
});

test('VariantPicker: chips by default; swatches keep the name for assistive tech; select is a native select', async () => {
  const shirt = product({ variants: [variant(1, { image: image(3) }), variant(2, { in_stock: false })] });
  const chips = await render('VariantPicker', { product: shirt });
  assert.doesNotMatch(chips, /data-variant=/);
  const swatches = await render('VariantPicker', { product: shirt, variant: 'swatches' });
  assert.match(swatches, /data-variant="swatches"/);
  assert.match(swatches, /title="Size 1"/);
  assert.match(swatches, /class="fct-visually-hidden"[^>]*>Size 1</);
  assert.match(swatches, /data-part="option-swatch" data-letter aria-hidden="true">S</, 'No picture: a letter.');
  const select = await render('VariantPicker', { product: shirt, variant: 'select' });
  assert.match(select, /<select data-part="select" name="fct-variant-7" aria-label="Option">/);
  assert.match(select, /<option value="2"[^>]*disabled[^>]*>Size 2 \(sold out\)<\/option>/);
  assert.match(await render('VariantPicker', { product: shirt, name: 'demo-a' }), /name="demo-a"/);
});

test('PlanPicker: plan cards with price per interval, trial and fee; "Save N%" only against a real monthly price', async () => {
  const club = product({ variants: [plan(1, 'monthly', '9.00'), plan(2, 'yearly', '90.00', { subscription: { interval: 'yearly', times: 0, trial_days: 14, signup_fee: usd('5.00'), signup_fee_label: 'Joining fee' } })] });
  const html = await render('PlanPicker', { product: club });
  assert.match(html, /class="fct-variant-picker" data-product-id="7" data-variant="plans"/);
  assert.match(html, /<legend data-part="label">Plan<\/legend>/);
  assert.match(html, /data-part="option-price">\$90\.00<small>\/year<\/small>/);
  assert.equal(count(html, 'data-part="option-savings"'), 1, 'Only the yearly plan saves.');
  assert.match(html, /Save 16%/, '90 / 12 = 7.50 against 9.00 is 16.7%: 16');
  assert.match(html, /14-day free trial · Joining fee \$5\.00/);
  const noMonthly = product({ variants: [plan(1, 'quarterly', '25.00'), plan(2, 'yearly', '90.00')] });
  assert.doesNotMatch(await render('PlanPicker', { product: noMonthly }), /option-savings/, 'No monthly price: nothing to compare with.');
  // Found on a test store: a product mixing tiers (two yearly plans) and a monthly instalment plan
  const tiers = product({ variants: [plan(1, 'monthly', '238.00', { subscription: { interval: 'monthly', times: 10, trial_days: 0, signup_fee: null, signup_fee_label: '' } }), plan(2, 'yearly', '199.00'), plan(3, 'yearly', '499.00')] });
  assert.doesNotMatch(await render('PlanPicker', { product: tiers }), /option-savings/, 'Tiers and instalments are not one set of plans.');
});

test('VariantCompare: one row per variant with price, billing and stock; nothing for one variant', async () => {
  const club = product({ variants: [plan(1, 'monthly', '9.00'), plan(2, 'yearly', '90.00'), variant(3, { title: 'Gift card', price: usd('50.00'), compare_at_price: usd('60.00'), in_stock: false })] });
  const html = await render('VariantCompare', { product: club });
  assert.match(html, /<caption>Compare Pour-over kettle options<\/caption>/);
  assert.equal(count(html, 'data-variant-row='), 3);
  assert.match(html, /<td>Every month<\/td>/);
  assert.match(html, /<td>One-time<\/td>/);
  assert.match(html, /data-in-stock="false">Sold out/);
  assert.match(html, /Save 16%/);
  assert.equal(await render('VariantCompare', { product: product() }), '');
});

test('ProductInfo: as before by default; variant, heading level, picker and price options pass through', async () => {
  const shirt = product({ variants: [variant(1), variant(2)] });
  const plain = await render('ProductInfo', { product: shirt });
  assert.doesNotMatch(plain, /class="fct-product-info"[^>]*data-variant=/);
  assert.match(plain, /<h1 data-part="title">/);
  const custom = await render('ProductInfo', { product: shirt, variant: 'side-panel', headingLevel: 2, picker: 'select', priceVariant: 'large', showSavings: true, pickerName: 'demo' });
  assert.match(custom, /class="fct-product-info"[^>]*data-variant="side-panel"/);
  assert.match(custom, /<h2 data-part="title">/);
  assert.match(custom, /<select data-part="select" name="demo"/);
  assert.match(custom, /class="fct-price" data-variant="large"/);
});

test('ProductGallery: as before by default; the slider puts the pictures in a labelled track and the thumbnails become dots', async () => {
  const shirt = product({ images: [image(1), image(2), image(3)] });
  const plain = await render('ProductGallery', { product: shirt });
  assert.doesNotMatch(plain, /data-variant=|data-part="track"/);
  assert.equal(count(plain.split('data-part="thumbs"')[1], '<img'), 3, 'Thumbnails carry pictures.');
  assert.equal(count(plain, ' hidden'), 2, 'Thumbs-left shows one picture at a time.');
  for (const look of ['grid-2col', 'stacked']) {
    assert.doesNotMatch((await render('ProductGallery', { product: shirt, variant: look })).split('data-part="thumbs"')[0], / hidden/, `${look}: every picture shows, no hidden figure to override`);
  }
  const slider = await render('ProductGallery', { product: shirt, variant: 'slider' });
  assert.match(slider, /data-variant="slider"/);
  assert.match(slider, /<div data-part="track" tabindex="0" aria-label="Pour-over kettle pictures">/);
  assert.equal(count(slider, 'data-part="thumb"'), 3);
  assert.doesNotMatch(slider.split('data-part="thumbs"')[1], /<img/, 'Dots, not pictures.');
  for (const look of ['thumbs-below', 'grid-2col', 'stacked']) {
    assert.match(await render('ProductGallery', { product: shirt, variant: look }), new RegExp(`data-variant="${look}"`));
  }
});
