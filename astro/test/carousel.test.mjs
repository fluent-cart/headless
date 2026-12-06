// carousel.js: the buttons scroll the row by one view and turn off at either end
import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './dom.mjs';

const { document } = installDom();
const { initCarousels } = await import('../src/carousel.js');

const row = (scrollLeft, clientWidth, scrollWidth) => {
  document.body.innerHTML = `<button data-fct-carousel-prev aria-controls="c1"></button><button data-fct-carousel-next aria-controls="c1"></button><ul id="c1" data-fct-carousel></ul>`;
  const list = document.getElementById('c1');
  Object.defineProperties(list, { scrollLeft: { value: scrollLeft, writable: true }, clientWidth: { value: clientWidth }, scrollWidth: { value: scrollWidth } });
  const moves = [];
  list.scrollBy = (options) => moves.push(options);
  return { list, moves };
};

test('at the start, Previous is off and Next scrolls by about one view', () => {
  globalThis.matchMedia = () => ({ matches: false });
  const { moves } = row(0, 1000, 3000);
  initCarousels(document);
  const [prev, next] = document.querySelectorAll('button');
  assert.equal(prev.disabled, true);
  assert.equal(next.disabled, false);
  next.dispatchEvent(new Event('click'));
  assert.deepEqual(moves, [{ left: 900, behavior: 'smooth' }]);
});

test('at the end, Next is off; with reduced motion the row jumps', () => {
  globalThis.matchMedia = () => ({ matches: true });
  const { moves } = row(2000, 1000, 3000);
  initCarousels(document);
  const [prev, next] = document.querySelectorAll('button');
  assert.equal(next.disabled, true);
  assert.equal(prev.disabled, false);
  prev.dispatchEvent(new Event('click'));
  assert.deepEqual(moves, [{ left: -900, behavior: 'auto' }]);
});

test('a slider gallery scrolls its track to the shown picture', async () => {
  const { showImage } = await import('../src/components/gallery.js');
  document.body.innerHTML = `<div class="fct-product-gallery" data-variant="slider"><div data-part="track"><figure data-part="main" data-index="0"></figure><figure data-part="main" data-index="1"></figure></div><div data-part="thumbs"><button data-part="thumb" data-index="0"></button><button data-part="thumb" data-index="1"></button></div></div>`;
  const gallery = document.querySelector('.fct-product-gallery');
  const track = gallery.querySelector('[data-part="track"]');
  Object.defineProperty(track, 'offsetLeft', { value: 0 });
  Object.defineProperty(gallery.querySelector('[data-index="1"]'), 'offsetLeft', { value: 500 });
  const moves = [];
  track.scrollTo = (options) => moves.push(options);
  globalThis.matchMedia = () => ({ matches: false });
  showImage(gallery, { index: 1 });
  assert.deepEqual(moves, [{ left: 500, behavior: 'smooth' }]);
  assert.equal(gallery.querySelector('[data-part="thumb"][data-index="1"]').getAttribute('aria-current'), 'true');
});
