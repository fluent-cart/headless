import { atom } from 'nanostores';
import { getClient } from '../client.js';

/**
 * The cart, shared by every island and web component on the page.
 * null until loaded, and when the visitor has no cart yet.
 *
 * @type {import('nanostores').WritableAtom<import('@fluent-cart/storefront').Cart | null>}
 */
export const $cart = atom(null);

/** Whether the cart drawer is open. */
export const $cartOpen = atom(false);

/** True while a cart call runs. */
export const $cartBusy = atom(false);

let loading;

/** Load the cart once per page. */
export function loadCart() {
  if (!loading) {
    loading = getClient().store.cart.retrieve().then((cart) => {
      $cart.set(cart);
      return cart;
    });
  }

  return loading;
}

/**
 * Show $optimistic (a cart, or a function of the current cart) at once, then the server's cart. On an error the
 * previous cart comes back and the error is thrown to the caller.
 */
async function run(call, optimistic) {
  // A slower first read would overwrite this change with the cart from before it
  if (loading) {
    await loading.catch(() => null);
  }
  if (typeof optimistic === 'function') {
    optimistic = optimistic($cart.get());
  }
  const before = $cart.get();
  if (optimistic) {
    $cart.set(optimistic);
  }
  $cartBusy.set(true);
  try {
    const cart = await call();
    $cart.set(cart);
    return cart;
  } catch (error) {
    // The SDK forgot the token of a gone cart; its old lines cannot be changed
    $cart.set(error && error.code === 'cart_not_found' ? null : before);
    throw error;
  } finally {
    $cartBusy.set(false);
  }
}

/** A copy of the cart with one line's quantity changed (0 drops it). Totals wait for the server. */
function withQuantity(cart, key, quantity) {
  if (!cart) {
    return null;
  }
  const lines = cart.lines
    .map((line) => (line.key === key ? { ...line, quantity } : line))
    .filter((line) => line.quantity > 0);

  return { ...cart, lines, item_count: lines.reduce((sum, line) => sum + line.quantity, 0) };
}

export function addToCart(variationId, quantity = 1) {
  return run(
    () => getClient().store.cart.addItem({ variation_id: variationId, quantity }),
    (cart) => {
      const line = cart && cart.lines.find((item) => item.variation_id === variationId);
      return line ? withQuantity(cart, line.key, line.quantity + quantity) : null;
    },
  );
}

export function updateLine(key, quantity) {
  return run(() => getClient().store.cart.updateItem(key, quantity), (cart) => withQuantity(cart, key, quantity));
}

export function removeLine(key) {
  return run(() => getClient().store.cart.removeItem(key), (cart) => withQuantity(cart, key, 0));
}

export function applyCoupon(code) {
  return run(() => getClient().store.cart.applyCoupon(code));
}

export function removeCoupon(code) {
  return run(() => getClient().store.cart.removeCoupon(code));
}
