import { galleryImages } from './gallery.js';
import { renderBuyBar } from './lightbox-buy.js';

/**
 * A full-screen lightbox over the product gallery: a modal dialog (focus kept
 * inside, Escape closes), previous/next buttons and arrow keys, swipe on touch,
 * a click on the picture zooms in at that point, a live "2 of 5". Focus returns
 * to the button that opened it. One dialog per page; its listeners are added
 * once, and each opening sets the pictures it shows.
 */
let box = null;
const state = { images: [], index: 0, opener: null, startX: null, stopBuy: () => {} };

function show(next) {
  const { images } = state;
  state.index = (next + images.length) % images.length;
  const current = images[state.index];
  const image = box.querySelector('[data-part="image"]');
  image.setAttribute('src', current.src);
  if (current.srcset) image.setAttribute('srcset', current.srcset);
  else image.removeAttribute('srcset');
  image.setAttribute('sizes', '100vw');
  image.setAttribute('alt', current.alt);
  box.querySelector('[data-part="stage"]').removeAttribute('data-zoomed');
  box.querySelector('[data-part="count"]').textContent = `${state.index + 1} of ${images.length}`;
  box.querySelectorAll('.tf-lightbox-nav').forEach((button) => (button.hidden = images.length < 2));
}

function create() {
  box = document.createElement('dialog');
  box.className = 'tf-lightbox';
  box.setAttribute('aria-label', 'Product images');
  box.innerHTML = `
    <p class="tf-lightbox-count" aria-live="polite" data-part="count"></p>
    <button type="button" class="tf-lightbox-close" data-part="close" aria-label="Close">×</button>
    <button type="button" class="tf-lightbox-nav" data-part="prev" aria-label="Previous image">‹</button>
    <figure class="tf-lightbox-stage" data-part="stage"><img alt="" data-part="image" /></figure>
    <button type="button" class="tf-lightbox-nav" data-part="next" aria-label="Next image">›</button>
    <div class="tf-lightbox-buy" data-part="buy" hidden></div>`;
  const stage = box.querySelector('[data-part="stage"]');
  const image = box.querySelector('[data-part="image"]');
  box.querySelector('[data-part="prev"]').addEventListener('click', () => show(state.index - 1));
  box.querySelector('[data-part="next"]').addEventListener('click', () => show(state.index + 1));
  box.querySelector('[data-part="close"]').addEventListener('click', () => box.close());
  box.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') show(state.index - 1);
    if (event.key === 'ArrowRight') show(state.index + 1);
  });
  stage.addEventListener('click', (event) => {
    const zoomed = stage.hasAttribute('data-zoomed');
    if (!zoomed) {
      const area = image.getBoundingClientRect();
      if (area.width) image.style.transformOrigin = `${((event.clientX - area.left) / area.width) * 100}% ${((event.clientY - area.top) / area.height) * 100}%`;
    }
    stage.toggleAttribute('data-zoomed', !zoomed);
  });
  stage.addEventListener('pointerdown', (event) => (state.startX = event.clientX));
  stage.addEventListener('pointerup', (event) => {
    if (state.startX !== null && Math.abs(event.clientX - state.startX) > 50 && !stage.hasAttribute('data-zoomed')) {
      show(state.index + (event.clientX < state.startX ? 1 : -1));
    }
    state.startX = null;
  });
  box.addEventListener('close', () => {
    state.stopBuy();
    state.stopBuy = () => {};
    box.removeAttribute('data-buy');
    state.opener?.focus?.();
  });
  document.body.append(box);
}

export function openLightbox(root, opener) {
  const images = galleryImages(root);
  if (!images.length) {
    return null;
  }
  if (!box) {
    create();
  }
  state.images = images;
  state.opener = opener;
  show(Math.max(0, images.findIndex((image) => image.current)));
  // The buy bar, from the page's buy box as it is now (theme.product.lightboxBuy)
  const bar = box.querySelector('[data-part="buy"]');
  if (root.closest('[data-tf-lightbox-buy]')) {
    const checkoutUrl = document.querySelector('fct-cart')?.getAttribute('checkout-url') || '/checkout';
    state.stopBuy = renderBuyBar(bar, document, { close: () => box.close(), checkoutUrl });
    box.toggleAttribute('data-buy', !bar.hidden);
  } else {
    bar.hidden = true;
  }
  if (typeof box.showModal === 'function') box.showModal();
  else box.setAttribute('open', '');
  box.querySelector('[data-part="close"]').focus();
  return { show, index: () => state.index, box };
}
