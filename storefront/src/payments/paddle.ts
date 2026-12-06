/**
 * Paddle overlay for a client_confirm session: `@fluent-cart/storefront/paddle`.
 * Paddle.js loads only when this module mounts. The server creates the Paddle
 * transaction when the order is placed, so the overlay opens it by id and the
 * shopper cannot change its items, price or discount.
 */
import type { PaddleSessionClient } from '../store/checkout.js';

const PADDLE_JS = 'https://cdn.paddle.com/paddle/v2/paddle.js';

/* The part of Paddle.js this adapter uses. */
interface PaddleEvent {
  name?: string;
  data?: { transaction_id?: string; status?: string; error?: { detail?: string; message?: string } };
}
interface PaddleJs {
  Initialized?: boolean;
  Environment: { set(environment: string): void };
  Initialize(options: { token: string; eventCallback: (event: PaddleEvent) => void }): void;
  Update(options: { eventCallback: (event: PaddleEvent) => void }): void;
  Checkout: { open(options: Record<string, unknown>): void; close(): void };
}

let loading: Promise<PaddleJs> | null = null;

/** Load Paddle.js once per page. */
export function loadPaddleJs(): Promise<PaddleJs> {
  const existing = (globalThis as { Paddle?: PaddleJs }).Paddle;
  if (existing) {
    return Promise.resolve(existing);
  }
  if (!loading) {
    loading = new Promise<PaddleJs>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = PADDLE_JS;
      script.async = true;
      script.onload = () => {
        const paddle = (globalThis as { Paddle?: PaddleJs }).Paddle;
        if (paddle) {
          resolve(paddle);
        } else {
          reject(new Error('Paddle.js did not load.'));
        }
      };
      script.onerror = () => {
        loading = null;
        reject(new Error('Paddle.js could not be loaded.'));
      };
      document.head.appendChild(script);
    });
  }
  return loading;
}

export type PaddleConfirmResult =
  | { ok: true; transactionId: string }
  | { ok: false; transactionId?: string; message: string };

export interface PaddlePayment {
  /** Nothing to check before the order is placed: the shopper pays in the overlay. */
  submit(): Promise<string | null>;
  /** Open the overlay on the session's transaction; resolves when it completes or closes. */
  confirm(client: PaddleSessionClient): Promise<PaddleConfirmResult>;
  /** The overlay shows the server's transaction total, so nothing to keep in step. */
  update(): void;
  destroy(): void;
}

/* Paddle.js has one event callback per page; it hands events to the open overlay. */
let onEvent: ((event: PaddleEvent) => void) | null = null;
const eventCallback = (event: PaddleEvent) => onEvent && onEvent(event);

function initialize(paddle: PaddleJs, client: PaddleSessionClient): void {
  // Paddle.js ignores a second Initialize, e.g. after the site's own; Update sets the callback then
  if (paddle.Initialized) {
    paddle.Update({ eventCallback });
    return;
  }
  paddle.Environment.set(client.environment);
  paddle.Initialize({ token: client.client_token, eventCallback });
}

/**
 * Prepare the Paddle payment step. Paddle.js starts loading now, so the overlay
 * opens without a wait after the order is placed.
 */
export async function mountPaddle(container: HTMLElement): Promise<PaddlePayment> {
  await loadPaddleJs();
  const note = document.createElement('p');
  note.textContent = 'You pay in a secure Paddle window after you press Pay.';
  container.appendChild(note);

  return {
    async submit() {
      return null;
    },

    async confirm(client) {
      if (!client.client_token) {
        return { ok: false, message: 'Paddle is not set up on this store.' };
      }
      const paddle = await loadPaddleJs();
      initialize(paddle, client);

      return new Promise<PaddleConfirmResult>((resolve) => {
        let done = false;
        const finish = (result: PaddleConfirmResult) => {
          if (!done) {
            done = true;
            onEvent = null;
            resolve(result);
          }
        };

        onEvent = (event) => {
          const data = event.data || {};
          if (event.name === 'checkout.completed') {
            finish({ ok: true, transactionId: data.transaction_id || client.transaction_id });
            paddle.Checkout.close();
          } else if (event.name === 'checkout.closed') {
            // Paddle can send closed with status completed before completed itself
            finish(
              data.status === 'completed'
                ? { ok: true, transactionId: data.transaction_id || client.transaction_id }
                : { ok: false, message: 'The payment was canceled.' },
            );
          } else if (event.name === 'checkout.error') {
            finish({ ok: false, message: data.error?.detail || data.error?.message || 'The payment could not be completed.' });
            // Pay works again, so an overlay left open could take a payment no confirm call hears
            paddle.Checkout.close();
          }
          // checkout.payment.failed is left alone: the shopper can try again in the overlay
        };

        paddle.Checkout.open({
          transactionId: client.transaction_id,
          settings: { displayMode: 'overlay', variant: 'multi-page', theme: client.theme, locale: client.locale, showAddDiscounts: false },
        });
      });
    },

    update() {},

    destroy() {
      note.remove();
    },
  };
}
