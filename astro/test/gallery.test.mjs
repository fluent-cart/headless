// ProductGallery's variant images: matching and switching in a real (linkedom) DOM
import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './dom.mjs';
import { previewVariant, sameImage, showImage, showVariant, variantTargets } from '../src/components/gallery.js';

const { document } = installDom();
const img = (id, file) => ({ id, url: `https://store.example.test/wp-content/uploads/2026/12/${file}`, sizes: [] });

test('a variant image matches a gallery image by id, by file, or by file without the "-1" copy suffix', () => {
  assert.ok(sameImage(img(5, 'a.jpeg'), img(5, 'b.jpeg')));
  assert.ok(sameImage(img(76276, 'classic-hoodie-2-1.jpeg'), img(76271, 'classic-hoodie-2.jpeg')));
  assert.ok(sameImage(img(1, 'classic-hoodie-2-300x300.jpeg'), img(2, 'classic-hoodie-2.jpeg')));
  assert.equal(sameImage(img(76275, 'classic-hoodie-1-1.jpeg'), img(76271, 'classic-hoodie-2.jpeg')), false);
  // Without the suffix, every "-1" file would match the first gallery image
  assert.equal(sameImage(img(9, 'classic-hoodie-2-1.jpeg'), img(8, 'classic-hoodie.jpeg')), false);
});

test('variantTargets maps each variant with an image to its thumbnail or to its own figure', () => {
  const product = {
    images: [img(76270, 'classic-hoodie-1.jpeg'), img(76271, 'classic-hoodie-2.jpeg')],
    variants: [
      { id: 44777, image: img(76275, 'classic-hoodie-1-1.jpeg') },
      { id: 44778, image: img(76276, 'classic-hoodie-2-1.jpeg') },
      { id: 44780, image: img(76278, 'classic-hoodie-4-1.jpeg') },
      { id: 44790, image: null },
    ],
  };
  assert.deepEqual(variantTargets(product), { 44777: { index: 0 }, 44778: { index: 1 }, 44780: { own: true } });
});

function gallery(targets) {
  document.body.innerHTML = `
    <div class="fct-product-gallery" data-variant-targets='${JSON.stringify(targets)}'>
      <figure data-part="main" data-index="0"></figure>
      <figure data-part="main" data-index="1" hidden></figure>
      <figure data-part="main" data-variant-id="44780" hidden></figure>
      <button data-part="thumb" data-index="0" aria-current="true"></button>
      <button data-part="thumb" data-index="1" aria-current="false"></button>
    </div>`;
  const root = document.querySelector('.fct-product-gallery');
  const shown = () => [...root.querySelectorAll('[data-part="main"]')].filter((figure) => !figure.hidden).map((figure) => figure.getAttribute('data-index') ?? 'own:' + figure.getAttribute('data-variant-id'));
  const current = () => [...root.querySelectorAll('[aria-current="true"]')].map((thumb) => thumb.getAttribute('data-index'));
  return { root, shown, current };
}

test('a variant change swaps the main image and the current thumbnail', () => {
  const { root, shown, current } = gallery({ 44778: { index: 1 }, 44780: { own: true } });
  showVariant(root, 44778);
  assert.deepEqual(shown(), ['1']);
  assert.deepEqual(current(), ['1']);

  showVariant(root, 44780);
  assert.deepEqual(shown(), ['own:44780']);
  assert.deepEqual(current(), [], 'An image the gallery lacks has no thumbnail.');
});

test('a variant without an image keeps the current image', () => {
  const { root, shown, current } = gallery({ 44778: { index: 1 } });
  showVariant(root, 44778);
  showVariant(root, 44790);
  assert.deepEqual(shown(), ['1']);
  assert.deepEqual(current(), ['1']);
});

test('a thumbnail shows its image after a variant image of its own', () => {
  const { root, shown, current } = gallery({ 44780: { own: true } });
  showVariant(root, 44780);
  showImage(root, { index: 0 });
  assert.deepEqual(shown(), ['0']);
  assert.deepEqual(current(), ['0']);
});

test('previewVariant starts loading the picture a variant would show: a gallery image or its own figure', () => {
  document.body.innerHTML = `<div class="fct-product-gallery" data-variant-targets='{"1":{"index":1},"2":{"own":true}}'>
    <figure data-part="main" data-index="0"><img loading="eager"></figure>
    <figure data-part="main" data-index="1" hidden><img loading="lazy"></figure>
    <figure data-part="main" data-variant-id="2" hidden><img loading="lazy"></figure>
  </div>`;
  const gallery = document.querySelector('.fct-product-gallery');
  previewVariant(gallery, 1);
  assert.equal(gallery.querySelector('[data-index="1"] img').getAttribute('loading'), 'eager');
  assert.equal(gallery.querySelector('[data-variant-id="2"] img').getAttribute('loading'), 'lazy', 'only the previewed one');
  previewVariant(gallery, 2);
  assert.equal(gallery.querySelector('[data-variant-id="2"] img').getAttribute('loading'), 'eager');
  previewVariant(gallery, 99);
});
