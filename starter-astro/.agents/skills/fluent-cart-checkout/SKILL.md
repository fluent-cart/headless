---
name: fluent-cart-checkout
description: Set up, arrange and style the FluentCart checkout, receipt and customer account pages in Astro. Use when adding a checkout page, changing its layout (classic, split, steps), restyling payment methods, the order summary, the Pay button or the coupon field, adding express wallets (Apple Pay, Google Pay), or building the receipt, sign-in and account pages.
---
<!-- Written by @fluent-cart/astro 0.1.0 (npx @fluent-cart/astro init). The next init replaces this file. Put your own rules in AGENTS.md outside the FluentCart section, or in a skill folder of your own; or remove this line to keep your edits here. -->

# Checkout, receipt and account

The checkout is `<fct-checkout>`, rendered by `CheckoutForm`. It reads the store's own fields, shipping, tax and gateways from the API, and the store computes every total. **Do not rebuild the checkout.** Keep the checkout page as light as you can: checkout speed affects sales directly. The kit checkout loads about 19.8 KB up front; load anything new on that page with a lazy `import()`.

```astro
---
import CheckoutForm from '@fluent-cart/astro/CheckoutForm.astro';
---
<CheckoutForm receiptUrl="/receipt" />
```

## Looks (CSS only, except `layout="steps"`)

| Prop | Values (default first) |
|---|---|
| `layout` | `classic`, `split`, `steps` (Contact → Delivery → Payment; its small script loads only on this layout) |
| `summary` | `card`, `minimal`, `collapsible` |
| `payment` | `cards`, `list`, `tabs`, `accordion` |
| `pay` | `full`, `lock`, `large` |
| `express` | `divider`, `boxed` |
| `coupon` | `inline`, `link` |
| `trust` | `true` or `{ returns: 'Free returns within 30 days' }` (only a policy the store really has) |
| `labelStyle` | `grouped`, `docked`, `floating`, `placeholder` |
| `paymentView` | `logo`, `radio` (default: the store's setting) |
| `backUrl` | `split` only: the "Back to store" link (default `/`) |
| `signInUrl` | The sign-in link for returning customers (default `/account/sign-in`) |

```astro
<CheckoutForm receiptUrl="/receipt" layout="steps" payment="accordion" pay="lock" coupon="link" trust />
```

To arrange the sections yourself, leave out `layout` and put the part elements in `CheckoutForm`'s default slot. Parts you leave out are added at the end. `<fct-checkout>` still makes every API call; your markup only places the sections.

```astro
<CheckoutForm receiptUrl="/receipt">
  <div class="my-checkout">
    <div>
      <fct-checkout-contact></fct-checkout-contact>
      <fct-checkout-address></fct-checkout-address>
      <fct-checkout-shipping></fct-checkout-shipping>
      <fct-order-bump></fct-order-bump>
      <fct-checkout-payment></fct-checkout-payment>
    </div>
    <fct-order-summary></fct-order-summary>
  </div>
</CheckoutForm>
```

Style the checkout with tokens and `data-part`, like any kit element. Keep every field's real `<label>`.

## Payments

- The checkout loads a gateway's script (Stripe.js, PayPal, Paddle.js, Accept.js) only when the shopper picks it. Never add one to the page yourself.
- **Express wallets** (Apple Pay, Google Pay, Link) show above Contact when the store's Stripe gateway is on-site. For Apple Pay, the merchant must register **this site's domain** (not the WordPress domain) in Stripe → Settings → Payment method domains, once per domain; `www.` is a separate domain. No file to host.
- **No third-party scripts on the checkout page** (tag managers, pixels, chat). With Authorize.Net the card fields are on this page, so every script there is in the store's PCI scope (SAQ A-EP). Keep the checkout layout free of them.
- Test with the gateway's test mode only. Never place a real payment to test.

## Receipt and account

```astro
<Receipt accountUrl="/account" />                       <!-- /receipt: reads ?order=…&token=… -->
<SignIn redirect="/account" />                          <!-- /account/sign-in: a 6-digit code by email -->
<Account section="orders" orderUrl="/account/order" />  <!-- one page per section -->
```

Sections: `dashboard`, `profile`, `addresses`, `orders`, `order`, `downloads`, `subscriptions`, `subscription`, `licenses`. Licenses work only when the store sells licenses (FluentCart Pro); otherwise the section says so. Sign-in sends an email: test it only with a mailbox you control or a test account the merchant gave you.

Mark checkout, receipt and account pages `noindex` and keep them out of the sitemap.

## Check

Measure the checkout page before and after your change (`npx astro build && npx @fluent-cart/astro check --only bundle`), keep gateway scripts out of its up-front JS, then run the `fluent-cart-verify` skill before you report done.
