/**
 * Product cards: a swatch switches the card's picture (and is remembered for the
 * quick view); "Choose options" opens the quick view, whose code loads on first use.
 * One delegated listener per document.
 */
export function startCards(root = document) {
  if (root.tfCardsStarted) {
    return;
  }
  root.tfCardsStarted = true;
  root.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const swatch = target && target.closest('.tf-swatch');
    if (swatch) {
      pickSwatch(swatch);
      return;
    }
    const quick = target && target.closest('[data-tf-quick-view]');
    if (quick) {
      const card = quick.closest('[data-tf-card]');
      import('./quick-view.js').then(({ openQuickView }) => openQuickView(quick.getAttribute('data-tf-quick-view'), quick, card && card.getAttribute('data-variant')));
    }
  });
}

/** Show this swatch's picture on its card and mark it pressed */
export function pickSwatch(swatch) {
  const card = swatch.closest('[data-tf-card]');
  if (!card) {
    return;
  }
  const image = card.querySelector('.tf-card-img');
  if (image) {
    image.setAttribute('src', swatch.getAttribute('data-src'));
    const srcset = swatch.getAttribute('data-srcset');
    if (srcset) {
      image.setAttribute('srcset', srcset);
    } else {
      image.removeAttribute('srcset');
    }
  }
  card.querySelectorAll('.tf-swatch').forEach((other) => other.setAttribute('aria-pressed', other === swatch ? 'true' : 'false'));
  card.setAttribute('data-variant', swatch.getAttribute('data-variant-id'));
}
