import { reducedMotion } from './motion.js';

/**
 * The hero slideshow, in the WAI-ARIA carousel pattern: previous and next
 * buttons, one button per slide (with its name), and a pause button. It plays
 * on its own unless the visitor asked for less motion, and stops while the
 * pointer or focus is in it. Inactive slides are inert. All slides share one
 * grid cell, so changing slides moves nothing on the page.
 */
export function startSlideshow(root) {
  if (!root || root.tfStarted) {
    return;
  }
  root.tfStarted = true;
  const slides = [...root.querySelectorAll('[data-part="slide"]')];
  const dots = [...root.querySelectorAll('[data-part="dot"]')];
  const live = root.querySelector('[data-part="slides"]');
  const toggle = root.querySelector('[data-part="pause"]');
  const interval = Number(root.getAttribute('data-interval') || 6000);
  if (slides.length < 2) {
    return;
  }
  let current = 0;
  let playing = !reducedMotion();
  let held = false;
  let timer = null;

  const show = (index) => {
    current = (index + slides.length) % slides.length;
    slides.forEach((slide, at) => {
      const active = at === current;
      slide.toggleAttribute('data-active', active);
      slide.toggleAttribute('inert', !active);
      slide.setAttribute('aria-hidden', active ? 'false' : 'true');
    });
    dots.forEach((dot, at) => dot.setAttribute('aria-current', at === current ? 'true' : 'false'));
  };
  const schedule = () => {
    clearInterval(timer);
    timer = playing && !held ? setInterval(() => show(current + 1), interval) : null;
    // Announce slide changes only when they follow the visitor's action
    live?.setAttribute('aria-live', playing && !held ? 'off' : 'polite');
  };
  const setPlaying = (value) => {
    playing = value;
    if (toggle) {
      toggle.setAttribute('aria-label', playing ? 'Pause slideshow' : 'Play slideshow');
      toggle.setAttribute('data-state', playing ? 'playing' : 'paused');
    }
    schedule();
  };

  root.querySelector('[data-part="prev"]')?.addEventListener('click', () => {
    show(current - 1);
    schedule();
  });
  root.querySelector('[data-part="next"]')?.addEventListener('click', () => {
    show(current + 1);
    schedule();
  });
  dots.forEach((dot, at) => dot.addEventListener('click', () => {
    show(at);
    schedule();
  }));
  toggle?.addEventListener('click', () => setPlaying(!playing));
  const hold = (value) => () => {
    held = value;
    schedule();
  };
  root.addEventListener('mouseenter', hold(true));
  root.addEventListener('mouseleave', hold(false));
  root.addEventListener('focusin', hold(true));
  root.addEventListener('focusout', (event) => {
    if (!event.relatedTarget || !root.contains(event.relatedTarget)) {
      hold(false)();
    }
  });

  show(0);
  setPlaying(playing);
  root.tfShow = show;
}
