import { getClient } from '@fluent-cart/astro/client';
import { signOut } from '@fluent-cart/astro/stores/customer';

/**
 * The account menu's live parts: Licenses when the store sells licenses, and
 * Sign out when a customer is signed in. Signing out ends the session at the
 * store (even when the store cannot be reached, this browser forgets it) and
 * goes to the sign-in page.
 */
export function initAccountShell(root, { client = getClient(), leave = (url) => location.assign(url) } = {}) {
  // On a phone the menu is one sideways row: bring the current item into view
  const nav = root.querySelector('.tf-account-nav');
  const current = nav && nav.querySelector('[aria-current="page"]');
  if (nav && current && nav.scrollWidth > nav.clientWidth) {
    nav.scrollLeft = Math.max(0, current.offsetLeft - nav.offsetLeft - 16);
  }
  const button = root.querySelector('[data-tf-sign-out]');
  // The account card: initials, name and email of the signed-in customer (from this browser's sign-in, no request)
  const me = root.querySelector('[data-tf-me]');
  const customer = client.auth.isSignedIn() && client.auth.customer ? client.auth.customer() : null;
  if (me && customer) {
    const name = [customer.first_name, customer.last_name].filter(Boolean).join(' ');
    me.querySelector('[data-tf-initials]').textContent = ((customer.first_name || customer.email || '?').charAt(0) + (customer.last_name || '').charAt(0)).toUpperCase();
    me.querySelector('[data-tf-name]').textContent = name || customer.email;
    me.querySelector('[data-tf-email]').textContent = name ? customer.email : '';
    me.removeAttribute('data-empty');
  }
  if (button && client.auth.isSignedIn()) {
    button.hidden = false;
    button.addEventListener('click', async () => {
      button.disabled = true;
      await signOut().catch(() => null);
      leave('/account/sign-in');
    });
  }
  return client.store
    .info()
    .then((info) => {
      if (info.features && info.features.licenses) {
        root.querySelectorAll('[data-feature="licenses"]').forEach((link) => (link.hidden = false));
      }
    })
    .catch(() => {});
}
