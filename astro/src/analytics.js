/**
 * GA4 ecommerce events for the storefront: pushed to window.dataLayer and sent
 * as a DOM CustomEvent 'fct:analytics' on document, with the same payload. The
 * kit loads no tag script and makes no network call: a tag manager on the page
 * (GTM, gtag) picks the events up.
 *
 * Off: <html data-fct-analytics="off">, or window.FCT_ANALYTICS = false.
 *
 * Payloads hold no personal data: no email, name, address or customer id.
 * Money comes from the API's money objects (major units as a string), read
 * with Number(); nothing is formatted and read back.
 */

/** Whether events go out on this page */
export function analyticsOn() {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return false;
  }
  if (document.documentElement && document.documentElement.getAttribute('data-fct-analytics') === 'off') {
    return false;
  }
  return globalThis.FCT_ANALYTICS !== false;
}

function send(entry) {
  if (!analyticsOn()) {
    return;
  }
  const layer = (window.dataLayer = window.dataLayer || []);
  if (entry.ecommerce) {
    // GTM keeps ecommerce from the last push: clear it first
    layer.push({ ecommerce: null });
  }
  layer.push(entry);
  document.dispatchEvent(new CustomEvent('fct:analytics', { detail: entry }));
}

/** An ecommerce event: { event, ecommerce: payload } */
export function track(event, ecommerce) {
  send({ event, ecommerce });
}

/** A plain event, e.g. login: { event, ...params } */
export function trackEvent(event, params = {}) {
  send({ event, ...params });
}

/** The one item_id rule: the variant's SKU, else its id as a string */
export function itemId(variant) {
  if (variant && variant.sku) {
    return String(variant.sku);
  }
  return variant && variant.id != null ? String(variant.id) : '';
}

/** A money object's amount as a number */
export const amount = (money) => (money ? Number(money.amount) : 0);

/** Sum in the currency's smallest steps, so 0.1 + 0.2 stays 0.3 */
export const sum = (values) => Math.round(values.reduce((total, value) => total + value * 100, 0)) / 100;

/** Drop empty fields: GA4 reads a missing field and an empty one differently */
function compact(item) {
  return Object.fromEntries(Object.entries(item).filter(([, value]) => value !== undefined && value !== null && value !== ''));
}

/** A GA4 item from a catalog product and one of its variants (build time and browser) */
export function productItem(product, variant, extra = {}) {
  const category = (product.collections || []).find((collection) => collection.type !== 'brand') || null;
  const brand = (product.collections || []).find((collection) => collection.type === 'brand') || null;
  return compact({
    item_id: itemId(variant),
    item_name: product.title,
    item_variant: variant && (product.variants || []).length > 1 ? variant.title : undefined,
    item_brand: brand ? brand.name : undefined,
    item_category: category ? category.name : undefined,
    price: variant ? amount(variant.price) : undefined,
    quantity: 1,
    ...extra,
  });
}

/** The variant a product shows first */
export function defaultVariant(product) {
  return (product.variants || []).find((variant) => variant.id === product.default_variant_id) || (product.variants || [])[0] || null;
}

/** A GA4 item from a cart line */
export function cartLineItem(line, quantity = line.quantity, extra = {}) {
  return compact({
    item_id: itemId({ sku: line.sku, id: line.variation_id }),
    item_name: line.title,
    item_variant: line.variant_title,
    price: amount(line.unit_price),
    quantity,
    ...extra,
  });
}

/** A GA4 item from a receipt line: its price is what the shopper paid for one */
export function receiptLineItem(line) {
  return compact({
    item_id: itemId({ sku: line.sku, id: line.variation_id }),
    item_name: line.title,
    item_variant: line.variation_title,
    price: amount(line.unit_price),
    quantity: line.quantity,
  });
}

/** currency, value and items of a whole cart: value is what the lines cost after discounts */
export function cartPayload(cart, extra = {}) {
  return {
    currency: cart.totals.total.currency_code,
    value: sum(cart.lines.map((line) => amount(line.total))),
    ...extra,
    items: cart.lines.map((line) => cartLineItem(line)),
  };
}
