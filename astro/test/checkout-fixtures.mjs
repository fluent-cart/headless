const usd = (amount) => ({ amount, currency_code: 'USD' });

export const checkoutCart = () => ({
  lines: [
    { key: 'a1', title: 'Kettle', variant_title: 'Steel', quantity: 1, total: usd('40.00'), image: null, subscription: null, in_stock: true },
    {
      key: 'b2', title: 'Beans', variant_title: 'Monthly', quantity: 2, total: usd('20.00'), image: null, in_stock: true,
      subscription: { interval: 'monthly', times: 0, trial_days: 0, signup_fee: null, signup_fee_label: '', recurring_amount: usd('10.00'), first_payment: usd('20.00') },
    },
  ],
  item_count: 3,
  coupons: [],
  requires_shipping: true,
  reverse_charge: false,
  totals: { subtotal: usd('60.00'), discount: usd('0.00'), shipping: usd('5.00'), tax: usd('0.00'), fees: usd('0.00'), total: usd('65.00') },
});

const field = (key, extra = {}) => ({ key, type: 'text', label: key, required: false, section: 'billing_address', value: null, condition: null, submit_to: 'customer', config: {}, autocomplete: null, ...extra });

export const manifestFields = () => [
  field('billing_email', { type: 'email', label: 'Email', required: true, section: 'contact', autocomplete: 'email' }),
  field('billing_full_name', { label: 'Full name', required: true, autocomplete: 'name' }),
  field('billing_country', { type: 'select', label: 'Country', required: true, value: 'US', options: [{ value: 'US', label: 'United States' }, { value: 'DE', label: 'Germany' }] }),
  field('company_name', { label: 'Company', section: 'business' }),
  field('shipping_address_1', { label: 'Street', section: 'shipping_address' }),
  field('order_note', { type: 'textarea', label: 'Note', section: 'order', submit_to: 'checkout' }),
  field('agree_terms', { type: 'checkbox', label: 'I agree to the terms', required: true, section: 'terms', submit_to: 'checkout' }),
  field('offer_9', { type: 'offer', label: 'Gift wrap', section: 'offers', submit_to: 'cart', config: { offer_id: 9, price: usd('3.00'), original_price: usd('5.00'), description: 'Wrapped by hand.' } }),
  field('custom_x', { label: 'Custom', section: 'custom_section' }),
];

export const gateways = () => [{ slug: 'offline_payment', title: 'Cash on delivery', storefront_support: 'onsite', client: {} }];

export const checkoutRoutes = () => ({
  'GET cart': { cart: checkoutCart() },
  'GET checkout/manifest': { fields: manifestFields(), requires_shipping: true, gateways: gateways() },
  'GET cart/shipping-rates': { rates: [{ id: '3', title: 'Standard', cost: usd('5.00'), selected: true }], message: null },
  'GET store': {
    store: { name: 'Shop', url: 'https://shop.example/', currency: 'USD', currencies: ['USD'], countries: [], number_format: {} },
    checkout_mode: 'onsite',
    gateways: gateways(),
    features: { licenses: false },
  },
});
