/**
 * Related products for a product page, from the build-time catalog (no API call):
 * products that share a collection with it first, the most shared collections
 * first; then the rest of the catalog. The product itself and sold-out products
 * are left out. Ties keep catalog order.
 *
 * @param {object} product
 * @param {object[]} catalog every product, e.g. from getCollection('products')
 * @param {{ limit?: number }} [options] how many (4 by default)
 */
export function relatedProducts(product, catalog, { limit = 4 } = {}) {
  const own = new Set((product.collections || []).map((collection) => collection.slug));
  const candidates = catalog
    .map((item, position) => ({ item, position, shared: (item.collections || []).filter((collection) => own.has(collection.slug)).length }))
    .filter(({ item }) => item.id !== product.id && item.in_stock !== false);
  candidates.sort((a, b) => b.shared - a.shared || a.position - b.position);
  return candidates.slice(0, Math.max(0, limit)).map(({ item }) => item);
}
