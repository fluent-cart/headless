import { getClient } from '../client.js';
import { $cart } from '../stores/cart.js';
import { CHECK_FIELDS } from './checkout.js';

/**
 * PayPal Buttons: their click places the order (createOrder, or createSubscription
 * for a subscription cart) and the approval is confirmed on the server, which
 * captures or activates. A closed popup leaves the order pending and the cart
 * open, so the next click is a new attempt.
 */
export async function mountPayPal(host, adapter, container, gateway) {
  const currency = $cart.get().totals.total.currency_code;
  const subscription = gateway.client.mode === 'subscription';
  let placed = null;
  // The current attempt already showed its error (at a field or in the status line)
  let reported = false;
  /** Place the order and return its session client, which must carry `key` */
  const place = async (key) => {
    host.status.textContent = '';
    placed = null;
    reported = false;
    try {
      if (!host.validateAll()) {
        host.focusFirstError();
        throw Object.assign(new Error(CHECK_FIELDS), { code: 'invalid_fields' });
      }
      placed = await host.placeOrder();
    } catch (error) {
      reported = true;
      host.resetTurnstile();
      host.showPayError(error);
      throw error;
    }
    const session = placed.payment_session;
    if (session.type !== 'client_confirm' || !session.client || !session.client[key]) {
      const error = new Error('This payment method cannot be completed here.');
      reported = true;
      host.resetTurnstile();
      host.status.textContent = error.message;
      throw error;
    }
    return session.client;
  };
  const payment = await adapter.mountPayPal(container, {
    clientId: gateway.client.client_id,
    currency,
    sdkParams: gateway.client.sdk_params,
    mode: subscription ? 'subscription' : 'payment',
    createOrder: async () => (await place('paypal_order_id')).paypal_order_id,
    createSubscription: () => place('plan_id'),
    onApprove: async (id) => {
      try {
        await getClient().store.checkout.confirm(placed.order_uuid, placed.receipt_token, subscription ? { paypal_subscription_id: id } : { paypal_order_id: id });
      } catch (error) {
        // No answer or a server error: the capture may have run, so the receipt waits for the webhook
        if (!(error && (error.status === 0 || error.status >= 500))) {
          host.resetTurnstile();
          host.showPayError(error);
          return;
        }
      }
      getClient().store.cart.forget();
      host.navigate(host.receiptUrl(placed));
    },
    onCancel: () => {
      host.resetTurnstile();
      host.status.textContent = '';
    },
    onError: (error) => {
      // The placed order spent the Turnstile token
      if (placed) {
        host.resetTurnstile();
      }
      if (!reported) {
        host.status.textContent = error.message || 'PayPal could not complete the payment.';
      }
    },
  });

  return {
    // The PayPal button pays, not Pay
    submit: async () => 'Use the PayPal button to pay.',
    destroy: () => payment.destroy(),
    // The SDK is loaded for one currency
    update: (total) => {
      if (total.currency_code !== currency && host.method === gateway.slug) {
        host.selectGateway(gateway);
      }
    },
  };
}
