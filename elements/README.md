# @fluent-cart/elements

Framework-free web components for a [FluentCart](https://fluentcart.com) headless store: the cart drawer, checkout, receipt, sign-in, customer account and product search. They are plain custom elements in the light DOM, so they work in Astro, Next.js or any site. Each one calls the Storefront API from the browser through [`@fluent-cart/storefront`](../storefront) and renders itself.

In an Astro site, use [`@fluent-cart/astro`](../astro): it depends on this package, re-exports the same paths (`@fluent-cart/astro/elements`, `@fluent-cart/astro/theme.css` …) and passes the store settings in. Nothing to do here.

## Any other site

```sh
npm install @fluent-cart/elements
```

Give the store's address and its public Storefront API key (FluentCart → Settings → Storefront API) as public environment variables. Your bundler writes them into the build:

```sh
NEXT_PUBLIC_FCT_STORE_URL=https://store.example.com
NEXT_PUBLIC_FCT_STORE_KEY=fct_pk_…
```

Load the elements and the styles in the browser, once:

```js
import '@fluent-cart/elements';            // <fct-cart>, <fct-add-to-cart>, <fct-cart-badge>, <fct-coupon>
import '@fluent-cart/elements/theme.css';
```

Then put them in your pages:

```html
<fct-add-to-cart variation-id="12"></fct-add-to-cart>
<fct-cart-badge></fct-cart-badge>
<fct-cart checkout-url="/checkout"></fct-cart>
<fct-checkout receipt-url="/receipt"></fct-checkout>   <!-- import '@fluent-cart/elements/checkout' -->
```

| Import | Elements |
|---|---|
| `@fluent-cart/elements` | `<fct-cart>`, `<fct-add-to-cart>`, `<fct-cart-badge>`, `<fct-coupon>` |
| `@fluent-cart/elements/checkout` | `<fct-checkout>` and its parts; payment scripts (Stripe.js, PayPal) load only when the shopper picks that gateway |
| `@fluent-cart/elements/checkout-steps` | the checkout as steps |
| `@fluent-cart/elements/receipt` | `<fct-receipt>` |
| `@fluent-cart/elements/sign-in` | `<fct-sign-in>` (email code) |
| `@fluent-cart/elements/customer-menu` | `<fct-customer-menu>` |
| `@fluent-cart/elements/account` | `<fct-account>`: orders, downloads, addresses, subscriptions, licenses |
| `@fluent-cart/elements/search` | `<fct-search>` (the markup comes from your page; see SearchBox in `@fluent-cart/astro`) |
| `@fluent-cart/elements/client` | `getClient()`: the shared Storefront API client, with the cart and customer tokens in first-party cookies |

Styles sit in `:where()` (zero specificity) and read `--fct-*` tokens, so your own CSS always wins. Inner pieces carry a stable `data-part`.

## License

MIT
