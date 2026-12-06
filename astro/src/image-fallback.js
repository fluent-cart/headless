/**
 * A product image that fails to load gets data-fct-failed. theme.css then hides
 * it (it stays in the accessibility tree with its alt text) and its frame,
 * [data-fct-frame], shows a neutral placeholder glyph. A logo with
 * data-fct-fallback gives way to the text beside it.
 */

const FRAME = '[data-fct-frame]';
/** An image that falls back to text next to it (the header logo), not to a placeholder */
const FALLBACK = 'img[data-fct-fallback]';
const watched = (img) => img.closest(FRAME) || (img.matches && img.matches(FALLBACK));

/** Capture-phase error listener: image errors do not bubble */
export function onImageError(event) {
  const img = event.target;
  if (img && img.tagName === 'IMG' && watched(img)) {
    img.setAttribute('data-fct-failed', '');
  }
}

/** Mark images that failed before this module ran */
export function markFailed(root) {
  root.querySelectorAll(`${FRAME} img, ${FALLBACK}`).forEach((img) => {
    if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) {
      img.setAttribute('data-fct-failed', '');
    }
  });
}

if (typeof document !== 'undefined') {
  document.addEventListener('error', onImageError, true);
  markFailed(document);
}
