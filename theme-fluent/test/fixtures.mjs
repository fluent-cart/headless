const usd = (amount) => ({ amount, currency_code: 'USD' });
const image = (id) => ({ id, url: `https://shop.example.com/img-${id}.jpg`, alt: '', width: 800, height: 800, sizes: [{ url: `https://shop.example.com/img-${id}-300.jpg`, width: 300 }] });

export const product = (id, extra = {}) => ({
  id, slug: 'p' + id, title: 'Product ' + id, url: '', description: '', excerpt: '', type: 'simple', fulfillment_type: 'physical',
  in_stock: true, price_range: { min: usd('20.00'), max: usd('20.00') }, default_variant_id: id * 10,
  images: [image(id)], variants: [{ id: id * 10, title: 'One', sku: null, price: usd('20.00'), compare_at_price: null, in_stock: true, payment_type: 'onetime', subscription: null, image: null }],
  collections: [], rating: { average: 0, count: 0 }, seo: { title: '', description: '', canonical_url: '' },
  created_at: '2026-11-01T00:00:00Z', updated_at: '2026-11-01T00:00:00Z', ...extra,
});
export const collection = (slug, products, type = 'category') => ({ slug, name: slug[0].toUpperCase() + slug.slice(1), type, products });
export { usd, image };
