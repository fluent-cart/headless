// The lightbox's buy bar: the product, the variant chosen on the page, its price, Add to cart and
// Buy now, without leaving the pictures. It reads the page's buy box each time the lightbox opens;
// Add to cart is a <fct-add-to-cart> (the page's quantity rules and errors), Buy now adds and goes
// to the checkout. Off with theme.product.lightboxBuy: false (no data-tf-lightbox-buy on the page).
import { $cartOpen, addToCart } from '@fluent-cart/astro/stores/cart';

/** What the page's buy box says now: title, variant, price node, the add-to-cart state. */
export function buyState(doc) {
  const info = doc.querySelector('.fct-product-info');
  if (!info) return null;
  const add = info.querySelector('fct-add-to-cart');
  const button = add && add.querySelector('button');
  const picker = info.querySelector('.fct-variant-picker');
  // The variant's name: the chosen value of each option, or the chosen variant's title
  const chosen = picker
    ? [...picker.querySelectorAll('input[type="radio"], select')].filter((input) => input.tagName === 'SELECT' || input.checked).map((input) => (input.tagName === 'SELECT'
      ? input.selectedOptions?.[0]?.textContent
      : input.closest('[data-part="option"]')?.querySelector('[data-part="option-title"]')?.textContent) || '').map((text) => text.trim()).filter(Boolean)
    : [];
  const price = info.querySelector('[data-part="price"]:not([hidden])');
  return {
    title: (info.querySelector('[data-part="title"]')?.textContent || '').trim(),
    variant: chosen.join(' / '),
    price,
    variationId: add ? add.getAttribute('variation-id') : null,
    quantity: add ? add.getAttribute('quantity') || '1' : '1',
    buyable: Boolean(add && add.getAttribute('variation-id') && button && !button.disabled),
    reason: !add ? 'Sold out' : !add.getAttribute('variation-id') ? 'Choose options' : 'Sold out',
    picker,
  };
}

const node = (doc, tag, attributes = {}, ...children) => {
  const element = doc.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.append(...children);
  return element;
};

/** Fills the bar from the page; returns a function that removes its listeners. */
export function renderBuyBar(bar, doc, { close, checkoutUrl = '/checkout', navigate = (url) => doc.defaultView.location.assign(url) }) {
  const state = buyState(doc);
  if (!state) {
    bar.hidden = true;
    return () => {};
  }
  bar.hidden = false;
  const name = node(doc, 'div', { 'data-part': 'buy-name' }, node(doc, 'strong', {}, state.title));
  if (state.variant) name.append(node(doc, 'span', {}, state.variant));
  const price = state.price ? state.price.cloneNode(true) : node(doc, 'span');
  price.removeAttribute('hidden');
  price.removeAttribute('id');
  const actions = node(doc, 'div', { 'data-part': 'buy-actions' });
  const status = node(doc, 'p', { role: 'status', 'data-part': 'buy-status' });
  let stop = () => {};

  if (state.buyable) {
    const add = node(doc, 'fct-add-to-cart', { 'variation-id': state.variationId, quantity: state.quantity });
    add.append(node(doc, 'button', { type: 'button', class: 'fct-button', 'data-variant': 'secondary', 'data-part': 'button' }, 'Add to cart'));
    const buy = node(doc, 'button', { type: 'button', class: 'fct-button', 'data-part': 'buy-now' }, 'Buy now');
    buy.addEventListener('click', async () => {
      buy.disabled = true;
      status.textContent = '';
      try {
        await addToCart(Number(state.variationId), Number(state.quantity));
        navigate(checkoutUrl);
      } catch (error) {
        status.textContent = (error && error.message) || 'Could not add this to the cart.';
        buy.disabled = false;
      }
    });
    actions.append(add, buy);
    // The page's Add to cart opens the cart drawer: close the lightbox so the drawer shows
    stop = $cartOpen.subscribe((open) => {
      if (open) close();
    });
  } else {
    const choose = node(doc, 'button', { type: 'button', class: 'fct-button', 'data-part': 'buy-choose' }, state.reason);
    choose.addEventListener('click', () => {
      close();
      const first = state.picker && [...state.picker.querySelectorAll('input, select')].find((input) => !input.disabled);
      if (first) first.focus();
    });
    actions.append(choose);
  }
  bar.replaceChildren(name, price, actions, status);
  return stop;
}
