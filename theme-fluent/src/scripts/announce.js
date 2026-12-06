import { reducedMotion } from './motion.js';

/** localStorage key: the messages the visitor dismissed (a new set shows again) */
export const DISMISSED = 'tf_announce_dismissed';

/**
 * The announcement bar: one message at a time, rotating every `data-interval` ms,
 * paused while the pointer or focus is in it. With reduced motion every message
 * shows at once, in one line. The close button hides it for this set of messages.
 * The head script of Theme.astro hides a dismissed bar before the first paint.
 */
export function startAnnouncement(bar) {
  if (!bar || bar.tfStarted) {
    return;
  }
  bar.tfStarted = true;
  const messages = [...bar.querySelectorAll('[data-part="message"]')];
  const interval = Number(bar.getAttribute('data-interval') || 0);

  bar.querySelector('[data-part="close"]')?.addEventListener('click', () => {
    try {
      localStorage.setItem(DISMISSED, bar.getAttribute('data-key') || '1');
    } catch (error) {
      // Storage off: hidden for this page only
    }
    // Hidden after a click: the shift follows the visitor's input
    bar.hidden = true;
  });

  if (messages.length < 2) {
    return;
  }
  if (reducedMotion() || !interval) {
    bar.setAttribute('data-static', '');
    messages.forEach((message) => (message.hidden = false));
    return;
  }
  let current = 0;
  let paused = false;
  const pause = () => (paused = true);
  const resume = () => (paused = false);
  bar.addEventListener('mouseenter', pause);
  bar.addEventListener('mouseleave', resume);
  bar.addEventListener('focusin', pause);
  bar.addEventListener('focusout', resume);
  bar.tfTimer = setInterval(() => {
    if (paused) {
      return;
    }
    messages[current].hidden = true;
    current = (current + 1) % messages.length;
    messages[current].hidden = false;
  }, interval);
}
