import { getClient } from '@fluent-cart/astro/client';
import { $cartOpen } from '@fluent-cart/astro/stores/cart';

/**
 * The quick view: a modal dialog with the product's picture, price, variant
 * choices and Add to cart. Loaded on first use. The browser's modal dialog traps
 * focus and closes on Escape; focus returns to the button that opened it.
 */
const money = (value) => new Intl.NumberFormat(undefined, { style: 'currency', currency: value.currency_code }).format(Number(value.amount));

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

let dialog = null;
let opener = null;

function ensureDialog() {
  if (dialog) {
    return dialog;
  }
  dialog = el('dialog', { class: 'tf-quick-view', 'aria-labelledby': 'tf-quick-title' });
  dialog.addEventListener('close', () => opener && opener.focus());
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) {
      dialog.close();
    }
  });
  document.body.append(dialog);
  // Added to the cart: the cart drawer takes over
  $cartOpen.subscribe((open) => {
    if (open && dialog.open) {
      dialog.close();
    }
  });
  return dialog;
}

export function renderQuickView(box, product, variantId) {
  const variants = product.variants;
  let selected = variants.find((variant) => String(variant.id) === String(variantId) && variant.in_stock) || variants.find((variant) => variant.id === product.default_variant_id && variant.in_stock) || variants.find((variant) => variant.in_stock) || variants[0];
  const picture = el('div', { class: 'tf-quick-media tf-media' });
  const price = el('p', { class: 'tf-quick-price', 'aria-live': 'polite' });
  const add = el('fct-add-to-cart', { 'variation-id': selected.id, quantity: 1 }, el('button', { type: 'button', class: 'tf-button' }, 'Add to cart'));
  const show = () => {
    const image = selected.image || product.images[0];
    picture.replaceChildren(image ? el('img', { src: image.url, alt: image.alt || product.title }) : '');
    price.replaceChildren(
      selected.compare_at_price && Number(selected.compare_at_price.amount) > Number(selected.price.amount)
        ? el('span', {}, el('span', { class: 'tf-price-now' }, money(selected.price)), ' ', el('s', {}, money(selected.compare_at_price)))
        : money(selected.price),
    );
    add.setAttribute('variation-id', selected.id);
    const button = add.querySelector('button');
    if (button) {
      button.disabled = !selected.in_stock;
      button.textContent = selected.in_stock ? 'Add to cart' : 'Sold out';
    }
  };
  const options = el(
    'fieldset',
    { class: 'tf-quick-options' },
    el('legend', {}, 'Options'),
    ...variants.map((variant) =>
      el(
        'label',
        { class: 'tf-chip' },
        el('input', {
          type: 'radio',
          name: 'tf-quick-variant',
          value: variant.id,
          checked: variant === selected,
          disabled: !variant.in_stock,
          onchange: () => {
            selected = variant;
            show();
          },
        }),
        el('span', {}, variant.title + (variant.in_stock ? '' : ' (sold out)')),
      ),
    ),
  );
  box.replaceChildren(
    el('button', { type: 'button', class: 'tf-quick-close', 'aria-label': 'Close', onclick: () => box.close && box.close() }, '×'),
    picture,
    el(
      'div',
      { class: 'tf-quick-body' },
      el('h2', { id: 'tf-quick-title' }, product.title),
      price,
      variants.length > 1 ? options : null,
      add,
      el('a', { class: 'tf-quick-details', href: `/products/${product.slug}` }, 'View full details'),
    ),
  );
  show();
  return { selected: () => selected };
}

export async function openQuickView(slug, trigger, variantId) {
  opener = trigger;
  const box = ensureDialog();
  box.replaceChildren(el('p', { class: 'tf-quick-loading', role: 'status' }, 'Loading…'));
  if (!box.open) {
    box.showModal();
  }
  try {
    const product = await getClient().store.product.retrieve(slug);
    renderQuickView(box, product, variantId);
    box.querySelector('input:checked, .tf-button')?.focus();
    import('@fluent-cart/astro/analytics').then(({ defaultVariant, productItem, track }) => {
      const variant = defaultVariant(product);
      if (variant) {
        track('view_item', { currency: variant.price.currency_code, value: Number(variant.price.amount), items: [productItem(product, variant)] });
      }
    }).catch(() => null);
  } catch (error) {
    box.replaceChildren(
      el('p', { role: 'alert' }, 'This product could not load. '),
      el('a', { href: `/products/${slug}` }, 'Open the product page'),
    );
  }
}
