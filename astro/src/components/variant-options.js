// The options picker (advanced variations): from the chosen values to a variant, and which values
// can still be chosen. Used by VariantPicker's script; no state of its own beyond the DOM.

/** The variants the picker was built with: [{ id, options, in_stock, image }]. */
export function readVariants(picker) {
  const data = picker.querySelector('script[data-part="variants"]');
  try {
    return data ? JSON.parse(data.textContent) : [];
  } catch (error) {
    return [];
  }
}

const groupsOf = (picker) => [...picker.querySelectorAll('[data-part="option-group"]')];

/** The value chosen in each option group: { option slug: value slug }. */
export function currentChoices(picker) {
  const choices = {};
  for (const group of groupsOf(picker)) {
    const select = group.querySelector('select');
    const chosen = select
      ? [...select.options].find((option) => option.selected)
      : [...group.querySelectorAll('input[type="radio"]')].find((input) => input.checked);
    const value = chosen ? chosen.value : '';
    if (value) choices[group.getAttribute('data-option')] = value;
  }
  return choices;
}

const matches = (variant, choices) => Object.keys(choices).every((slug) => variant.options && variant.options[slug] === choices[slug]);

/**
 * The variant for the choices; when that combination does not exist or is sold out, the in-stock
 * variant that keeps the value just chosen and as many of the other choices as it can.
 */
export function resolveVariant(variants, choices, changed) {
  const exact = variants.find((variant) => matches(variant, choices));
  if (exact && exact.in_stock) return exact;
  const keep = changed ? variants.filter((variant) => variant.options && variant.options[changed.slug] === changed.value) : variants;
  const score = (variant) => (variant.in_stock ? 100 : 0) + Object.keys(choices).filter((slug) => variant.options[slug] === choices[slug]).length;
  return keep.slice().sort((a, b) => score(b) - score(a))[0] || exact || null;
}

/** Shows the choices in the inputs, and disables each value no in-stock variant has with the other choices. */
export function showChoices(picker, variants, choices) {
  for (const group of groupsOf(picker)) {
    const slug = group.getAttribute('data-option');
    const others = { ...choices };
    delete others[slug];
    const free = (value) => variants.some((variant) => variant.in_stock && variant.options && variant.options[slug] === value && matches(variant, others));
    const select = group.querySelector('select');
    if (select) {
      for (const option of select.options) {
        option.selected = option.value === choices[slug];
        option.disabled = !free(option.value);
      }
      continue;
    }
    for (const input of group.querySelectorAll('input[type="radio"]')) {
      input.checked = input.value === choices[slug];
      input.disabled = !free(input.value);
      const note = input.closest('[data-part="option"]')?.querySelector('[data-part="option-note"]');
      if (note) note.hidden = !input.disabled;
    }
  }
}

/** The variant a value would select, without changing anything (for loading its picture early). */
export function previewOption(picker, input) {
  const variants = readVariants(picker);
  const group = input.closest('[data-part="option-group"]');
  if (!variants.length || !group) return null;
  const changed = { slug: group.getAttribute('data-option'), value: input.value };
  return resolveVariant(variants, { ...currentChoices(picker), [changed.slug]: changed.value }, changed);
}

/** After a change in one group: the variant, with every group showing its values. */
export function chooseOption(picker, input) {
  const variants = readVariants(picker);
  const group = input.closest('[data-part="option-group"]');
  if (!variants.length || !group) return null;
  const changed = { slug: group.getAttribute('data-option'), value: input.value };
  // The value just chosen wins over whatever else its group reports
  const variant = resolveVariant(variants, { ...currentChoices(picker), [changed.slug]: changed.value }, changed);
  if (!variant) return null;
  showChoices(picker, variants, variant.options);
  return variant;
}
