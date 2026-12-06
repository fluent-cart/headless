/** Formats a Storefront API money object: { amount: "49.00", currency_code: "USD" }. */
export const formatMoney = (money, locale) =>
  new Intl.NumberFormat(locale, { style: 'currency', currency: money.currency_code }).format(Number(money.amount));

/** "4.5 out of 5" as stars, rounded to the nearest whole star. */
export const stars = (average) => {
  const full = Math.max(0, Math.min(5, Math.round(Number(average) || 0)));
  return '★'.repeat(full) + '☆'.repeat(5 - full);
};

/** The variant a product page starts on: the given one (default: the product's default) if in stock, else the first in stock. */
export const startVariant = (product, id = product.default_variant_id) => {
  const wanted = product.variants.find((variant) => variant.id === id);
  if (wanted && wanted.in_stock) {
    return wanted;
  }
  return product.variants.find((variant) => variant.in_stock) ?? wanted ?? product.variants[0];
};
