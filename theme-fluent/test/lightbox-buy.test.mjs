// The lightbox's buy bar, from the page's buy box, in a linkedom DOM.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from '../../astro/test/dom.mjs';

const { document } = installDom();
const { buyState, renderBuyBar } = await import('../src/scripts/lightbox-buy.js');

function page({ disabled = false, variation = '233', picker = true } = {}) {
  document.body.innerHTML = `<div class="fct-product-info">
    <h1 data-part="title">Harbour Linen Shirt</h1>
    <p data-part="price" data-variant-id="229" hidden><span data-part="now">$60.00</span></p>
    <p data-part="price" data-variant-id="233"><span data-part="now">$68.00</span><s data-part="was">$85.00</s></p>
    ${picker ? `<div class="fct-variant-picker" data-options>
      <fieldset data-part="option-group" data-option="colour"><label data-part="option"><input type="radio" name="c" value="sea-glass" checked><span data-part="option-title">Sea Glass</span></label></fieldset>
      <fieldset data-part="option-group" data-option="size"><label data-part="option"><input type="radio" name="s" value="m" checked><span data-part="option-title">M</span></label></fieldset>
    </div>` : ''}
    <fct-add-to-cart ${variation ? `variation-id="${variation}"` : ''} quantity="2"><button type="button"${disabled ? ' disabled' : ''}>Add to cart</button></fct-add-to-cart>
  </div>`;
  // As a browser does after a choice: the property, not the server's checked attribute (linkedom keeps them apart)
  for (const input of document.querySelectorAll('input[checked]')) input.checked = true;
  const bar = document.createElement('div');
  document.body.append(bar);
  return bar;
}

test('only the chosen radio counts, not one that kept the server\'s checked attribute', () => {
  page();
  const sand = document.createElement('label');
  sand.setAttribute('data-part', 'option');
  sand.innerHTML = '<input type="radio" name="c" value="sand" checked><span data-part="option-title">Sand</span>';
  document.querySelector('[data-option="colour"]').prepend(sand);
  sand.querySelector('input').checked = false;
  assert.equal(buyState(document).variant, 'Sea Glass / M');
});

test('the state is the buy box now: title, the chosen values, the shown price, the variant and quantity', () => {
  page();
  const state = buyState(document);
  assert.equal(state.title, 'Harbour Linen Shirt');
  assert.equal(state.variant, 'Sea Glass / M');
  assert.equal(state.price.getAttribute('data-variant-id'), '233');
  assert.deepEqual([state.variationId, state.quantity, state.buyable], ['233', '2', true]);
});

test('a buyable variant: its name and price, a <fct-add-to-cart> for it, and Buy now', () => {
  const bar = page();
  renderBuyBar(bar, document, { close() {} });
  assert.match(bar.textContent, /Harbour Linen Shirt.*Sea Glass \/ M.*\$68\.00.*\$85\.00/s);
  const add = bar.querySelector('fct-add-to-cart');
  assert.deepEqual([add.getAttribute('variation-id'), add.getAttribute('quantity')], ['233', '2']);
  assert.ok(bar.querySelector('[data-part="buy-now"]'));
  assert.equal(bar.querySelector('[data-part="price"]').hasAttribute('hidden'), false);
});

test('sold out: one button that says so, closes the viewer and puts focus on the picker', () => {
  const bar = page({ disabled: true });
  let closed = false;
  renderBuyBar(bar, document, { close: () => (closed = true) });
  const choose = bar.querySelector('[data-part="buy-choose"]');
  assert.equal(choose.textContent, 'Sold out');
  assert.equal(bar.querySelector('fct-add-to-cart'), null);
  // linkedom has no activeElement: record the focus call (and never compare DOM nodes in an assert:
  // a failing message would print the whole tree)
  let focused = '';
  document.querySelector('.fct-variant-picker input').focus = () => (focused = 'picker');
  choose.click();
  assert.equal(closed, true);
  assert.equal(focused, 'picker');
});

test('no variant chosen: Choose options', () => {
  const bar = page({ variation: '' });
  renderBuyBar(bar, document, { close() {} });
  assert.equal(bar.querySelector('[data-part="buy-choose"]').textContent, 'Choose options');
});

test('a page without a buy box hides the bar', () => {
  document.body.innerHTML = '';
  const bar = document.createElement('div');
  renderBuyBar(bar, document, { close() {} });
  assert.equal(bar.hidden, true);
});
