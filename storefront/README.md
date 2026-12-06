# @fluent-cart/storefront

A typed `fetch` client for the FluentCart Storefront API. It has no runtime dependencies and runs in the browser, Node 18+ and edge runtimes.

FluentCart is a WordPress eCommerce plugin. The Storefront API lets a separate front end (Astro, Next.js, a mobile app) use FluentCart as its store backend: catalog, cart, checkout with on-site payment, customer sign-in and the customer account.

## Install

```sh
npm install @fluent-cart/storefront
```

In WordPress, install and activate the free **FluentCart Headless** add-on: download fluent-cart-headless.zip and upload it in WordPress → Plugins → Add New → Upload Plugin (beta: not yet listed in FluentCart → Addons). FluentCart (core) built from its `develop` branch is required until a FluentCart release ships with it; the minimum version will be named here then. Then open **FluentCart → Settings → Storefront API**. Turn the API on, add your site's origin (for example `https://shop.example.com`) to the allowed origins, and copy the store key. The store key is public: it goes into the browser bundle.

## Use

```ts
import { createClient } from '@fluent-cart/storefront';

const sdk = createClient({
  storeUrl: 'https://store.example.com', // the WordPress site
  storeKey: 'fct_pk_…',
});

const { store, gateways } = await sdk.store.info();
const page = await sdk.store.product.list({ per_page: 20 });
const product = await sdk.store.product.retrieve('blue-hoodie');

await sdk.store.cart.addItem({ variation_id: product.variants[0].id, quantity: 1 });
const cart = await sdk.store.cart.retrieve();
```

The client follows the shape of Medusa's JS SDK:

| Area | Methods |
|---|---|
| `sdk.store.info()` | Store name, currency, countries, checkout mode, gateways |
| `sdk.store.product` | `list()`, `listAll()`, `retrieve(slug)`, `reviews(slug)` |
| `sdk.store.collection` | `list()` |
| `sdk.store.cart` | `create()`, `retrieve()`, `addItem()`, `updateItem()`, `removeItem()`, `applyCoupon()`, `removeCoupon()`, `addOffer()`, `removeOffer()`, `handoff()`, `forget()` |
| `sdk.store.checkout` | `manifest()`, `updateCustomer()`, `shippingRates()`, `selectShippingRate()`, `place()`, `confirm()`, `receipt()` |
| `sdk.auth` | `requestCode(email)`, `verify(email, code)`, `logout()`, `customer()` |
| `sdk.account` | `get()`, `update()`, `addresses`, `orders`, `downloads()`, `subscriptions`, `licenses` (FluentCart Pro) |

`sdk.store.cart.addItem()` creates the cart on first use and keeps its token.

### Tokens

The client keeps the cart token and the customer token in a token store:

- `localStorageStore()` is the default in the browser.
- `cookieStore(Astro.cookies)` keeps them in a first-party, `httpOnly` cookie on your site, so a server-rendered page can read them.
- `memoryStore()` keeps them for one process, for example a build.

```ts
import { createClient, cookieStore } from '@fluent-cart/storefront';

const sdk = createClient({ storeUrl, storeKey, tokenStore: cookieStore(Astro.cookies) });
```

The API uses no cookies on the WordPress domain. Tokens travel in the `FCT-Cart-Token` and `FCT-Customer-Token` headers.

### Money

Every amount is a money object with a string decimal in major units: `{ "amount": "49.00", "currency_code": "USD" }`. The API never sends a JSON float. Send the same shape back, for example as `expected_total` in `checkout.place()`.

### Errors

Any non-2xx answer throws a `StorefrontError` with the API's stable `code`, the HTTP `status`, and `fields` for invalid input:

```ts
import { StorefrontError } from '@fluent-cart/storefront';

try {
  await sdk.store.cart.applyCoupon('SPRING');
} catch (error) {
  if (error instanceof StorefrontError && error.code === 'invalid_param') {
    showError(error.fields.code);
  }
}
```

### Checkout and payment

`checkout.place()` sends a new `Idempotency-Key` for each attempt and retries a lost answer with the same key, so the store never creates a second order. Its result holds a `payment_session`:

| `payment_session.type` | What the client does |
|---|---|
| `complete` | Nothing to pay now. Show the receipt. |
| `client_confirm` | Run the gateway's step in the browser, then call `checkout.confirm()`. |
| `redirect` | Send the browser to `payment_session.url`. |
| `hosted_checkout` | Send the browser to the WordPress checkout at `payment_session.url`. |

The gateway helpers are separate entry points. Each one loads its gateway script only when you call it:

```ts
const { mountStripe } = await import('@fluent-cart/storefront/stripe');
```

| Entry point | Gateway script |
|---|---|
| `@fluent-cart/storefront/stripe` | Stripe.js |
| `@fluent-cart/storefront/paypal` | PayPal JS SDK |
| `@fluent-cart/storefront/paddle` | Paddle.js (FluentCart Pro) |
| `@fluent-cart/storefront/authorizenet` | Accept.js (FluentCart Pro) |

The client entry is about 2.8 KB gzip and loads no gateway script.

## Types

The types come from `openapi.yaml`, the API contract, which ships in this package (`@fluent-cart/storefront/openapi.yaml`). `npm run gen-types` regenerates `src/schema.ts`, and the test suite fails when they differ.

## API reference

Every route, header, error code and payment session type is listed in the Storefront API reference in the FluentCart developer docs. The API is versioned by path: a breaking change gets a new path segment (`storefront-v2`) and the old one keeps working for 12 months.

## License

MIT
