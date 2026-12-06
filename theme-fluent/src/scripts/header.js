/**
 * The header: hides on scroll down and shows on scroll up (a transform: the page
 * never moves), the Shop menu (the disclosure pattern: a button with
 * aria-expanded, Escape closes and returns focus), and the phone menu drawer (a
 * modal <dialog>: the browser traps focus and Escape closes it).
 */
export function startHeader(header, win = window) {
  if (!header || header.tfStarted) {
    return;
  }
  header.tfStarted = true;

  // Scroll: hide past the header's own height when going down; show when going up
  let last = win.scrollY || 0;
  let queued = false;
  const busy = () => header.querySelector('[aria-expanded="true"]') || header.querySelector('fct-search [data-part="panel"]:not([hidden])');
  const onScroll = () => {
    const y = win.scrollY || 0;
    const down = y > last;
    const past = y > (header.offsetHeight || 64) * 2;
    header.toggleAttribute('data-hidden', down && past && !busy());
    last = y;
  };
  win.addEventListener('scroll', () => {
    if (!queued) {
      queued = true;
      (win.requestAnimationFrame || setTimeout)(() => {
        queued = false;
        onScroll();
      });
    }
  }, { passive: true });
  header.tfScroll = onScroll;

  // The Shop menu
  for (const button of header.querySelectorAll('[data-part="mega-toggle"]')) {
    const panel = header.querySelector('#' + button.getAttribute('aria-controls'));
    if (!panel) {
      continue;
    }
    const set = (open) => {
      button.setAttribute('aria-expanded', open ? 'true' : 'false');
      panel.hidden = !open;
      header.toggleAttribute('data-menu-open', open);
    };
    button.addEventListener('click', () => set(button.getAttribute('aria-expanded') !== 'true'));
    panel.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        set(false);
        button.focus();
      }
    });
    button.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && button.getAttribute('aria-expanded') === 'true') {
        set(false);
      }
    });
    // Leaving the menu (focus or a click elsewhere) closes it
    header.addEventListener('focusout', (event) => {
      const next = event.relatedTarget;
      if (next && !panel.contains(next) && next !== button) {
        set(false);
      }
    });
    win.document.addEventListener('click', (event) => {
      if (event.target instanceof win.Element && !panel.contains(event.target) && !button.contains(event.target)) {
        set(false);
      }
    });
  }

  // The phone menu drawer
  const opener = header.querySelector('[data-part="menu-button"]');
  const drawer = opener && header.ownerDocument.getElementById(opener.getAttribute('aria-controls'));
  if (opener && drawer) {
    opener.addEventListener('click', () => {
      if (typeof drawer.showModal === 'function') {
        drawer.showModal();
      } else {
        drawer.setAttribute('open', '');
      }
      opener.setAttribute('aria-expanded', 'true');
    });
    drawer.querySelector('[data-part="drawer-close"]')?.addEventListener('click', () => drawer.close());
    // A click on the backdrop lands on the dialog itself
    drawer.addEventListener('click', (event) => {
      if (event.target === drawer) {
        drawer.close();
      }
    });
    drawer.addEventListener('close', () => {
      opener.setAttribute('aria-expanded', 'false');
      opener.focus();
    });
  }
}
