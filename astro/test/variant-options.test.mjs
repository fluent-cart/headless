// The options picker's logic in a real (linkedom) DOM: Colour x Size with one combination deleted
// and one sold out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './dom.mjs';
import { resolveVariant, currentChoices, showChoices, chooseOption } from '../src/components/variant-options.js';

const { document } = installDom();

const variants = [
  { id: 1, options: { colour: 'sand', size: 's' }, in_stock: true, image: 'sand.jpg' },
  { id: 2, options: { colour: 'sand', size: 'xl' }, in_stock: true, image: 'sand.jpg' },
  { id: 3, options: { colour: 'clay', size: 's' }, in_stock: true, image: 'clay.jpg' },
  // No clay in XL at all; sea in S is sold out
  { id: 4, options: { colour: 'sea', size: 's' }, in_stock: false, image: 'sea.jpg' },
  { id: 5, options: { colour: 'sea', size: 'xl' }, in_stock: true, image: 'sea.jpg' },
];

function picker(choice = { colour: 'sand', size: 's' }) {
  const radios = (slug, values) => values.map((value) => `<label data-part="option"><input type="radio" name="p-${slug}" value="${value}"${choice[slug] === value ? ' checked' : ''}><span data-part="option-note" hidden>Not available</span></label>`).join('');
  document.body.innerHTML = `<div class="fct-variant-picker" data-options data-product-id="9">
    <fieldset data-part="option-group" data-option="colour"><div data-part="options">${radios('colour', ['sand', 'clay', 'sea'])}</div></fieldset>
    <fieldset data-part="option-group" data-option="size"><div data-part="options">${radios('size', ['s', 'xl'])}</div></fieldset>
    <script type="application/json" data-part="variants">${JSON.stringify(variants)}</script>
  </div>`;
  return document.querySelector('.fct-variant-picker');
}
const input = (root, slug, value) => root.querySelector(`[data-option="${slug}"] input[value="${value}"]`);

test('the choices pick the variant; a deleted or sold-out combination keeps the new value and moves the others', () => {
  assert.equal(resolveVariant(variants, { colour: 'clay', size: 's' }).id, 3);
  // Clay in XL does not exist: keep clay, fall back to S
  assert.equal(resolveVariant(variants, { colour: 'clay', size: 'xl' }, { slug: 'colour', value: 'clay' }).id, 3);
  // Sea in S is sold out: keep sea, move to XL
  assert.equal(resolveVariant(variants, { colour: 'sea', size: 's' }, { slug: 'colour', value: 'sea' }).id, 5);
});

test('each value is disabled when no in-stock variant has it with the other choices, missing or sold out', () => {
  const root = picker();
  showChoices(root, variants, { colour: 'sand', size: 's' });
  // With size S: sea is sold out in S
  assert.equal(input(root, 'colour', 'sea').disabled, true);
  assert.equal(input(root, 'colour', 'clay').disabled, false);
  assert.equal(input(root, 'colour', 'sea').closest('[data-part="option"]').querySelector('[data-part="option-note"]').hidden, false);
  showChoices(root, variants, { colour: 'clay', size: 's' });
  // With clay: XL does not exist
  assert.equal(input(root, 'size', 'xl').disabled, true);
  assert.equal(input(root, 'size', 's').disabled, false);
});

test('choosing a value checks the variant\'s values in every group and returns it with its picture', () => {
  const root = picker({ colour: 'sand', size: 'xl' });
  const sea = input(root, 'colour', 'sea');
  sea.checked = true;
  const variant = chooseOption(root, sea);
  assert.equal(variant.id, 5);
  assert.equal(variant.image, 'sea.jpg');
  assert.deepEqual(currentChoices(root), { colour: 'sea', size: 'xl' });
  // With sea: S is sold out
  assert.equal(input(root, 'size', 's').disabled, true);
});

test('a select per option works the same', () => {
  document.body.innerHTML = `<div class="fct-variant-picker" data-options>
    <fieldset data-part="option-group" data-option="colour"><select><option value="sand" selected>Sand</option><option value="clay">Clay</option></select></fieldset>
    <fieldset data-part="option-group" data-option="size"><select><option value="s">S</option><option value="xl" selected>XL</option></select></fieldset>
    <script type="application/json" data-part="variants">${JSON.stringify(variants)}</script></div>`;
  const root = document.querySelector('.fct-variant-picker');
  const colour = root.querySelector('[data-option="colour"] select');
  // linkedom cannot set option.selected (browsers can), so the choice is passed as the changed input
  // and the result is read from the variant and the disabled states, not from the selects
  assert.equal(chooseOption(root, { closest: (selector) => colour.closest(selector), value: 'clay' }).id, 3);
  assert.equal(root.querySelector('[data-option="size"] option[value="xl"]').disabled, true);
});

test('previewOption names the variant a value would select, and changes nothing', async () => {
  const { previewOption } = await import('../src/components/variant-options.js');
  const root = picker({ colour: 'sand', size: 'xl' });
  const marked = () => [...root.querySelectorAll('input[checked]')].map((item) => item.value);
  assert.equal(previewOption(root, input(root, 'colour', 'sea')).id, 5);
  // (linkedom reads the checked attribute, not the property, so the attributes are what is compared)
  assert.deepEqual(marked(), ['sand', 'xl'], 'nothing is chosen');
});
