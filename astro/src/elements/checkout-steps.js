/**
 * CheckoutForm layout="steps": Contact → Delivery → Payment, one section at a
 * time. Continue checks the fields of the step with the checkout's own rules
 * (their messages show at the fields) and moves on only when they pass; Back
 * never checks. Loaded only on a steps checkout, so the one-page checkout
 * carries none of this.
 */
const STEPS = 3;

export function initSteps(checkout) {
  if (checkout.fctSteps) {
    return checkout.fctSteps;
  }
  const sections = [...checkout.querySelectorAll('section[data-step]')];
  const labels = [...checkout.querySelectorAll('[data-step-label]')];
  const back = checkout.querySelector('[data-step-back]');
  const next = checkout.querySelector('[data-step-next]');
  const status = checkout.querySelector('[data-part="step-status"]');
  let current = 1;

  const show = (step, focus = true) => {
    current = Math.min(STEPS, Math.max(1, step));
    for (const section of sections) {
      section.hidden = Number(section.getAttribute('data-step')) !== current;
    }
    labels.forEach((label) => {
      const number = Number(label.getAttribute('data-step-label'));
      label.toggleAttribute('data-done', number < current);
      if (number === current) {
        label.setAttribute('aria-current', 'step');
      } else {
        label.removeAttribute('aria-current');
      }
    });
    if (back) back.hidden = current === 1;
    if (next) next.hidden = current === STEPS;
    if (status) status.textContent = '';
    checkout.setAttribute('data-step-current', String(current));
    if (focus) {
      const section = sections.find((item) => !item.hidden);
      const target = section && section.querySelector('h2, h3, legend, input, select, textarea');
      if (target) {
        if (!target.matches('input, select, textarea')) target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: false });
      }
    }
  };

  /** The step's fields, checked with the checkout's own rules; true when they all pass */
  const stepValid = () => {
    const section = sections.find((item) => Number(item.getAttribute('data-step')) === current);
    if (!section || typeof checkout.validate !== 'function' || !checkout.controls) {
      return true;
    }
    let valid = true;
    for (const [key, control] of Object.entries(checkout.controls)) {
      if (control && control.wrapper && section.contains(control.wrapper) && !control.wrapper.closest('[hidden]')) {
        valid = checkout.validate(key) && valid;
      }
    }
    if (!valid) {
      const first = [...section.querySelectorAll('[aria-invalid="true"]')].find((input) => !input.closest('[hidden]'));
      if (first) first.focus();
      if (status) status.textContent = 'Check the highlighted fields to continue.';
    }
    return valid;
  };

  // A press on Continue or Back must not blur the field first: the blur shows that field's
  // error, which pushes the button down before the click ends, and the click would miss.
  // The step's check shows the same errors a moment later. Keyboard use is unchanged.
  for (const button of [next, back]) {
    button && button.addEventListener('mousedown', (event) => event.preventDefault());
  }
  next && next.addEventListener('click', () => {
    if (stepValid()) show(current + 1);
  });
  back && back.addEventListener('click', () => show(current - 1));
  // A step label is a way back, never forward past an unchecked step
  labels.forEach((label) => {
    label.addEventListener('click', () => {
      const number = Number(label.getAttribute('data-step-label'));
      if (number < current) show(number);
    });
  });

  show(1, false);
  checkout.fctSteps = { show, current: () => current };
  return checkout.fctSteps;
}

if (typeof document !== 'undefined') {
  document.querySelectorAll('fct-checkout[layout="steps"]').forEach((checkout) => initSteps(checkout));
}
