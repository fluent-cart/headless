const plain = (value) => !!value && typeof value === 'object' && !Array.isArray(value);

/** A brand overlay over the theme's config: objects merge key by key; arrays and other values replace. */
export function merge(target, source) {
  if (!plain(target) || !plain(source)) return source === undefined ? target : source;
  const out = { ...target };
  for (const [key, value] of Object.entries(source)) out[key] = key in out ? merge(out[key], value) : value;
  return out;
}
