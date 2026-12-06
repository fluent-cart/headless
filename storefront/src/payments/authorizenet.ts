/**
 * Authorize.Net card fields for a client_confirm session: `@fluent-cart/storefront/authorizenet`.
 * Accept.js loads only when this module mounts. After the order is placed,
 * Accept.js turns the card into a one-time token in the browser; the server
 * charges that token on confirm, so the card number never reaches the store.
 * The card fields are on the merchant's page, so the site is in PCI SAQ A-EP scope.
 */
import type { AuthorizeNetSessionClient } from '../store/checkout.js';

const ACCEPT_JS = {
  sandbox: 'https://jstest.authorize.net/v1/Accept.js',
  production: 'https://js.authorize.net/v1/Accept.js',
};

/* The part of Accept.js this adapter uses. */
interface AcceptResponse {
  opaqueData?: { dataDescriptor: string; dataValue: string };
  messages: { resultCode: string; message: Array<{ code: string; text: string }> };
}
interface AcceptJs {
  dispatchData(
    secureData: {
      authData: { clientKey: string; apiLoginID: string };
      cardData: { cardNumber: string; month: string; year: string; cardCode: string };
    },
    responseHandler: (response: AcceptResponse) => void,
  ): void;
}

let loading: Promise<AcceptJs> | null = null;

/** Load Accept.js once per page, from the sandbox or the production host. */
export function loadAcceptJs(environment: 'sandbox' | 'production'): Promise<AcceptJs> {
  const existing = (globalThis as { Accept?: AcceptJs }).Accept;
  if (existing) {
    return Promise.resolve(existing);
  }
  if (!loading) {
    loading = new Promise<AcceptJs>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = ACCEPT_JS[environment] || ACCEPT_JS.production;
      script.async = true;
      script.onload = () => {
        const accept = (globalThis as { Accept?: AcceptJs }).Accept;
        if (accept) {
          resolve(accept);
        } else {
          reject(new Error('Accept.js did not load.'));
        }
      };
      script.onerror = () => {
        loading = null;
        reject(new Error('Accept.js could not be loaded.'));
      };
      document.head.appendChild(script);
    });
  }
  return loading;
}

export interface AuthorizeNetMountOptions {
  /** `client` of the authorize_dot_net gateway in store.info() */
  client: AuthorizeNetSessionClient;
}

export type AuthorizeNetConfirmResult =
  | { ok: true; dataDescriptor: string; dataValue: string }
  | { ok: false; message: string };

export interface AuthorizeNetPayment {
  /** Check the card fields before the order is placed. Returns an error message, or null. */
  submit(): Promise<string | null>;
  /** Turn the card into an Accept.js token for POST checkout/{order}/confirm. */
  confirm(client: AuthorizeNetSessionClient): Promise<AuthorizeNetConfirmResult>;
  /** The server charges the order total, so nothing to keep in step. */
  update(): void;
  destroy(): void;
}

interface CardValues {
  number: string;
  month: string;
  year: string;
  cvc: string;
}

/** Read the card fields: digits only, and a two-digit month and four-digit year from MM/YY. */
export function readCard(number: string, expiry: string, cvc: string): CardValues {
  const [month = '', year = ''] = expiry.split('/').map((part) => part.replace(/\D/g, ''));
  return {
    number: number.replace(/\D/g, ''),
    month: month.padStart(2, '0'),
    year: year.length === 2 ? '20' + year : year,
    cvc: cvc.replace(/\D/g, ''),
  };
}

/** The error to show before placing the order, or null when the card fields look complete. */
export function cardError(card: CardValues, now = new Date()): string | null {
  if (card.number.length < 13 || card.number.length > 19) {
    return 'Enter a valid card number.';
  }
  const month = Number(card.month);
  const year = Number(card.year);
  if (!(month >= 1 && month <= 12) || card.year.length !== 4 || year * 12 + month < now.getFullYear() * 12 + now.getMonth() + 1) {
    return 'Enter a valid expiry date (MM/YY).';
  }
  if (card.cvc.length < 3 || card.cvc.length > 4) {
    return 'Enter a valid security code.';
  }
  return null;
}

/** No name attribute: a form around the fields never posts the card. */
function field(container: HTMLElement, label: string, autocomplete: string, placeholder: string): HTMLInputElement {
  const wrap = document.createElement('label');
  wrap.className = 'fct-card-field';
  const text = document.createElement('span');
  text.textContent = label;
  const input = document.createElement('input');
  input.type = 'text';
  input.inputMode = 'numeric';
  input.setAttribute('autocomplete', autocomplete);
  input.placeholder = placeholder;
  input.required = true;
  wrap.append(text, input);
  container.appendChild(wrap);
  return input;
}

/**
 * Mount the card number, expiry and security code fields. Accept.js starts
 * loading now, so the token comes without a wait after the order is placed.
 */
export async function mountAuthorizeNet(container: HTMLElement, options: AuthorizeNetMountOptions): Promise<AuthorizeNetPayment> {
  await loadAcceptJs(options.client.environment);

  const fields = document.createElement('div');
  fields.className = 'fct-card-fields';
  container.appendChild(fields);
  const number = field(fields, 'Card number', 'cc-number', '1234 1234 1234 1234');
  const expiry = field(fields, 'Expiry (MM/YY)', 'cc-exp', 'MM/YY');
  const cvc = field(fields, 'Security code', 'cc-csc', 'CVC');

  const card = () => readCard(number.value, expiry.value, cvc.value);

  return {
    async submit() {
      return cardError(card());
    },

    async confirm(client) {
      if (!client.api_login_id || !client.client_key) {
        return { ok: false, message: 'Authorize.Net is not set up on this store.' };
      }
      const accept = await loadAcceptJs(client.environment);
      const values = card();

      return new Promise<AuthorizeNetConfirmResult>((resolve) => {
        accept.dispatchData(
          {
            authData: { clientKey: client.client_key, apiLoginID: client.api_login_id },
            cardData: { cardNumber: values.number, month: values.month, year: values.year, cardCode: values.cvc },
          },
          (response) => {
            const data = response.opaqueData;
            if (response.messages.resultCode === 'Ok' && data && data.dataValue) {
              resolve({ ok: true, dataDescriptor: data.dataDescriptor, dataValue: data.dataValue });
              return;
            }
            const first = response.messages.message[0];
            resolve({ ok: false, message: (first && first.text) || 'The card details could not be checked.' });
          },
        );
      });
    },

    update() {},

    destroy() {
      fields.remove();
    },
  };
}
