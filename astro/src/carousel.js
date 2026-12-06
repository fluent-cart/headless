/**
 * Previous / next buttons for a scroll-snap row (ProductGrid variant="carousel").
 * The row scrolls by itself (touch, trackpad, arrow keys once focused); the
 * buttons move it by one view and turn off at either end.
 */
export function initCarousels(root = document) {
  for (const row of root.querySelectorAll('[data-fct-carousel]')) {
    if (row.fctCarousel) {
      continue;
    }
    row.fctCarousel = true;
    const prev = root.querySelector(`[data-fct-carousel-prev][aria-controls="${row.id}"]`);
    const next = root.querySelector(`[data-fct-carousel-next][aria-controls="${row.id}"]`);
    const step = (direction) => {
      const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
      row.scrollBy({ left: direction * row.clientWidth * 0.9, behavior: reduce ? 'auto' : 'smooth' });
    };
    const update = () => {
      if (prev) prev.disabled = row.scrollLeft <= 2;
      if (next) next.disabled = row.scrollLeft + row.clientWidth >= row.scrollWidth - 2;
    };
    prev && prev.addEventListener('click', () => step(-1));
    next && next.addEventListener('click', () => step(1));
    row.addEventListener('scroll', update, { passive: true });
    update();
  }
}

if (typeof document !== 'undefined') {
  initCarousels();
}
