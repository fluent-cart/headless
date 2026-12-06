const usd = (amount) => ({ amount, currency_code: 'USD' });
const image = (id, alt = '') => ({ id, url: `https://shop.example.com/img-${id}.jpg`, alt, width: 800, height: 1000, sizes: [{ url: `https://shop.example.com/img-${id}-300.jpg`, width: 300 }] });

export const variant = (id, extra = {}) => ({
  id, title: `Size ${id}`, sku: null, price: usd('20.00'), compare_at_price: null, in_stock: true,
  payment_type: 'onetime', subscription: null, image: null, ...extra,
});

export const product = (extra = {}) => ({
  id: 7, slug: 'kettle', title: 'Pour-over kettle', url: 'https://shop.example.com/kettle',
  description: '<p>Steel <strong>kettle</strong>.</p>', excerpt: 'Slow, even pours.', type: 'physical', fulfillment_type: 'physical',
  in_stock: true, price_range: { min: usd('20.00'), max: usd('20.00') }, default_variant_id: 1,
  images: [image(1, 'Kettle front'), image(2)], variants: [variant(1)],
  collections: [{ id: 3, slug: 'gear', name: 'Gear', type: 'category' }],
  rating: { average: 4.6, count: 12 }, seo: { title: 'Kettle', description: '', canonical_url: '' },
  created_at: '2026-11-01T10:00:00Z', updated_at: '2026-11-02T10:00:00Z', ...extra,
});

export { usd, image };
