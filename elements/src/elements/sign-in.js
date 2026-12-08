import { loadCustomer, requestCode, signInResult, signOut } from '../stores/customer.js';
import { trackEvent } from '../analytics.js';
// The header's customer menu lives in its own module; this file keeps defining it for pages that import only sign-in
import './customer-menu.js';

/**
 * Customer sign-in by emailed code, as framework-free web components:
 *
 *   <fct-sign-in redirect="/account"></fct-sign-in>
 *
 * It also defines <fct-customer-menu> (customer-menu.js). A layout that shows only the menu
 * imports '@fluent-cart/astro/elements/customer-menu', which skips this form and its analytics.
 */

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) {
    if (name.startsWith('on')) {
      node.addEventListener(name.slice(2), value);
    } else if (value !== false && value !== null && value !== undefined) {
      node.setAttribute(name, value === true ? '' : String(value));
    }
  }
  node.append(...children.filter((child) => child !== null && child !== undefined));
  return node;
}

const errorText = (error) => {
  const fields = Object.values((error && error.fields) || {});
  return fields.length ? fields.join(' ') : (error && error.message) || 'Something went wrong.';
};

class FctSignIn extends HTMLElement {
  connectedCallback() {
    if (this.status) {
      return;
    }
    // <SignIn> draws the email step on the server: keep what the shopper typed before this ran
    const typed = this.querySelector('input[name="email"]');
    this.email = typed ? typed.value : '';
    this.status = el('p', { role: 'status', 'aria-live': 'polite', 'data-part': 'status' });
    // Already signed in on this device: say so, rather than ask for an email again
    const customer = loadCustomer();
    if (customer) {
      this.showSignedIn(customer);
      return;
    }
    this.showEmailStep();
  }

  showSignedIn(customer) {
    const signOutButton = el('button', { type: 'button', class: 'fct-button', 'data-variant': 'secondary', 'data-part': 'sign-out' }, 'Sign out');
    signOutButton.addEventListener('click', async () => {
      signOutButton.disabled = true;
      await signOut().catch(() => null);
      this.status.textContent = 'You are signed out.';
      this.showEmailStep();
    });
    const message = el('p', { 'data-part': 'signed-in' }, `You are signed in as ${customer.email}.`);
    this.replaceChildren(
      message,
      el('p', { 'data-part': 'actions' }, el('a', { class: 'fct-button', href: this.getAttribute('account-url') || '/account', 'data-part': 'account' }, 'Go to your account'), ' ', signOutButton),
    );
  }

  /** Run a step; keep the form usable and show the error when it fails. */
  async run(form, call) {
    const button = form.querySelector('button[type="submit"]');
    this.status.classList.remove('fct-error');
    button.disabled = true;
    this.setAttribute('aria-busy', 'true');
    try {
      await call();
    } catch (error) {
      this.status.textContent = errorText(error);
      this.status.classList.add('fct-error');
    } finally {
      button.disabled = false;
      this.removeAttribute('aria-busy');
    }
  }

  showEmailStep() {
    const input = el('input', { id: 'fct-sign-in-email', class: 'fct-input', type: 'email', name: 'email', autocomplete: 'email', required: true, 'data-part': 'email' });
    // The property, not the attribute: the markup stays the same as the server's, and the typed text is kept
    input.value = this.email;
    const form = el(
      'form',
      {
        class: 'fct-sign-in',
        onsubmit: (event) => {
          event.preventDefault();
          this.run(form, () => this.sendCode(input.value.trim()));
        },
      },
      el('label', { for: 'fct-sign-in-email' }, 'Email'),
      input,
      el('button', { type: 'submit', class: 'fct-button', 'data-part': 'submit' }, 'Send code'),
    );
    this.replaceChildren(form, this.status);
  }

  async sendCode(email) {
    this.status.textContent = '';
    const { message } = await requestCode(email);
    this.email = email;
    this.showCodeStep(message);
  }

  showCodeStep(message) {
    const input = el('input', {
      id: 'fct-sign-in-code',
      name: 'code',
      inputmode: 'numeric',
      autocomplete: 'one-time-code',
      pattern: '[0-9]{6}',
      maxlength: 6,
      required: true,
      // One input drawn as six boxes: paste and one-time-code autofill fill it at once
      'data-part': 'code',
      spellcheck: 'false',
    });
    const form = el(
      'form',
      {
        class: 'fct-sign-in',
        onsubmit: (event) => {
          event.preventDefault();
          this.run(form, () => this.verify(input.value.trim()));
        },
      },
      el('label', { for: 'fct-sign-in-code' }, 'Code from the email'),
      input,
      el('button', { type: 'submit', class: 'fct-button', 'data-part': 'submit' }, 'Sign in'),
      el('button', { type: 'button', class: 'fct-button', 'data-variant': 'secondary', 'data-part': 'back', onclick: () => ((this.status.textContent = ''), this.showEmailStep()) }, 'Use another email'),
    );
    this.status.textContent = message;
    this.status.classList.remove('fct-error');
    this.replaceChildren(form, this.status);
    input.focus();
  }

  async verify(code) {
    const { customer, created } = await signInResult(this.email, code);
    // Only the method: no email, name or customer id. A first sign-in made the account
    if (created) {
      trackEvent('sign_up', { method: 'email_code' });
    }
    trackEvent('login', { method: 'email_code' });
    this.dispatchEvent(new CustomEvent('fct-signed-in', { bubbles: true, detail: { customer } }));
    const redirect = this.getAttribute('redirect');
    if (redirect) {
      location.assign(redirect);
      return;
    }
    this.status.textContent = 'You are signed in.';
    this.replaceChildren(this.status);
  }
}

if (typeof customElements !== 'undefined') {
  if (!customElements.get('fct-sign-in')) {
    customElements.define('fct-sign-in', FctSignIn);
  }
}
