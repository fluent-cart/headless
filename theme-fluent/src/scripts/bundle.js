import { $cartOpen, addToCart } from '@fluent-cart/astro/stores/cart';

/**
 * Frequently bought together: the product and the build's picks, each with a
 * checkbox. The total and the button follow the ticks; the button adds the
 * ticked items one by one, then opens the cart. The product's own line follows
 * the variant picked in the buy box.
 */
const money = (amount, currency) => new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount);

export function startBundle(root, doc = document) {
  if (!root || root.tfStarted) {
    return null;
  }
  root.tfStarted = true;
  const currency = root.getAttribute('data-currency') || 'USD';
  const total = root.querySelector('[data-part="total"]');
  const button = root.querySelector('[data-part="add"]');
  const status = root.querySelector('[data-part="status"]');
  const items = () => [...root.querySelectorAll('input[data-variant-id]')];
  const update = () => {
    const ticked = items().filter((input) => input.checked);
    const sum = Math.round(ticked.reduce((n, input) => n + Number(input.getAttribute('data-price')) * 100, 0)) / 100;
    if (total) total.textContent = money(sum, currency);
    if (button) {
      button.disabled = ticked.length === 0;
      button.textContent = ticked.length === 1 ? 'Add 1 item to cart' : `Add ${ticked.length} items to cart`;
    }
  };
  root.addEventListener('change', update);
  doc.addEventListener('fct:variant-change', (event) => {
    const own = root.querySelector('input[data-own]');
    const detail = event.detail || {};
    if (!own || String(detail.productId) !== root.getAttribute('data-product-id')) return;
    // { variantId: amount } from the build
    let prices = {};
    try {
      prices = JSON.parse(own.getAttribute('data-prices') || '{}');
    } catch (error) {
      prices = {};
    }
    own.setAttribute('data-variant-id', String(detail.variantId));
    if (prices[detail.variantId]) own.setAttribute('data-price', prices[detail.variantId]);
    update();
  });
  button?.addEventListener('click', async () => {
    const ticked = items().filter((input) => input.checked);
    button.disabled = true;
    status.textContent = '';
    try {
      for (const input of ticked) {
        await addToCart(Number(input.getAttribute('data-variant-id')), 1);
      }
      $cartOpen.set(true);
    } catch (error) {
      status.textContent = (error && error.message) || 'Something could not be added.';
    } finally {
      update();
    }
  });
  update();
  return { update };
}
