---
name: fluent-cart-checkout
description: Set up and style the checkout, receipt, sign-in and account of a FluentCart store on Next.js with the @fluent-cart/elements web components. Use when changing the checkout page, payment methods, the receipt, or the customer account pages.
---
<!-- Written by fluent-cart 0.2.0 (npx fluent-cart init). The next init replaces this file. Put your own rules in AGENTS.md outside the FluentCart section, or in a skill folder of your own; or remove this line to keep your edits here. -->

# Checkout, receipt and account

The store runs them: `<fct-checkout>` builds the form from the store's checkout settings, saves each field as the shopper types, shows shipping rates and totals from the store, and takes the payment. **Do not rebuild the checkout in React, and do not write payment code.**

## Payments and PCI scope

- Card fields are Stripe's own iframes; PayPal opens PayPal's window. Card numbers never touch this site.
- `<fct-checkout>` loads Stripe.js or the PayPal SDK only when the shopper picks that gateway. Never add those scripts to a layout.
- Payment methods, offline methods, taxes and shipping are set in WordPress (FluentCart → Settings), not here.

## The checkout page (`app/(checkout)/checkout/page.tsx`)

The classic two-column checkout is this markup, the same as the Astro kit's, so the same styles apply:

```tsx
<fct-checkout receipt-url="/receipt" class="fct-checkout-columns fct-checkout-classic" layout="classic" sign-in-url="/account/sign-in">
  <fct-order-summary-toggle for="fct-summary-classic" data-part="summary-bar"></fct-order-summary-toggle>
  <div data-part="aside" id="fct-summary-classic"><fct-order-summary coupon=""></fct-order-summary></div>
  <div data-part="main">
    <fct-checkout-contact></fct-checkout-contact>
    <fct-checkout-address></fct-checkout-address>
    <fct-checkout-shipping></fct-checkout-shipping>
    <fct-order-bump></fct-order-bump>
    <fct-checkout-payment></fct-checkout-payment>
  </div>
</fct-checkout>
```

- Reorder or leave out parts by moving these tags. With no parts inside, the element renders one form.
- The inline script after it marks an empty cart before the first paint (no layout shift); keep it.
- The checkout has its own frame (`app/(checkout)/layout.tsx`): no menu to leave by.
- Style it with tokens and `[data-part]` selectors, never by changing what the element renders.

## Receipt, sign-in, account

| Page | Markup | Load |
|---|---|---|
| `/receipt` | `<fct-receipt account-url="/account/orders">` | `receipt` |
| `/account/sign-in` | `<fct-sign-in redirect="/account">` (email, then a 6-digit code) | `sign-in` |
| `/account`, `/account/[section]` | `<fct-account-dashboard>`, `<fct-account-orders>`, `-order`, `-downloads`, `-subscriptions`, `-subscription`, `-licenses`, `-addresses`, `-profile`, each with `sign-in-url`, `order-url`, `subscription-url` | `account` |

Account pages are per visitor: keep them out of search (`robots: { index: false }`). A signed-out visitor is sent to `sign-in-url`.

## Test

On a test store only: check the store's payment mode first (test, not live), then pay with the gateway's test card. An order emails the store's admins and the customer.
