// The option picker's logic: which variant the choices name, which values can be chosen
import test from 'node:test';
import assert from 'node:assert/strict';
import { available, choicesOf, choose, resolveVariant } from '../lib/variants.mjs';

const v = (id, colour, size) => ({ id, options: { colour, size } });
const product = {
  options: [
    { slug: 'colour', name: 'Colour', values: [{ slug: 'sand', name: 'Sand' }, { slug: 'sea', name: 'Sea' }] },
    { slug: 'size', name: 'Size', values: [{ slug: 's', name: 'S' }, { slug: 'm', name: 'M' }] },
  ],
  // No Sea in S
  variants: [v(1, 'sand', 's'), v(2, 'sand', 'm'), v(3, 'sea', 'm')],
};

test('the choices of a variant, the default first; the variant that matches every choice', () => {
  assert.deepEqual(choicesOf(product, 2), { colour: 'sand', size: 'm' });
  assert.deepEqual(choicesOf(product, null), { colour: 'sand', size: 's' });
  assert.equal(resolveVariant(product, { colour: 'sea', size: 'm' }).id, 3);
  assert.equal(resolveVariant(product, { colour: 'sea', size: 's' }), null);
});

test('a value no variant has with the other choices cannot be chosen', () => {
  assert.equal(available(product, { colour: 'sand', size: 's' }, 'colour', 'sea'), false);
  assert.equal(available(product, { colour: 'sand', size: 'm' }, 'colour', 'sea'), true);
});

test('choosing keeps the other choices when a variant has them, else moves to a variant with the new value', () => {
  assert.deepEqual(choose(product, { colour: 'sand', size: 's' }, 'size', 'm'), { colour: 'sand', size: 'm' });
  assert.deepEqual(choose(product, { colour: 'sand', size: 's' }, 'colour', 'sea'), { colour: 'sea', size: 'm' });
});
