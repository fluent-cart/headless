/**
 * The product's options (Size, Colour …) and its variants: which variant a set of choices names, and
 * which values can still be chosen. Plain JS, so the picker and the tests share it.
 */

/** The variant whose options match every choice, or null */
export function resolveVariant(product, choices) {
  return product.variants.find((variant) => product.options.every((option) => variant.options[option.slug] === choices[option.slug])) || null;
}

/** The choices of a variant (the default one first) */
export function choicesOf(product, variantId) {
  const variant = product.variants.find((item) => item.id === variantId) || product.variants[0];
  return variant ? { ...variant.options } : {};
}

/** Can value be chosen for option, given the other choices? (some variant has it, in stock or not) */
export function available(product, choices, optionSlug, valueSlug) {
  return product.variants.some((variant) =>
    variant.options[optionSlug] === valueSlug &&
    product.options.every((option) => option.slug === optionSlug || variant.options[option.slug] === choices[option.slug]),
  );
}

/** Choose a value: keep the other choices when a variant has them all, else the first variant with this value */
export function choose(product, choices, optionSlug, valueSlug) {
  const next = { ...choices, [optionSlug]: valueSlug };
  if (resolveVariant(product, next)) return next;
  const fallback = product.variants.find((variant) => variant.options[optionSlug] === valueSlug);
  return fallback ? { ...fallback.options } : next;
}
