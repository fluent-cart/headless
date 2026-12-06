# FluentCart Astro starter

Create your own copy: `npm create fluent-cart my-store`, then follow the steps it prints (they are steps 1, 2 and 4 below; in your copy, step 3 is `npm install` and `npm run dev`).

1. In WordPress: install and activate the free FluentCart Headless add-on. Download fluent-cart-headless.zip and upload it in WordPress → Plugins → Add New → Upload Plugin (beta: not yet listed in FluentCart → Addons). FluentCart (core) built from its `develop` branch is required until a FluentCart release ships with it; the minimum version will be named here then. Then open FluentCart → Settings → Storefront API. Turn it on, add `http://localhost:4321` to the allowed origins, and copy the store key.
2. `cp .env.example .env` and fill in `FCT_STORE_URL` and `FCT_STORE_KEY`.
3. In a copy made with `npm create fluent-cart`: `npm install`, then `npm run dev`. In the fluent-cart/headless repository itself, from the workspace root: `npm install`, `npm run build -w storefront`, then `npm run dev -w starter-astro`.
4. Open http://localhost:4321/status. The page shows "Connected to <store>" with the currency and gateways. The store does not link to this page.
5. Open http://localhost:4321/products. It lists the published products with a category filter and "Load more". Add `?currency=EUR` to see prices in another currency the store offers.
6. Click a product. `/products/<slug>` is a static page built from `src/content.config.ts` (`fluentCartLoader()`). It shows the images, the variant picker, the price and stock per variant, and the approved reviews.

