// Runs against the built dist/: `npm run build -w storefront && npm test -w storefront`
import test from 'node:test';
import assert from 'node:assert/strict';

/** A DOM stand-in: elements record their children and attributes; inputs are found by autocomplete. */
function fakeDocument() {
  const inputs = {};
  globalThis.document = {
    createElement: (tag) => {
      const node = {
        tag,
        children: [],
        attributes: {},
        removed: false,
        append: (...children) => node.children.push(...children),
        appendChild: (child) => (node.children.push(child), child),
        setAttribute: (name, value) => (node.attributes[name] = value),
        remove: () => (node.removed = true),
      };
      if (tag === 'input') {
        node.setAttribute = (name, value) => {
          node.attributes[name] = value;
          if (name === 'autocomplete') {
            inputs[value] = node;
          }
        };
      }
      return node;
    },
  };
  return inputs;
}

/** An Accept.js stand-in that records the card it got and answers with `response`. */
function fakeAccept(response) {
  const seen = [];
  globalThis.Accept = {
    dispatchData: (secureData, handler) => {
      seen.push(secureData);
      queueMicrotask(() => handler(response));
    },
  };
  return seen;
}

const client = { api_login_id: 'login_1', client_key: 'pub_key', environment: 'sandbox' };
const container = { appendChild: (node) => node };

function typeCard(inputs, number, expiry, cvc) {
  inputs['cc-number'].value = number;
  inputs['cc-exp'].value = expiry;
  inputs['cc-csc'].value = cvc;
}

test('mountAuthorizeNet turns the typed card into an Accept.js token', async () => {
  const inputs = fakeDocument();
  const seen = fakeAccept({
    opaqueData: { dataDescriptor: 'COMMON.ACCEPT.INAPP.PAYMENT', dataValue: 'token-1' },
    messages: { resultCode: 'Ok', message: [{ code: 'I_WC_01', text: 'Successful.' }] },
  });
  const { mountAuthorizeNet } = await import('../dist/payments/authorizenet.js');
  const payment = await mountAuthorizeNet(container, { client });

  typeCard(inputs, '4111 1111 1111 1111', '12/39', '123');
  assert.equal(await payment.submit(), null);
  for (const input of Object.values(inputs)) {
    assert.equal(input.name, undefined, 'A form around the fields must not post the card: the inputs have no name.');
  }

  assert.deepEqual(await payment.confirm(client), { ok: true, dataDescriptor: 'COMMON.ACCEPT.INAPP.PAYMENT', dataValue: 'token-1' });
  assert.deepEqual(seen, [
    {
      authData: { clientKey: 'pub_key', apiLoginID: 'login_1' },
      cardData: { cardNumber: '4111111111111111', month: '12', year: '2039', cardCode: '123' },
    },
  ]);

  delete globalThis.Accept;
  delete globalThis.document;
});

test('mountAuthorizeNet reports the Accept.js error and checks the fields before the order is placed', async () => {
  const inputs = fakeDocument();
  fakeAccept({ messages: { resultCode: 'Error', message: [{ code: 'E_WC_05', text: 'Please provide valid credit card number.' }] } });
  const { mountAuthorizeNet } = await import('../dist/payments/authorizenet.js');
  const payment = await mountAuthorizeNet(container, { client });

  typeCard(inputs, '4111', '12/39', '123');
  assert.equal(await payment.submit(), 'Enter a valid card number.');
  typeCard(inputs, '4111111111111111', '01/20', '123');
  assert.equal(await payment.submit(), 'Enter a valid expiry date (MM/YY).');
  typeCard(inputs, '4111111111111111', '12/39', '1');
  assert.equal(await payment.submit(), 'Enter a valid security code.');

  assert.deepEqual(await payment.confirm(client), { ok: false, message: 'Please provide valid credit card number.' });
  assert.deepEqual(await payment.confirm({ ...client, client_key: '' }), { ok: false, message: 'Authorize.Net is not set up on this store.' });

  delete globalThis.Accept;
  delete globalThis.document;
});
