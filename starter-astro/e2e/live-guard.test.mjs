// node --test: the guard that keeps purchase specs off live payments
import test from 'node:test';
import assert from 'node:assert/strict';
import { gatewayMode, refusal } from './live-guard.mjs';

test('gatewayMode reads Stripe key prefixes and Paddle / Authorize.Net environments; PayPal is unknown', () => {
  assert.equal(gatewayMode({ slug: 'stripe', client: { publishable_key: 'pk_test_abc' } }), 'test');
  assert.equal(gatewayMode({ slug: 'stripe', client: { publishable_key: 'pk_live_abc' } }), 'live');
  assert.equal(gatewayMode({ slug: 'paddle', client: { environment: 'sandbox' } }), 'test');
  assert.equal(gatewayMode({ slug: 'authorize_dotnet', client: { environment: 'production' } }), 'live');
  assert.equal(gatewayMode({ slug: 'paypal', client: { client_id: 'AbC' } }), 'unknown');
  assert.equal(gatewayMode({ slug: 'stripe', client: {} }), 'unknown');
});

test('refusal: live or unreadable gateways are refused, unless E2E_ALLOW_LIVE_ORDERS=1', () => {
  const gateways = [
    { slug: 'stripe', client: { publishable_key: 'pk_live_x' } },
    { slug: 'paypal', client: { client_id: 'x' } },
    { slug: 'paddle', client: {} },
  ];
  delete process.env.E2E_ALLOW_LIVE_ORDERS;
  assert.match(refusal(gateways, 'stripe'), /in live mode: this spec would make a real charge/);
  assert.match(refusal(gateways, 'paddle'), /in an unknown mode/);
  assert.equal(refusal(gateways, 'paypal'), null, 'PayPal is checked at its popup');
  assert.match(refusal(gateways, 'mollie'), /no mollie gateway/);
  assert.equal(refusal([{ slug: 'stripe', client: { publishable_key: 'pk_test_x' } }], 'stripe'), null);
  process.env.E2E_ALLOW_LIVE_ORDERS = '1';
  try {
    assert.equal(refusal(gateways, 'stripe'), null);
  } finally {
    delete process.env.E2E_ALLOW_LIVE_ORDERS;
  }
});
