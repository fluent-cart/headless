// A product image that fails to load is marked, so theme.css shows the placeholder
import test from 'node:test';
import assert from 'node:assert/strict';
import { markFailed, onImageError } from '../../elements/src/image-fallback.js';

const img = ({ inFrame = true, fallback = false, complete = true, naturalWidth = 0, src = 'x.jpg' } = {}) => ({
  tagName: 'IMG',
  complete,
  naturalWidth,
  attributes: { src },
  closest: (selector) => (selector === '[data-fct-frame]' && inFrame ? {} : null),
  matches: (selector) => selector === 'img[data-fct-fallback]' && fallback,
  getAttribute(name) { return this.attributes[name] ?? null; },
  setAttribute(name, value) { this.attributes[name] = value; },
});

test('a failed image in a frame is marked', () => {
  const image = img();
  onImageError({ target: image });
  assert.equal(image.attributes['data-fct-failed'], '');
});

test('a failed image outside a frame, or another element, is left alone', () => {
  const outside = img({ inFrame: false });
  onImageError({ target: outside });
  assert.equal(outside.attributes['data-fct-failed'], undefined);
  const script = { ...img(), tagName: 'SCRIPT' };
  onImageError({ target: script });
  assert.equal(script.attributes['data-fct-failed'], undefined);
});

test('a failed logo with data-fct-fallback is marked, so the name shows instead', () => {
  const logo = img({ inFrame: false, fallback: true });
  onImageError({ target: logo });
  assert.equal(logo.attributes['data-fct-failed'], '');
});

test('images that failed before the script ran are marked; loaded and pending ones are not', () => {
  const broken = img();
  const loaded = img({ naturalWidth: 300 });
  const pending = img({ complete: false });
  markFailed({ querySelectorAll: () => [broken, loaded, pending] });
  assert.equal(broken.attributes['data-fct-failed'], '');
  assert.equal(loaded.attributes['data-fct-failed'], undefined);
  assert.equal(pending.attributes['data-fct-failed'], undefined);
});
