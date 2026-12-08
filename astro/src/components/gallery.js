/**
 * ProductGallery's variant images. Pure functions, shared by the build-time
 * render and the browser script.
 */

/** "classic-hoodie-2-300x300.jpeg" → "classic-hoodie-2": the file name without size suffix or extension */
const fileKey = (url) =>
  String(url || '')
    .split('?')[0]
    .split('/')
    .pop()
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/-\d+x\d+$/, '');

/**
 * Whether a variant image is the same picture as a gallery image: the same
 * attachment, or the same file once WordPress's copy suffix ("-1") is removed.
 */
export function sameImage(variantImage, galleryImage) {
  if (variantImage.id && variantImage.id === galleryImage.id) {
    return true;
  }
  const variant = fileKey(variantImage.url);
  const gallery = fileKey(galleryImage.url);
  return variant === gallery || variant.replace(/-\d+$/, '') === gallery;
}

/**
 * Where each variant's image is: { [variantId]: { index } } for a gallery image,
 * { [variantId]: { own: true } } for an image of its own. A variant with no
 * image is left out: the gallery keeps the image it shows.
 */
export function variantTargets(product) {
  const targets = {};
  for (const variant of product.variants || []) {
    if (!variant.image) {
      continue;
    }
    const index = product.images.findIndex((image) => sameImage(variant.image, image));
    targets[variant.id] = index >= 0 ? { index } : { own: true };
  }
  return targets;
}

/**
 * Show one main figure in a gallery element: `index` of a gallery image, or the
 * figure of a variant's own image. Only a gallery image has a current thumbnail.
 */
export function showImage(gallery, { index = -1, variantId = null }) {
  const own = variantId !== null ? gallery.querySelector(`[data-part="main"][data-variant-id="${variantId}"]`) : null;
  if (!own && index < 0) {
    return;
  }
  // grid-2col, stacked and slider show every gallery picture: only a variant's own picture comes and goes
  const allShown = ['grid-2col', 'stacked', 'slider'].includes(gallery.getAttribute('data-variant'));
  gallery.querySelectorAll('[data-part="main"]').forEach((figure) => {
    if (allShown && figure.hasAttribute('data-index')) {
      return;
    }
    figure.hidden = own ? figure !== own : figure.getAttribute('data-index') !== String(index);
  });
  gallery.querySelectorAll('[data-part="thumb"]').forEach((thumb) => {
    thumb.setAttribute('aria-current', String(!own && thumb.getAttribute('data-index') === String(index)));
  });
  // A slider shows every picture in one row: bring the chosen one into view
  if (gallery.getAttribute('data-variant') === 'slider' && !own) {
    const track = gallery.querySelector('[data-part="track"]');
    const figure = gallery.querySelector(`[data-part="main"][data-index="${index}"]`);
    if (track && figure) {
      const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
      track.scrollTo({ left: figure.offsetLeft - track.offsetLeft, behavior: reduce ? 'auto' : 'smooth' });
    }
  }
}

/** Apply a variant change to a gallery element, from its data-variant-targets map */
/**
 * Starts loading the picture a variant would show, before it is chosen: its figure's lazy image
 * becomes eager. The picker calls this on pointer over, focus and touch.
 */
export function previewVariant(gallery, variantId) {
  const targets = JSON.parse(gallery.getAttribute('data-variant-targets') || '{}');
  const target = targets[variantId];
  if (!target) {
    return;
  }
  const selector = target.own ? `[data-part="main"][data-variant-id="${variantId}"]` : `[data-part="main"][data-index="${target.index}"]`;
  gallery.querySelectorAll(`${selector} img[loading="lazy"]`).forEach((img) => img.setAttribute('loading', 'eager'));
}

export function showVariant(gallery, variantId) {
  const targets = JSON.parse(gallery.getAttribute('data-variant-targets') || '{}');
  const target = targets[variantId];
  if (!target) {
    return;
  }
  showImage(gallery, target.own ? { variantId } : { index: target.index });
}
