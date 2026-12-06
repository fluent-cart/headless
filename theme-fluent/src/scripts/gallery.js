/**
 * The product gallery's extras over the kit's ProductGallery: hover zoom on
 * pointer devices (a transform: nothing moves), and the full-screen lightbox,
 * opened from the button or a click on the picture. The lightbox code loads on
 * first use.
 */
export function startGallery(root) {
  if (!root || root.tfStarted) {
    return;
  }
  root.tfStarted = true;
  const fine = typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches;
  const open = (from) => import('./lightbox.js').then(({ openLightbox }) => openLightbox(root, from));

  root.querySelector('[data-part="zoom-open"]')?.addEventListener('click', (event) => open(event.currentTarget));
  for (const figure of root.querySelectorAll('[data-part="main"]')) {
    figure.addEventListener('click', () => open(root.querySelector('[data-part="zoom-open"]') || figure));
    if (!fine) {
      continue;
    }
    figure.addEventListener('pointermove', (event) => {
      const image = figure.querySelector('img');
      const box = figure.getBoundingClientRect();
      if (!image || !box.width) {
        return;
      }
      image.style.transformOrigin = `${((event.clientX - box.left) / box.width) * 100}% ${((event.clientY - box.top) / box.height) * 100}%`;
      figure.setAttribute('data-zoomed', '');
    });
    figure.addEventListener('pointerleave', () => figure.removeAttribute('data-zoomed'));
  }
}

/** The gallery's pictures in order: the kit's main figures, each with its image */
export function galleryImages(root) {
  return [...root.querySelectorAll('[data-part="main"]')].map((figure) => {
    const image = figure.querySelector('img');
    return { src: image?.getAttribute('src') || '', srcset: image?.getAttribute('srcset') || '', alt: image?.getAttribute('alt') || '', current: !figure.hidden };
  }).filter((image) => image.src);
}
