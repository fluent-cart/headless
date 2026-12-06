// Keeps the purchase specs off live payments. A purchase spec pays for real if the store's
// gateway is live, so each one asks the store first and skips on a live gateway, unless
// E2E_ALLOW_LIVE_ORDERS=1 says a person chose to make a real charge.

/**
 * 'test', 'live' or 'unknown', from a gateway's public config (GET storefront/store).
 * Stripe: the publishable key's prefix. Paddle and Authorize.Net: environment.
 * PayPal sends only a client id, so its mode is unknown here; the PayPal spec checks the
 * login popup's domain instead (sandbox buyers sign in on sandbox.paypal.com).
 */
export function gatewayMode(gateway) {
  const client = (gateway && gateway.client) || {};
  if (typeof client.publishable_key === 'string') {
    if (client.publishable_key.startsWith('pk_test_')) return 'test';
    if (client.publishable_key.startsWith('pk_live_')) return 'live';
  }
  if (client.environment === 'sandbox') return 'test';
  if (client.environment === 'production') return 'live';
  return 'unknown';
}

export const allowLive = () => process.env.E2E_ALLOW_LIVE_ORDERS === '1';

/** The store's gateways, read with the same URL and key the site uses. */
export async function storeGateways() {
  const url = (process.env.FCT_STORE_URL || '').replace(/\/+$/, '') + '/wp-json/fluent-cart/v2/storefront/store';
  const response = await fetch(url, { headers: { Accept: 'application/json', 'FCT-Store-Key': process.env.FCT_STORE_KEY || '' } });
  if (!response.ok) throw new Error(`GET storefront/store answered ${response.status}; cannot tell the payment mode.`);
  return (await response.json()).gateways || [];
}

/**
 * Why a purchase with this gateway must not run, or null when it may.
 * A gateway whose mode cannot be read counts as live, except PayPal (checked at its popup).
 */
export function refusal(gateways, slug) {
  if (allowLive()) return null;
  const gateway = gateways.find((item) => item.slug === slug);
  if (!gateway) return `The store has no ${slug} gateway turned on.`;
  const mode = gatewayMode(gateway);
  if (mode === 'test' || (mode === 'unknown' && slug === 'paypal')) return null;
  return `The store's ${slug} gateway is ${mode === 'live' ? 'in live mode' : 'in an unknown mode'}: this spec would make a real charge. Test mode only. Set E2E_ALLOW_LIVE_ORDERS=1 only if a person chose to pay for real.`;
}
