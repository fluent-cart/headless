import { $customer, loadCustomer, signOut } from '../stores/customer.js';

/**
 * <fct-customer-menu sign-in-url="/account/sign-in">: "Sign in" for a visitor; the
 * customer's name and Sign out once signed in. Its own module, so a header can show it
 * on every page without loading the sign-in form (sign-in.js imports this file too).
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
  node.append(...children);
  return node;
}

class FctCustomerMenu extends HTMLElement {
  connectedCallback() {
    if (this.unsubscribe) {
      return;
    }
    this.unsubscribe = $customer.subscribe(() => this.render());
    loadCustomer();
  }

  disconnectedCallback() {
    if (this.unsubscribe) {
      this.unsubscribe();
      this.unsubscribe = null;
    }
  }

  render() {
    const customer = $customer.get();
    if (!customer) {
      this.replaceChildren(el('a', { href: this.getAttribute('sign-in-url') || '/account/sign-in' }, 'Sign in'));
      return;
    }

    const signOutButton = el('button', { type: 'button', onclick: () => signOut().catch(() => null) }, 'Sign out');
    this.replaceChildren(el('span', {}, `Hi ${customer.first_name || customer.email} `), signOutButton);
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('fct-customer-menu')) {
  customElements.define('fct-customer-menu', FctCustomerMenu);
}
