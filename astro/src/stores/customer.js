import { atom } from 'nanostores';
import { getClient } from '../client.js';
import { $cart } from './cart.js';

/**
 * The signed-in customer ({ email, first_name, last_name }), or null.
 * Read from the token store, so it makes no request.
 *
 * @type {import('nanostores').WritableAtom<import('@fluent-cart/storefront').SignedInCustomer | null>}
 */
export const $customer = atom(null);

/** Fill $customer from the token store. Call once in the browser. */
export function loadCustomer() {
  $customer.set(getClient().auth.customer());
  return $customer.get();
}

/** Mail a sign-in code. Resolves the same for every email. */
export function requestCode(email) {
  return getClient().auth.requestCode(email);
}

/** Sign in with the code. The visitor's cart comes back linked and repriced. */
export async function signIn(email, code) {
  return (await signInResult(email, code)).customer;
}

/** signIn(), with `created`: true when this sign-in created the customer's account */
export async function signInResult(email, code) {
  const { customer, cart, created } = await getClient().auth.verify(email, code);
  $customer.set(customer);
  if (cart) {
    $cart.set(cart);
  }
  return { customer, created: created === true };
}

/** Sign out here even when the store cannot be reached. The cart goes with the customer. */
export async function signOut() {
  try {
    await getClient().auth.logout();
  } finally {
    $customer.set(null);
    $cart.set(null);
  }
}