7. On a product page, click "Add to cart". The cart drawer (`<fct-cart>`) opens with the line, quantity buttons, a coupon field and the totals. An invalid coupon shows its error inline. Reload: the header badge shows the item count from the server (a server island that reads the cart token from this site's `fct_cart_token` cookie). The WordPress domain gets no `fct_cart_hash` cookie.

8. With items in the cart, open http://localhost:4321/checkout (or the header link). `<fct-checkout>` builds the form from `GET checkout/manifest`: the store's name, email and address fields in the order and with the required flags of Settings → Checkout Fields. Each field saves on change. Enter a US address: the shipping rates appear; pick one and the totals update with tax. With the VAT field on, an EU business address with a valid VAT number applies reverse charge. With Turnstile on, the widget shows. A refused value shows its message under the field.

9. Pay. In WordPress, set Settings → Storefront API → Receipt URL to `http://localhost:4321/receipt`, turn on Stripe (test mode) and Cash on Delivery. On `/checkout`, Card shows the Stripe Payment Element (Stripe.js loads only now). Pay with `4242 4242 4242 4242`: `/receipt?order=…&token=…` shows "Paid". `4000 0027 6000 3184` opens the 3DS challenge first. `4000 0000 0000 0002` shows the decline message and Pay works again. Cash on Delivery goes straight to the receipt with "Pending payment". If a coupon changes in another tab, Pay shows "Your total changed" with the new totals. With Stripe's hosted mode, Pay sends you to Stripe's page, which returns to the receipt.

10. PayPal. In WordPress, connect PayPal in sandbox mode (Settings → Payments → PayPal). On `/checkout`, pick PayPal: the Pay button hides and the PayPal Buttons render (the PayPal SDK loads only now, in the cart currency). Click the PayPal button: the order is placed and the PayPal popup opens. Log in with a sandbox buyer and approve: the server captures the payment and `/receipt` shows "Paid". Close the popup instead: you stay on the checkout with no error, the order stays "Pending" in WP admin, and the next click is a new attempt.

11. Pay on WordPress. Set Settings → Storefront API → Checkout mode to "On the WordPress checkout". On `/checkout` the button is "Continue to payment": it opens the WordPress checkout with the same cart, through a single-use link that lasts 15 minutes and never carries the cart token. Pay there with Cash on Delivery: the browser comes back to `/receipt`. Open the same link again: WordPress says it has expired or was already used. In "On the headless site" mode, a gateway with no headless support (`storefront_support: "hosted"` in `GET store`) takes the same route for that payment only.

12. Sign in. Open http://localhost:4321/account/sign-in and enter the email of a past buyer. The code arrives by email (FluentCart → Settings → Email Notifications → "Your sign-in code" can change its subject). Enter it: the header shows "Hi <name>" and Sign out. A guest buyer gets a WordPress user, linked to their customer record, at the first sign-in. An unknown email shows the same "Check your email" message and gets no email. Five wrong codes lock the email for 15 minutes. With a cart open, sign-in links the cart to the customer.

13. Pro gateways (FluentCart Pro active). Turn on Mollie (test mode): Pay sends you to the Mollie page; after payment Mollie returns through WordPress, which confirms the payment and sends you to `/receipt` with "Paid". Turn on Paddle (sandbox, with a client-side token): Pay places the order and opens the Paddle overlay on this site; pay with `4242 4242 4242 4242` and the receipt shows "Paid". Closing the overlay shows "The payment was canceled." and Pay works again. Turn on Authorize.Net (test mode, with the API Login ID, transaction key and public client key): card fields appear on `/checkout`; pay with `4111 1111 1111 1111`, any future expiry and any CVC, and the receipt shows "Paid". Accept.js turns the card into a token in the browser, so the card number never reaches WordPress. The card fields are on this site's page, so the store's PCI scope is SAQ A-EP (the WordPress checkout uses the Authorize.Net hosted form, SAQ A); keep third-party scripts off `/checkout`. eCheck (bank account) payments stay on the WordPress checkout: this site takes cards only. A sandbox decline (billing ZIP `46282`) shows the bank's message, and Pay works again. With Pro deactivated, none of these gateways is listed.

14. Subscriptions. Give a product a monthly subscription variant with a 7-day trial. Add it to the cart: the drawer shows "7-day free trial, then $X/month" and a line total of $0.00. On `/checkout` the summary shows the same terms, and Cash on Delivery is gone (it cannot bill a subscription; the list comes from `gateways` in `GET checkout/manifest`). Pay with the Stripe card `4242 4242 4242 4242`: the Payment Element saves the card with a setup intent, and `/receipt` shows "Trial active" with the next payment date. In WP admin → Subscriptions the subscription is `trialing`. Repeat with PayPal on a variant without a trial: the PayPal Buttons create a PayPal subscription, and the receipt shows "Subscription active".

15. Saved cards and order bumps (FluentCart Pro). Turn on Settings → Saved Payment Methods and sign in (step 12) as a customer with a saved Stripe card. On `/checkout` the payment step lists "Visa •••• 4242" first and selected; Pay charges it with no card form and `/receipt` shows "Paid". A saved card that needs 3DS (Stripe test card `4000 0027 6000 3184`) opens the bank's check on this page, then the receipt shows "Paid". A guest, or another customer, sees no saved cards. Create an active order bump for a product in the cart: the checkout shows it under "Add to your order" with its price. Tick it: the totals update; untick it: they go back. Pay, and the order has the bump line. A bump whose conditions the cart does not meet is not shown, and adding it by id returns 400 with the reason.

16. Account. Signed in, open http://localhost:4321/account (or the header "Account" link). Profile: change the first name and Save; WP admin → Customers shows the new name, and so does the WordPress user. Addresses: add one (the first of a type becomes primary), edit it, make another primary, delete a non-primary one; a primary address cannot be deleted. Orders: the list matches My Account → Purchase History in the WP customer portal; click one for its lines, totals, payments and downloads. Downloads: each link downloads the file (links are signed and last one hour). Subscriptions: open one; "Cancel subscription" cancels it and WP admin → Subscriptions shows it cancelled (an installment plan has no cancel button, as in the portal). On a Stripe subscription, "Update card" shows the Stripe card fields (Stripe.js loads only now); a card that needs 3D Secure opens the check in place. Sign in as another customer and open the first customer's `/account/order?uuid=…`: "No order of yours has this number." (the API answers 404).

17. Licenses (FluentCart Pro with Settings → Modules → Product Licensing on). The account menu shows "Licenses" only when `GET store` reports `features.licenses: true`. Sign in as a customer who bought a licensed product: http://localhost:4321/account/licenses lists the same keys as My Account → Licenses in the WP customer portal, with status, expiry and "used / limit sites". "Show sites" lists the activated sites. "Deactivate" on one frees an activation: the count drops, and the WP portal's license page no longer lists that site. Another customer sees none of these keys.

`npx @fluent-cart/astro check --only bundle` (after a build) prints each page type's JavaScript and warns if a payment script loads up front. In this repository, `npm run verify` (at the workspace root) also runs `scripts/check-starter-bundle.mjs`, which proves that Stripe.js, the PayPal SDK, Paddle.js and Accept.js are not in the scripts a checkout page loads up front; each comes in only when the shopper picks that method.

10. Rebuild on change: deploy the built site to Netlify, Vercel or Cloudflare Pages, create a deploy (build) hook there, and add its URL in Settings → Storefront API → Rebuild hooks. Click "Send test"; the "Recent rebuild deliveries" table shows `HTTP 200`. About 60 seconds after you edit a product's price or stock, the store POSTs `{reason, product_ids, sent_at}` to the hook once, and the next build shows the new price and a new "Built" time in the footer. To try it locally, point a hook at a request bin on `http://localhost:<port>/` (plain http is allowed only for localhost). The POST runs from WP-Cron, and WP-Cron runs only when someone loads a WordPress page. A static site sends WordPress little traffic, so set up a real system cron (`DISABLE_WP_CRON` plus a cron job that calls `wp-cron.php` every minute) or the rebuild can wait hours.

`npm run build -w starter-astro` fetches every published product and writes one page per product. Pages stay static; the `@astrojs/node` adapter serves only the cart badge island. Run the build with `node dist/server/entry.mjs`.

A local store with a self-signed certificate (Valet, Herd, mkcert) fails with `fetch failed` at build time. Point Node at the local CA, e.g. `NODE_EXTRA_CA_CERTS=~/.config/valet/CA/LaravelValetCASelfSigned.pem npm run build -w starter-astro`.

## Search

The header's search icon opens a search field with live results. Enter, or "See all results", opens `/search?q=…`. That page holds every product's card from the build and shows the ones `GET products?search=` returns, in its order. A product published after the last build has no card there until the next build (a rebuild hook keeps it current). Search pages are noindex.

## Search engines and sharing

Set `FCT_SITE_URL` in `.env` to the site's public address (for example `https://shop.example.com`). The build uses it for:

- `<link rel="canonical">` on every public page: the page's own path on this site, without a query string. A product's canonical URL is its page here, not the WordPress product page.
- Open Graph and Twitter tags (`layouts/Base.astro`): title, description, and on product pages `og:type` `product`, the first product image and `product:price:amount` / `product:price:currency`.
- JSON-LD on product pages (`<ProductSchema>`): `Product` and `BreadcrumbList`.
- `sitemap-index.xml` (`@astrojs/sitemap`, build time only) with the home page, the shop and every product page.
- `robots.txt`, which points to the sitemap.

Account, checkout, receipt and status pages carry `<meta name="robots" content="noindex">` and are left out of the sitemap. `robots.txt` disallows nothing: a crawler must fetch a page to read its `noindex`. Without `FCT_SITE_URL`, these URLs use `http://localhost:4321`.

## Analytics

The storefront elements send GA4 ecommerce events. They push to `window.dataLayer` and fire a DOM event, `fct:analytics`, with the same payload. The kit loads no tag script and makes no network call: your tag manager sends the events. No payload holds personal data (no email, name, address or customer id).

**Google Tag Manager.** Paste your container snippet into the `<head>` of `src/layouts/Base.astro`, with `is:inline` so Astro leaves it as written:

```astro
<script is:inline>
  (function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','GTM-XXXXXXX');
</script>
```

In GTM, add a GA4 Event tag with the event name `{{Event}}`, tick "Send Ecommerce data" (data source: Data Layer), and fire it on a Custom Event trigger matching `view_item_list|select_item|view_item|add_to_cart|remove_from_cart|view_cart|begin_checkout|add_shipping_info|add_payment_info|purchase` (regex). Add `sign_up` and `login` as GA4 Event tags with the parameter `method` = `{{DLV - method}}`. Each ecommerce event is pushed after `{ ecommerce: null }`, as Google recommends, so one event's items never leak into the next.

**gtag.js without GTM.** gtag reads only its own `gtag()` calls, not plain dataLayer objects, so pass the DOM event on:

```astro
<script is:inline async src="https://www.googletagmanager.com/gtag/js?id=G-XXXXXXX"></script>
<script is:inline>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', 'G-XXXXXXX');
  document.addEventListener('fct:analytics', (e) => {
    const { event, ecommerce, ...params } = e.detail;
    gtag('event', event, ecommerce || params);
  });
</script>
```

Other tools (Plausible, PostHog, Meta Pixel) listen to `fct:analytics` the same way.

**Consent (Consent Mode v2).** Set the defaults before the GTM or gtag snippet, and let your consent banner update them:

```js
gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' });
// after the visitor accepts:
gtag('consent', 'update', { analytics_storage: 'granted' });
```

The kit keeps pushing; Google's tags decide what to send under the visitor's consent. If your site must not even push before consent, start with `<html data-fct-analytics="off">` (or `window.FCT_ANALYTICS = false`) and remove it when the visitor accepts. Events while it is off are dropped, not queued.

**Events.** `item_id` is the variant's SKU, or the variant id when it has no SKU, in every event, so cart and purchase reports join up. Prices and values are numbers in major units, from the API's money amounts. `items[]` entries hold `item_id`, `item_name`, `item_variant` (products with more than one variant), `item_category` and `item_brand` (from the product's collections, where the page has them), `price` and `quantity`.

| Event | When | Payload |
|---|---|---|
| `view_item_list` | A `<ProductGrid>` or `<FeaturedProducts>` comes on screen, once per list and page | `item_list_id`, `item_list_name`, `items[]` with `index` (cards a page filter hides are left out) |
| `select_item` | A product card link is clicked | `item_list_id`, `item_list_name`, `items[1]` with `index` |
| `view_item` | A page with `<ProductInfo>` loads | `currency`, `value` (the shown variant's price), `items[1]` |
| `add_to_cart` | `<fct-add-to-cart>` adds, or `+` in the drawer | `currency`, `value` (unit price × quantity added), `items[1]` with the added `quantity` |
| `remove_from_cart` | Remove, or `−` in the drawer | `currency`, `value`, `items[1]` with the removed `quantity` |
| `view_cart` | The cart drawer opens with lines | `currency`, `value` (line totals after discounts), `items[]` |
| `begin_checkout` | `<fct-checkout>` has rendered, once per page | `currency`, `value`, `coupon` (codes, comma-separated, when the cart has any), `items[]` |
| `add_shipping_info` | A shipping rate is picked, or a wallet sheet pays with one | `currency`, `value`, `shipping_tier` (the rate's title), `items[]` |
| `add_payment_info` | Pay passes the form check, or a wallet sheet is approved | `currency`, `value`, `payment_type` (gateway slug, `saved_card`, or the wallet: `apple_pay`, `google_pay`, `link`), `items[]` |
| `purchase` | `<fct-receipt>` shows a paid order, or a pending cash-on-delivery order; once per order in the browser session | `transaction_id` (invoice number), `currency`, `value` (total less tax and shipping), `tax`, `shipping`, `items[]` |
| `sign_up` | A sign-in that created the customer's account (a guest buyer's first sign-in; `created: true` from `auth/verify`), just before `login` | `method: 'email_code'` (no ecommerce object) |
| `login` | `<fct-sign-in>` signs a customer in | `method: 'email_code'` (no ecommerce object) |
| `search` | Not sent, on purpose: `search_term` is free text a shopper may type an email or name into, and no payload carries personal data | — |

A pending card payment sends `purchase` when the receipt's next check sees it paid.

## End-to-end tests

The Playwright suite in `e2e/` drives this starter against the store in `.env`. Install the browser once: `npx playwright install chromium`. Then, from the workspace root:

```sh
npm run test:e2e -w starter-astro
```

- `browse`, `checkout-address` and `checkout-perf` always run. They make carts and save cart addresses, but create no order, so they are safe on any store.
  - `browse`: the catalog, the cart drawer, SEO tags and search.
  - `checkout-address`: the address model (delivery and billing boxes, digital-only and mixed carts).
  - `checkout-perf`: the checkout's speed budgets (layout shift under 0.02, one API round trip before the form), in both layouts and at two sizes.

  The store limits storefront calls per IP, and about nine checkout loads in a row go over it. Run the three one after the other, with a minute between:

  ```sh
  npx playwright test --project=browse
  npx playwright test --project=checkout-address
  npx playwright test --project=checkout-perf
  ```

  Each case pauses 3 s after it, and each project runs one case at a time.
- Every other project changes the store, so it runs only when its variables are set. Point these at a staging store, never a live one:

| Project | Variables | What it proves |
|---|---|---|
| `cod` | `E2E_ORDERS=1` | Browse → cart → checkout → receipt "Pending payment" with Cash on Delivery |
| `stripe` | `E2E_ORDERS=1`, `E2E_STRIPE=1` | Card `4242…` paid, 3DS card `3184…` paid after the challenge, card `0002…` declined and Pay works again (Stripe in test mode) |
| `paypal` | `E2E_ORDERS=1`, `E2E_PAYPAL_BUYER_EMAIL`, `E2E_PAYPAL_BUYER_PASSWORD` | PayPal Buttons → sandbox approval → receipt "Paid" |

**Test mode only.** The `stripe` and `paypal` projects pay for real on a live gateway, so they check first and skip: `stripe` when the store's publishable key is `pk_live_…`, `paypal` when its login popup is not on `sandbox.paypal.com` (the API does not say PayPal's mode; the spec stops before typing any credential). `E2E_ALLOW_LIVE_ORDERS=1` turns the guard off, for a person who chose to pay for real. `cod` moves no money but places a real order and sends the store's order emails.
| `account` | `E2E_MAILPIT_URL`, `E2E_CUSTOMER_EMAIL` | Sign-in with the code read from the mail catcher, then every account page, then sign-out; a wrong code is refused |
| `handoff` | `E2E_HANDOFF=1` (store Checkout mode "On the WordPress checkout") | "Continue to payment" opens the WordPress checkout with the cart, and the link works once |

Other settings:

- `E2E_PORT` (default `4321`): the dev server port. Its origin must be in the allowed origins. The run refuses a port another app already answers on.
- `E2E_PRODUCT_SLUG`: the product the purchase tests buy. Use a one-time product with no quantity limit. Without it, the tests take the first in-stock product.
- `E2E_DROP_WILDCARD_CORS=1`: for a local server (a Valet `cors.conf`, for example) that adds its own `Access-Control-Allow-Origin: *` beside the store's header. Browsers refuse two values.
- `NODE_EXTRA_CA_CERTS`: the local CA, when the store has a self-signed certificate.

Pro gateways (Mollie, Paddle, Authorize.Net, saved cards) have no automated run yet. Test them by hand with steps 13 and 15 above.
