// Generated from openapi.yaml by `npm run gen-types`. Do not edit.

export interface paths {
    "/store": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Store information
         * @description Store name, currencies, countries, checkout mode and the enabled gateways
         *     with their public configuration. Send the optional FCT-Cart-Token to get
         *     only the gateways that cart can pay with, as in the checkout manifest.
         */
        get: operations["getStore"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/products": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List published products
         * @description Published products only, oldest first, so a cursor stays stable while
         *     products are added. Pass the returned `next_cursor` as `cursor` to get
         *     the next page; it is null on the last page.
         */
        get: operations["listProducts"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/products/{slug}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** One published product */
        get: operations["getProduct"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/products/{slug}/reviews": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Approved reviews of a product
         * @description Newest first. Only approved top-level reviews; store replies are not included.
         */
        get: operations["listProductReviews"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/collections": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Product categories and brands */
        get: operations["listCollections"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/cart": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** The current cart */
        get: operations["getCart"];
        put?: never;
        /**
         * Create a cart
         * @description Creates an empty cart and returns its token. Send the token in the
         *     `FCT-Cart-Token` header on every later cart call. The API never sets
         *     a cookie. A cart is priced in the store base currency.
         */
        post: operations["createCart"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/cart/items": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Add a variant to the cart
         * @description Adds `quantity` to the line of this variant, or creates the line. Stock and purchase rules are the theme cart's.
         */
        post: operations["addCartItem"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/cart/items/{item_key}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Remove a line */
        delete: operations["removeCartItem"];
        options?: never;
        head?: never;
        /**
         * Set the quantity of a line
         * @description 0 removes the line. A key that is not in the cart returns 404 item_not_found.
         */
        patch: operations["updateCartItem"];
        trace?: never;
    };
    "/cart/coupons": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Apply a coupon
         * @description A code that does not apply returns 400 invalid_param with the reason in `fields.code`.
         */
        post: operations["applyCartCoupon"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/cart/coupons/{code}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Remove a coupon */
        delete: operations["removeCartCoupon"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/cart/offers/{id}": {
        parameters: {
            query?: never;
            header: {
                /** @description Cart token returned by POST /cart. Sent only in this header, never in a URL. */
                "FCT-Cart-Token": components["parameters"]["CartToken"];
            };
            path: {
                /** @description The `config.offer_id` of an `offer` entry in GET /checkout/manifest. */
                id: number;
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Add an order bump (Pro)
         * @description Adds the offer's product to the cart at the offer price, by the same
         *     rules as the theme checkout. An offer the rules refuse for this cart
         *     (its conditions, stock, a second subscription) returns 400
         *     invalid_param with the reason in `fields.id`. Adding an offer that is
         *     already in the cart returns the cart unchanged.
         */
        post: operations["addCartOffer"];
        /**
         * Remove an order bump (Pro)
         * @description Removes the line this offer added. Other lines of the same product stay.
         */
        delete: operations["removeCartOffer"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/cart/handoff": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Open the WordPress checkout with this cart
         * @description Returns a single-use link to the store's WordPress checkout, valid for
         *     15 minutes. The link carries a hand-off code, never the cart token.
         *     Opening it makes this cart the browser's WordPress cart; after payment
         *     the shopper returns to the store's headless receipt URL with
         *     `order` and `token` in the query. A new call replaces the last link.
         *     Use it when GET /store says `checkout_mode: hosted`.
         */
        post: operations["handOffCart"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/checkout/manifest": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The checkout form as data
         * @description The fields the WordPress checkout shows for this cart, in its order,
         *     with the store's required flags from Settings → Checkout Fields.
         *     Add-ons add entries through the `fluent_cart/storefront/checkout_manifest`
         *     filter. Fetch it again after the country changes: the state options
         *     follow the cart's country. `gateways` lists the gateways this cart can
         *     pay with: a subscription cart gets only the ones that can bill it, the
         *     same list the WordPress checkout shows.
         */
        get: operations["getCheckoutManifest"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/cart/customer": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * Save the shopper's details
         * @description Saves the manifest fields whose `submit_to` is `customer`. A field left
         *     out keeps its value. Shipping and tax are recalculated the same way as
         *     on the WordPress checkout. A refused value returns 400 invalid_param
         *     with the message under its key and saves nothing. `tax_id` is checked
         *     with VIES for an EU tax country and may apply reverse charge; an empty
         *     string removes it. The other fields are saved before that check.
         */
        patch: operations["updateCartCustomer"];
        trace?: never;
    };
    "/cart/shipping-rates": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Shipping rates for the cart's address
         * @description Empty for a cart with nothing to ship. `message` says why there is no rate, e.g. no address yet.
         */
        get: operations["listShippingRates"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/cart/shipping-rate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Choose a shipping rate */
        put: operations["selectShippingRate"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/checkout": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Place the order and start its payment
         * @description Places the order of the cart with the customer details saved through
         *     PATCH /cart/customer, then returns a payment session. The server
         *     compares `expected_total` with the cart total first: a difference
         *     returns 409 total_changed with the new cart and creates no order.
         *
         *     Send a new `Idempotency-Key` for each checkout attempt and the same key
         *     on a retry: a retry returns the first result and creates no second
         *     order. The same key with another body returns 422 idempotency_mismatch.
         *     A second request while one runs for the cart returns 409
         *     checkout_in_progress.
         *
         *     A gateway with `storefront_support: hosted`, and every gateway when
         *     GET /store says `checkout_mode: hosted`, returns a `hosted_checkout`
         *     session: no order exists yet, `order_uuid` and `receipt_token` are
         *     null, and `url` is a single-use link to the WordPress checkout (see
         *     POST /cart/handoff). A $0 order needs no payment method and returns a
         *     `complete` session.
         */
        post: operations["placeOrder"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/checkout/{order_uuid}/confirm": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Finish a client_confirm payment
         * @description Send the gateway client step's result, e.g. the Stripe `payment_intent`
         *     id after it succeeds or fails, or the PayPal `paypal_order_id` after
         *     the buyer approves. The gateway webhook stays the source of
         *     truth: an order still becomes paid when this call never arrives. A
         *     decline returns 422 payment_failed; the order stays open, so the
         *     shopper can pay again with a new checkout attempt.
         */
        post: operations["confirmOrder"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/orders/{order_uuid}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The receipt of an order
         * @description Works for guests with the order's receipt token. A wrong token and an
         *     unknown order both return 404 order_not_found. Downloads appear once
         *     the order is paid; their links last one hour.
         */
        get: operations["getReceipt"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/code": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Email a sign-in code
         * @description Mails a 6-digit code that lasts 10 minutes when the email belongs to a
         *     customer. The answer is the same for every email, so it never tells
         *     whether a customer exists. An email gets at most 5 codes an hour; a
         *     new code replaces the old one.
         */
        post: operations["requestSignInCode"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/verify": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Trade a sign-in code for a customer token
         * @description A right code returns a customer token for the `FCT-Customer-Token`
         *     header. The code works once. Five wrong codes lock the email for 15
         *     minutes (429 too_many_attempts). A guest buyer gets a WordPress account
         *     at the first sign-in. When the call sends `FCT-Cart-Token`, that cart
         *     is linked to the customer and comes back repriced for them.
         */
        post: operations["verifySignInCode"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/logout": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Revoke the customer token
         * @description Revokes the token in `FCT-Customer-Token`. Answers the same when the token is unknown or already revoked.
         */
        post: operations["signOut"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/me": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** The signed-in customer */
        get: operations["getAccount"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * Change the customer's name
         * @description A name left out keeps its value. The WordPress user's name changes too.
         */
        patch: operations["updateAccount"];
        trace?: never;
    };
    "/me/addresses": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** The customer's saved addresses */
        get: operations["listAddresses"];
        put?: never;
        /**
         * Save a new address
         * @description The first address of a type becomes its primary. No `type` saves a
         *     billing address. `email` defaults to the account's email. The rules
         *     are the WP customer portal's, so a billing address needs each business
         *     field that `business_fields` marks required.
         */
        post: operations["createAddress"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/me/addresses/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Replace an address
         * @description The address keeps its type and primary flag, whatever `type` says. A
         *     business field left out keeps its saved value; an empty one clears it.
         */
        put: operations["updateAddress"];
        post?: never;
        /**
         * Delete an address
         * @description A primary address and the last address cannot be deleted (409 address_not_deleted).
         */
        delete: operations["deleteAddress"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/me/addresses/{id}/primary": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Make an address the primary of its type */
        post: operations["makePrimaryAddress"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/me/orders": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The customer's orders, newest first
         * @description Renewal orders show under their subscription order, as in the WP customer portal.
         */
        get: operations["listAccountOrders"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/me/orders/{order_uuid}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * One of the customer's orders
         * @description Another customer's order and an unknown order both return 404 order_not_found.
         */
        get: operations["getAccountOrder"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/me/downloads": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The files of the customer's paid orders
         * @description Each link is signed and lasts one hour.
         */
        get: operations["listDownloads"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/me/subscriptions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** The customer's subscriptions */
        get: operations["listSubscriptions"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/me/subscriptions/{uuid}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** One of the customer's subscriptions */
        get: operations["getSubscription"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/me/subscriptions/{uuid}/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Cancel a subscription
         * @description Cancels at the gateway, as the WP customer portal does. An installment
         *     plan and a subscription that has ended cannot be cancelled (409
         *     subscription_not_cancellable; see `can_cancel`).
         */
        post: operations["cancelSubscription"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/me/subscriptions/{uuid}/payment-method": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Put a new card on a subscription
         * @description For a subscription whose `can_update_payment_method` is true. Send the
         *     payment method the gateway's browser library made (Stripe: the
         *     PaymentMethod of `stripe.createPaymentMethod()`). When the card needs a
         *     check, the answer is `requires_action` with a `client_secret`: run
         *     `stripe.confirmCardSetup(client_secret)`, then send the same call with
         *     `verification_status: verified`. `verified` works only after that
         *     `requires_action` answer, once Stripe has the check as done. The saved
         *     card details are read from Stripe, not from the request.
         */
        post: operations["updateSubscriptionPaymentMethod"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/me/licenses": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The customer's license keys (Pro)
         * @description Needs FluentCart Pro with Product Licensing on (`features.licenses` in
         *     GET /store); otherwise 404 licenses_unavailable. The same licenses the
         *     WP customer portal lists, newest first.
         */
        get: operations["listLicenses"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/me/licenses/{license_key}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** One of the customer's licenses with its sites (Pro) */
        get: operations["getLicense"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/me/licenses/{license_key}/deactivate-site": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Take a site off a license (Pro)
         * @description Removes the site's activation, as the WP customer portal does, and
         *     frees one activation. Send the `site_url` of one of the license's
         *     `activations`. A site that is not on this license returns 404
         *     site_not_found.
         */
        post: operations["deactivateLicenseSite"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export interface webhooks {
    rebuild: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Rebuild hook delivery
         * @description Sent by the store to each deploy-hook URL in Settings → Storefront API
         *     about 60 seconds after a product, price or stock change. Changes in one
         *     60-second window share one POST. A failed delivery is retried once
         *     after 5 minutes. `product_ids` lists at most 100 IDs.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["RebuildEvent"];
                };
            };
            responses: {
                /** @description Any 2xx answer counts as delivered. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export interface components {
    schemas: {
        RebuildEvent: {
            /**
             * @description What changed. `multiple` when the window holds more than one kind of change.
             * @enum {string}
             */
            reason: "product_updated" | "variants_updated" | "stock_changed" | "product_status_changed" | "product_deleted" | "multiple" | "test";
            product_ids: number[];
            /** Format: date-time */
            sent_at: string;
        };
        /** @description An amount in major units as a string decimal, e.g. "49.00". Never a float. */
        Money: {
            amount: string;
            currency_code: string;
        };
        ErrorEnvelope: {
            error: {
                /** @description Stable machine code, e.g. storefront_disabled, invalid_store_key, origin_not_allowed, rate_limited, invalid_param, product_not_found, cart_not_found, item_not_found, coupon_not_found, cart_locked, total_changed, checkout_in_progress, idempotency_mismatch, gateway_not_supported, payment_failed, order_not_found, invalid_code, too_many_attempts, sign_in_failed, customer_token_required, customer_not_found, address_not_found, subscription_not_found, email_not_verified, profile_not_saved, address_not_saved, address_not_deleted, subscription_not_cancellable, subscription_not_cancelled, payment_method_not_updated, cart_empty, checkout_failed, and with FluentCart Pro offer_not_found, licenses_unavailable, license_not_found, site_not_found. A failed theme-checkout validation passes its own code through with HTTP 422. */
                code: string;
                message: string;
                /** @description Field name to message, for invalid_param errors. Empty otherwise. */
                fields: {
                    [key: string]: string;
                };
            };
        };
        Country: {
            code: string;
            name: string;
        };
        Gateway: {
            slug: string;
            title: string;
            /**
             * @description onsite pays on the headless site; hosted hands off to the WordPress checkout.
             * @enum {string}
             */
            storefront_support: "onsite" | "hosted";
            /** @description URL of the gateway's logo, or null. */
            logo: string | null;
            /**
             * @description Public gateway configuration (publishable keys only). Never a secret.
             *     Stripe sends publishable_key and checkout_mode (onsite or hosted).
             *     PayPal sends client_id, and sdk_params (extra PayPal JS SDK query
             *     parameters from the store's fluent_cart/payments/paypal_sdk_src
             *     filter) when the store sets any. For a cart with a subscription
             *     (checkout manifest, or GET store with a cart token): Stripe adds
             *     `elements` ({mode: payment, subscription or setup, setup_future_usage?})
             *     for the Payment Element, and PayPal adds `mode` (subscription loads
             *     the SDK with vault=true&intent=subscription; payment is a one-time capture).
             *     Paddle (Pro) sends client_token, environment, theme and locale.
             *     Authorize.Net (Pro) sends api_login_id, client_key and environment for Accept.js.
             *     Mollie (Pro) sends nothing, because it pays by redirect.
             */
            client: {
                [key: string]: unknown;
            };
        };
        /** @description How the store shows prices in its base currency. */
        NumberFormat: {
            /** @enum {string} */
            decimal_separator: "." | ",";
            /** @enum {string} */
            thousand_separator: "." | ",";
            decimals: number;
            currency_sign: string;
            /**
             * @description Where the sign or ISO code goes. before "$49.00", after "49.00$",
             *     iso_before "USD 49.00", iso_after "49.00 USD", symbol_before_iso
             *     "$49.00 USD", symbol_after_iso "USD 49.00$", symbol_and_iso "USD $49.00".
             * @enum {string}
             */
            currency_position: "before" | "after" | "iso_before" | "iso_after" | "symbol_before_iso" | "symbol_after_iso" | "symbol_and_iso";
        };
        StoreInfo: {
            store: {
                name: string;
                url: string;
                /** @description URL of the store logo from FluentCart → Settings → Store; null when none is set. */
                logo: string | null;
                /** @description The store's base currency. */
                currency: string;
                /** @description Currencies a shopper can choose, base currency first. */
                currencies: string[];
                countries: components["schemas"]["Country"][];
                number_format: components["schemas"]["NumberFormat"];
            };
            /** @enum {string} */
            checkout_mode: "headless" | "hosted";
            gateways: components["schemas"]["Gateway"][];
            /** @description The optional account parts this store serves. Show a page only when its feature is true. */
            features: {
                /** @description The /me/licenses routes work (FluentCart Pro with Product Licensing on). */
                licenses: boolean;
            };
        };
        ImageSize: {
            /** @description WordPress image size name, e.g. thumbnail, medium, large. */
            name: string;
            url: string;
            width: number;
            height: number;
        };
        Image: {
            /** @description WordPress attachment ID. */
            id: number | null;
            /** @description Full-size URL. */
            url: string;
            alt: string;
            width: number | null;
            height: number | null;
            /** @description Smaller copies, narrowest first. Use them for srcset. */
            sizes: components["schemas"]["ImageSize"][];
        };
        SubscriptionTerms: {
            /** @description Billing interval, e.g. daily, weekly, monthly, quarterly, half_yearly, yearly. */
            interval: string;
            /** @description Number of payments. 0 means until cancelled. */
            times: number;
            trial_days: number;
            signup_fee: components["schemas"]["Money"] | null;
            signup_fee_label: string;
        };
        Variant: {
            /** @description Use this as variation_id when you add the variant to a cart. */
            id: number;
            title: string;
            sku: string | null;
            price: components["schemas"]["Money"];
            /** @description The old price for a sale, or null. */
            compare_at_price: components["schemas"]["Money"] | null;
            in_stock: boolean;
            /** @enum {string} */
            payment_type: "onetime" | "subscription";
            /** @description Billing terms for a subscription variant, null otherwise. */
            subscription: components["schemas"]["SubscriptionTerms"] | null;
            image: components["schemas"]["Image"] | null;
            /**
             * @description This variant's choice for each of the product's options, as option slug → value slug,
             *     e.g. {"colour": "sand", "size": "s"}. An empty object when the product has no options.
             */
            options: {
                [key: string]: string;
            };
        };
        /**
         * @description An option of an advanced-variations product (e.g. Colour), with the values its variants use,
         *     in the product's own order. Slugs are stable: group-<id> / term-<id> when the store's own are
         *     empty or repeated.
         */
        ProductOption: {
            name: string;
            slug: string;
            values: {
                name: string;
                slug: string;
            }[];
        };
        CollectionRef: {
            id: number;
            slug: string;
            name: string;
            /** @enum {string} */
            type: "category" | "brand";
        };
        Collection: {
            id: number;
            slug: string;
            name: string;
            /** @enum {string} */
            type: "category" | "brand";
            description: string;
            parent_id: number | null;
            /** @description Published products in this collection. */
            product_count: number;
        };
        Rating: {
            /** @description Average of the approved star ratings, 0 to 5. 0 when there are none. */
            average: number;
            /** @description Number of approved reviews. */
            count: number;
        };
        Product: {
            id: number;
            slug: string;
            title: string;
            /** @description The product page on the WordPress site. */
            url: string;
            /** @description HTML. */
            description: string;
            excerpt: string;
            /** @description simple, simple_variations or advanced_variations. */
            type: string;
            /** @description physical or digital. */
            fulfillment_type: string;
            /** @description True when at least one variant is in stock. */
            in_stock: boolean;
            /** @description Lowest and highest variant price. Null when the product has no active variant. */
            price_range: {
                min: components["schemas"]["Money"];
                max: components["schemas"]["Money"];
            } | null;
            default_variant_id: number | null;
            /**
             * @description The product's options (advanced variations), in its own order. Each variant's `options`
             *     names its value of each. Empty for other products, and when the variants do not each have
             *     one value of every option (then list the variants as they are).
             */
            options: components["schemas"]["ProductOption"][];
            images: components["schemas"]["Image"][];
            /** @description Active variants in the store's order. */
            variants: components["schemas"]["Variant"][];
            collections: components["schemas"]["CollectionRef"][];
            rating: components["schemas"]["Rating"];
            seo: {
                title: string;
                description: string;
                canonical_url: string;
            };
            /** @description UTC, ISO 8601. */
            created_at: string | null;
            /** @description UTC, ISO 8601. The last change to the product or a variant. Pass the newest one seen as the next updated_since. */
            updated_at: string | null;
        };
        ProductList: {
            products: components["schemas"]["Product"][];
            next_cursor: string | null;
            /** @description Products that match the filters, on all pages. */
            total: number;
        };
        Review: {
            id: number;
            title: string;
            content: string;
            rating: number | null;
            /** @description Shown in the store's name format. Empty when the store hides reviewer names. */
            reviewer_name: string;
            /** @description The reviewer bought the product. */
            is_verified: boolean;
            variant_id: number | null;
            /** @description UTC, ISO 8601. */
            created_at: string | null;
        };
        ReviewList: {
            reviews: components["schemas"]["Review"][];
            next_cursor: string | null;
            rating: components["schemas"]["Rating"];
            /** @description False when the store or this product has reviews turned off. The list is then empty. */
            reviews_enabled: boolean;
        };
        CartLine: {
            /** @description Use it in /cart/items/{item_key}. */
            key: string;
            variation_id: number | null;
            product_id: number | null;
            /** @description The variant's SKU, null when it has none. */
            sku: string | null;
            /** @description Product title. */
            title: string;
            variant_title: string;
            quantity: number;
            unit_price: components["schemas"]["Money"];
            /** @description unit_price × quantity, before discounts. */
            subtotal: components["schemas"]["Money"];
            discount: components["schemas"]["Money"];
            /** @description subtotal − discount. */
            total: components["schemas"]["Money"];
            /** @description Image URL. */
            image: string | null;
            /** @enum {string} */
            payment_type: "onetime" | "subscription";
            /** @description Billing terms of a subscription line, null for a one-time line. */
            subscription: components["schemas"]["CartLineSubscription"] | null;
            /** @description False when the stock ran out after the line was added. Checkout refuses the cart until it changes. */
            in_stock: boolean;
        };
        CartLineSubscription: {
            /** @description Billing interval, e.g. daily, weekly, monthly, quarterly, half_yearly, yearly. */
            interval: string;
            /** @description Number of payments. 0 means until cancelled. */
            times: number;
            /** @description Free days before the first recurring payment. 0 means no trial. */
            trial_days: number;
            signup_fee: components["schemas"]["Money"] | null;
            signup_fee_label: string;
            /** @description What this line charges now, before shipping and tax. A trial charges only its signup fee. */
            first_payment: components["schemas"]["Money"];
            /** @description Each recurring payment, after recurring discounts, before tax. */
            recurring_amount: components["schemas"]["Money"];
        };
        CheckoutField: {
            /** @description The input name. Send the value under this key. */
            key: string;
            /**
             * @description text, email, tel, select, textarea, checkbox, captcha, tax_id. With
             *     FluentCart Pro: saved_payment_method (config is a SavedPaymentMethodConfig)
             *     and offer (config is an OfferConfig). Other add-ons may add their own types.
             */
            type: string;
            label: string;
            /** @description Required when the field shows (see `condition`). */
            required: boolean;
            autocomplete: string | null;
            /** @description For a select. */
            options: {
                value: string;
                label: string;
            }[] | null;
            /** @description contact, billing_address, business, shipping_address, order, terms or captcha; payment and offers with FluentCart Pro. */
            section: string;
            /** @description The value saved on the cart. */
            value: string | null;
            /** @description Show and require the field only when the field `key` has `value`. */
            condition: {
                key: string;
                value: string;
            } | null;
            /**
             * @description customer = PATCH /cart/customer; checkout = with the order (POST /checkout).
             * @enum {string}
             */
            submit_to: "customer" | "checkout";
            /**
             * @description Type-specific data. captcha: {provider: "turnstile", site_key}. tax_id:
             *     {validates (EU number checked with VIES), valid, reverse_charge}.
             *     agree_terms: {html}. saved_payment_method: SavedPaymentMethodConfig.
             *     offer: OfferConfig.
             */
            config: Record<string, never>;
        };
        CheckoutManifest: {
            fields: components["schemas"]["CheckoutField"][];
            requires_shipping: boolean;
            /** @description The gateways this cart can pay with, with their client configuration for this cart. */
            gateways: components["schemas"]["Gateway"][];
            /**
             * @description Same as GET store's checkout_mode. hosted means every payment runs on the WordPress checkout through a hand-off.
             * @enum {string}
             */
            checkout_mode: "headless" | "hosted";
            /**
             * @description How the store shows payment methods (Settings → Checkout), as logo cards or radio rows. A headless checkout may override it.
             * @enum {string}
             */
            checkout_method_style: "logo" | "radio";
            /** @description The store's country (Settings → Store), the country a new checkout starts on; null when not set. */
            default_country: string | null;
        };
        ShippingRate: {
            id: string;
            title: string;
            description: string | null;
            carrier: string | null;
            cost: components["schemas"]["Money"];
            selected: boolean;
        };
        ShippingRateList: {
            rates: components["schemas"]["ShippingRate"][];
            message: string | null;
        };
        CartCoupon: {
            code: string;
            /** @description The code with the rate, e.g. "TENOFF (10%)". */
            title: string;
            discount: components["schemas"]["Money"];
        };
        Cart: {
            currency_code: string;
            /** @description Sum of the line quantities. */
            item_count: number;
            lines: components["schemas"]["CartLine"][];
            coupons: components["schemas"]["CartCoupon"][];
            requires_shipping: boolean;
            has_subscription: boolean;
            /** @description A validated EU VAT number moved the VAT to the buyer; the tax total is 0. */
            reverse_charge: boolean;
            totals: {
                subtotal: components["schemas"]["Money"];
                discount: components["schemas"]["Money"];
                shipping: components["schemas"]["Money"];
                /** @description Tax on the items and shipping. Set once an address is known (checkout). */
                tax: components["schemas"]["Money"];
                fees: components["schemas"]["Money"];
                /** @description What the shopper pays now, the same as the theme cart total. */
                total: components["schemas"]["Money"];
            };
        };
        CheckoutConflict: {
            error: components["schemas"]["ErrorEnvelope"]["error"];
            cart?: components["schemas"]["Cart"];
        };
        /** @description What the client does next. `gateway` is the slug of the gateway that takes the payment. */
        PaymentSession: {
            /** @enum {string} */
            type: "complete";
            gateway: string;
        } | {
            /** @enum {string} */
            type: "client_confirm";
            gateway: string;
            client: {
                [key: string]: unknown;
            };
        } | {
            /** @enum {string} */
            type: "redirect" | "hosted_checkout";
            gateway: string;
            url: string;
        };
        /** @description The `client` of a Stripe client_confirm session. */
        StripeSessionClient: {
            publishable_key: string;
            /** @description Secret of this payment's intent, for Stripe.js only. */
            client_secret: string;
            /**
             * @description payment uses stripe.confirmPayment, setup uses stripe.confirmSetup.
             * @enum {string}
             */
            intent_type: "payment" | "setup";
            /** @description Where an issuer that forces a full-page 3DS redirect sends the shopper. WordPress confirms there and redirects to the receipt. */
            return_url: string;
            billing_details: {
                [key: string]: unknown;
            };
        };
        /**
         * @description The `client` of a fct_saved_card client_confirm session: the saved card
         *     needs 3DS. Run stripe.handleNextAction({clientSecret}), then confirm
         *     with the payment_intent id.
         */
        SavedCardSessionClient: {
            publishable_key: string;
            client_secret: string;
        };
        /**
         * @description The `config` of the saved_payment_method manifest entry, sent only to a
         *     signed-in customer and only with their own methods. To pay with one,
         *     place the order with `payment_method` set to `payment_method` and
         *     `payment_data.saved_payment_method_id` set to the method `id`. The
         *     entry's `value` is the default method.
         */
        SavedPaymentMethodConfig: {
            /** @description The gateway slug to send, fct_saved_card. */
            payment_method: string;
            methods: {
                /** @description An opaque id. The card token never leaves the server. */
                id: string;
                /** @description The provider that saved it, stripe or paypal. */
                gateway: string;
                /** @description card, link or paypal. */
                type: string;
                brand: string | null;
                last4: string | null;
                exp_month: number | string | null;
                exp_year: number | string | null;
                /** @description The account of a PayPal or Link entry. */
                email: string | null;
                is_default: boolean;
            }[];
        };
        /**
         * @description The `config` of an offer manifest entry (an order bump). The entry's
         *     `value` is "yes" while the offer is in the cart. Add it with
         *     POST /cart/offers/{offer_id} and remove it with DELETE.
         */
        OfferConfig: {
            offer_id: number;
            product_id: number;
            variation_id: number;
            product_title: string;
            variant_title: string;
            /** @description Plain text. */
            description: string;
            image: string;
            price: components["schemas"]["Money"];
            /** @description The price before the offer discount; null when there is no discount. */
            original_price: components["schemas"]["Money"] | null;
            added: boolean;
        };
        /** @description The `client` of a PayPal client_confirm session. Return `paypal_order_id` from the PayPal Buttons createOrder callback. */
        PayPalSessionClient: {
            /** @description The public client id for the PayPal JS SDK. */
            client_id: string;
            paypal_order_id: string;
            /** @description The order currency. The PayPal Buttons load before the order exists, so load the SDK in the cart total's currency; it is the same currency. */
            currency: string;
        };
        /**
         * @description The `client` of a PayPal subscription session. In the buttons'
         *     createSubscription callback, call actions.subscription.create with
         *     plan_id, custom_id and application_context.brand_name, then confirm with
         *     `paypal_subscription_id`.
         */
        PayPalSubscriptionSessionClient: {
            client_id: string;
            /** @description The PayPal billing plan made for this subscription. */
            plan_id: string;
            /** @description Binds the PayPal subscription to this order's subscription. Send it unchanged. */
            custom_id: string;
            brand_name: string;
        };
        /** @description The `client` of a Paddle client_confirm session. The server already created the Paddle transaction; open it with Paddle.js by id. */
        PaddleSessionClient: {
            /** @description Paddle client-side token, public by design. */
            client_token: string;
            /** @enum {string} */
            environment: "sandbox" | "production";
            /** @enum {string} */
            theme: "light" | "dark";
            locale: string;
            /** @description The Paddle transaction (txn_…) to open in the overlay. */
            transaction_id: string;
        };
        /** @description The `client` of an Authorize.Net client_confirm session. Turn the card into a token with Accept.js `dispatchData`, then send its opaqueData as data_descriptor and data_value to confirm, which charges it. A decline answers 422 payment_failed with the bank's message. */
        AuthorizeNetSessionClient: {
            /** @description The API Login ID, public by design for Accept.js. */
            api_login_id: string;
            /** @description The public client key for Accept.js. Never the transaction key. */
            client_key: string;
            /**
             * @description sandbox loads Accept.js from jstest.authorize.net, production from js.authorize.net.
             * @enum {string}
             */
            environment: "sandbox" | "production";
        };
        PlaceOrderResult: {
            /** @description Null for a hosted_checkout session, whose order the WordPress checkout makes. */
            order_uuid: string | null;
            /** @description Opens the receipt and the confirm call. Keep it with the order uuid. Null with order_uuid. */
            receipt_token: string | null;
            payment_session: components["schemas"]["PaymentSession"];
        };
        Handoff: {
            /** @description The WordPress checkout link. It works once. */
            url: string;
            /**
             * Format: date-time
             * @description UTC. The link stops working at this time.
             */
            expires_at: string;
        };
        SignInCodeSent: {
            message: string;
        };
        SignInResult: {
            /** @description True when this sign-in created the WordPress user (the customer's account), even when a guest customer record already existed; false for a sign-in to an existing account. */
            created: boolean;
            /** @description Send it in the `FCT-Customer-Token` header. Keep it like a password. */
            customer_token: string;
            /**
             * Format: date-time
             * @description UTC. Default 30 days after sign-in.
             */
            expires_at: string;
            customer: components["schemas"]["SignedInCustomer"];
            cart?: components["schemas"]["Cart"];
        };
        SignedInCustomer: {
            email: string;
            first_name: string;
            last_name: string;
        };
        ConfirmResult: {
            order_uuid: string;
            /**
             * @description pending means the gateway has not settled yet; its webhook finishes the order.
             * @enum {string}
             */
            status: "paid" | "pending";
            order_status: string;
            payment_status: string;
            message: string | null;
        };
        ReceiptLine: {
            /** @description The variant ordered, null for a custom line. */
            variation_id: number | null;
            /** @description The variant's SKU now, null when it has none. */
            sku: string | null;
            title: string;
            variation_title: string;
            quantity: number;
            unit_price: components["schemas"]["Money"];
            total: components["schemas"]["Money"];
            /** @description The variant's picture, else the product's featured image; null when it has none. */
            image: components["schemas"]["Image"] | null;
        };
        ReceiptDownload: {
            title: string;
            files: {
                title: string;
                url: string;
                /** @description Readable, as the store formats it ("51 Bytes"). */
                size: string;
                /** @description The file size in bytes; null when unknown. */
                size_bytes: number | null;
            }[];
        };
        ReceiptSubscription: {
            /** @description The subscription's id for GET /me/subscriptions/{uuid}; that route answers only its signed-in owner. */
            uuid: string;
            item_name: string;
            /** @description e.g. trialing, active, pending (the gateway has not confirmed yet). */
            status: string;
            interval: string;
            trial_days: number;
            recurring_amount: components["schemas"]["Money"];
            /** @description UTC, ISO 8601. The trial end for a trialing subscription. */
            next_billing_date: string | null;
        };
        Receipt: {
            order: {
                uuid: string;
                invoice_no: string;
                /** @description Order status, e.g. processing, completed, on-hold. */
                status: string;
                /** @description pending until the gateway confirms, then paid. */
                payment_status: string;
                payment_method: string;
                payment_title: string;
                /** @description UTC, ISO 8601. */
                created_at: string | null;
                currency_code: string;
                lines: components["schemas"]["ReceiptLine"][];
                totals: {
                    subtotal: components["schemas"]["Money"];
                    discount: components["schemas"]["Money"];
                    shipping: components["schemas"]["Money"];
                    tax: components["schemas"]["Money"];
                    total: components["schemas"]["Money"];
                    paid: components["schemas"]["Money"];
                };
                downloads: components["schemas"]["ReceiptDownload"][];
                /** @description The subscriptions this order started. */
                subscriptions: components["schemas"]["ReceiptSubscription"][];
            };
        };
        Address: {
            id: number;
            /** @enum {string} */
            type: "billing" | "shipping";
            is_primary: boolean;
            label: string;
            name: string;
            email: string;
            phone: string;
            address_1: string;
            address_2: string;
            city: string;
            state: string;
            postcode: string;
            /** @description ISO 3166-1 alpha-2, e.g. US. */
            country: string;
            company_name: string;
            vat_number: string;
            legal_registration_id: string;
        };
        AddressInput: {
            /**
             * @description For a new address only. Default billing.
             * @enum {string}
             */
            type?: "billing" | "shipping";
            label?: string;
            name: string;
            /** Format: email */
            email?: string;
            phone?: string;
            address_1?: string;
            address_2?: string;
            city?: string;
            state?: string;
            postcode: string;
            country: string;
            company_name?: string;
            vat_number?: string;
            legal_registration_id?: string;
        };
        Pagination: {
            total: number;
            per_page: number;
            current_page: number;
            last_page: number;
        };
        AccountOrderSummary: {
            uuid: string;
            invoice_no: string;
            /** @description payment, subscription or renewal. */
            type: string;
            status: string;
            /** @description paid, pending, refunded, partially_refunded and so on, as on the order detail. */
            payment_status: string;
            /** @description UTC, ISO 8601. */
            created_at: string | null;
            total: components["schemas"]["Money"];
            renewals_count: number;
            items: {
                variation_id: number | null;
                title: string;
                variation_title: string;
                quantity: number;
                /** @description The variant's picture, else the product's featured image; null when it has none. */
                image: components["schemas"]["Image"] | null;
            }[];
        };
        AccountTransaction: {
            uuid: string;
            invoice_no: string;
            /** @description charge or refund. */
            type: string;
            status: string;
            total: components["schemas"]["Money"];
            payment_method_title: string;
            card_brand: string;
            card_last_4: string;
            created_at: string | null;
            /** @description The order this payment belongs to (GET /me/orders/{order_uuid}); null when unknown. */
            order_uuid: string | null;
        };
        AccountOrder: {
            uuid: string;
            invoice_no: string;
            status: string;
            payment_status: string;
            shipping_status: string;
            payment_method: string;
            payment_title: string;
            /** @description UTC, ISO 8601. */
            created_at: string | null;
            currency_code: string;
            lines: components["schemas"]["ReceiptLine"][];
            totals: {
                subtotal: components["schemas"]["Money"];
                discount: components["schemas"]["Money"];
                shipping: components["schemas"]["Money"];
                tax: components["schemas"]["Money"];
                total: components["schemas"]["Money"];
                paid: components["schemas"]["Money"];
                refunded: components["schemas"]["Money"];
            };
            downloads: components["schemas"]["ReceiptDownload"][];
            subscriptions: components["schemas"]["ReceiptSubscription"][];
            /** @description One line of text. */
            billing_address: string;
            shipping_address: string;
            /** @description digital, physical or mixed, as the order row has it. A digital order has nothing to ship. */
            fulfillment_type: string;
            /** @description Core's pay link for this order while it still waits for payment (pending, partially paid or failed, and not cancelled); null otherwise. Returned only to the signed-in owner of the order. */
            pay_url: string | null;
            /** @description The order's receipt token, the same one the guest receipt link carries. Opens GET /orders/{order_uuid}?receipt_token= (a printable receipt). Returned only to the signed-in owner of the order. */
            receipt_token: string;
            /** @description Payments and refunds of this order and, for a subscription, its renewals. */
            transactions: components["schemas"]["AccountTransaction"][];
        };
        AccountLicense: {
            license_key: string;
            /** @description active, expired or disabled, as the WP customer portal shows it. */
            status: string;
            /** @description The product name. */
            title: string;
            variant_title: string;
            product_id: number;
            variation_id: number;
            /** @description Sites using the license now. */
            activation_count: number;
            /** @description Most sites at once; null is unlimited. */
            activation_limit: number | null;
            /** @description UTC, ISO 8601; null never expires. */
            expires_at: string | null;
            /** @description UTC, ISO 8601. */
            created_at: string | null;
            /** @description The order that issued the license (GET /me/orders/{order_uuid}). */
            order_uuid: string | null;
            /** @description A WordPress page that renews the license's subscription; null when there is nothing to renew. */
            renewal_url: string | null;
            /** @description The product's picture; null when it has none. */
            image: components["schemas"]["Image"] | null;
        };
        AccountLicenseDetail: {
            license_key: string;
            /** @description active, expired or disabled, as the WP customer portal shows it. */
            status: string;
            /** @description The product name. */
            title: string;
            variant_title: string;
            product_id: number;
            variation_id: number;
            /** @description Sites using the license now. */
            activation_count: number;
            /** @description Most sites at once; null is unlimited. */
            activation_limit: number | null;
            /** @description UTC, ISO 8601; null never expires. */
            expires_at: string | null;
            /** @description UTC, ISO 8601. */
            created_at: string | null;
            /** @description The order that issued the license (GET /me/orders/{order_uuid}). */
            order_uuid: string | null;
            /** @description A WordPress page that renews the license's subscription; null when there is nothing to renew. */
            renewal_url: string | null;
            /** @description The sites using the license, newest first. */
            activations: components["schemas"]["LicenseActivation"][];
            /** @description The product's picture; null when it has none. */
            image: components["schemas"]["Image"] | null;
        };
        LicenseActivation: {
            /** @description As the store keeps it, without the scheme. Send it back to deactivate the site. */
            site_url: string;
            /** @description A local or staging site. It does not count in `activation_count`. */
            is_local: boolean;
            status: string;
            /** @description UTC, ISO 8601. */
            activated_at: string | null;
        };
        AccountDownload: {
            title: string;
            /** @description Signed; lasts one hour. */
            url: string;
            /** @description The file size in bytes, as digits ("51"); empty when unknown. */
            size: string;
            /** @description The product the file belongs to, for grouping files per product; null when it cannot be told. */
            product_id: number | null;
            product_title: string | null;
            /** @description The product's featured image; null when it has none. */
            image: components["schemas"]["Image"] | null;
        };
        AccountSubscription: {
            uuid: string;
            title: string;
            /** @description e.g. active, trialing, paused, canceled, expired. */
            status: string;
            interval: string;
            /** @description What each renewal bills, tax included. */
            recurring_amount: components["schemas"]["Money"];
            /** @description UTC, ISO 8601. */
            next_billing_date: string | null;
            /** @description 0 runs until cancelled; more is an installment plan. */
            bill_times: number;
            bill_count: number;
            payment_method: string;
            payment_method_title: string;
            card: null | {
                brand: string;
                last_4: string;
            };
            can_cancel: boolean;
            /** @description True when the payment-method route takes a new card (Stripe only). A PayPal account changes in the WP customer portal. */
            can_update_payment_method: boolean;
            product_id: number | null;
            variation_id: number | null;
            /** @description The plan's picture (the variant's, else the product's featured image); null when it has none. */
            image: components["schemas"]["Image"] | null;
            /** @description When the subscription started; UTC, ISO 8601. */
            created_at: string | null;
        };
        AccountSubscriptionDetail: {
            uuid: string;
            title: string;
            status: string;
            interval: string;
            /** @description What each renewal bills, tax included. */
            recurring_amount: components["schemas"]["Money"];
            next_billing_date: string | null;
            bill_times: number;
            bill_count: number;
            payment_method: string;
            payment_method_title: string;
            card: null | {
                brand: string;
                last_4: string;
            };
            can_cancel: boolean;
            /** @description True when the payment-method route takes a new card (Stripe only). A PayPal account changes in the WP customer portal. */
            can_update_payment_method: boolean;
            canceled_at: string | null;
            cancel_scheduled: boolean;
            order_uuid: string;
            transactions: components["schemas"]["AccountTransaction"][];
            product_id: number | null;
            variation_id: number | null;
            /** @description The plan's picture (the variant's, else the product's featured image); null when it has none. */
            image: components["schemas"]["Image"] | null;
            /** @description When the subscription started; UTC, ISO 8601. */
            created_at: string | null;
        };
    };
    responses: {
        /** @description A parameter is not valid. `fields` names each one. */
        InvalidParam: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["ErrorEnvelope"];
            };
        };
        /** @description The API is off (storefront_disabled) or the product does not exist or is not published (product_not_found). */
        NotFound: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["ErrorEnvelope"];
            };
        };
        /** @description The store key is missing or not valid. */
        InvalidStoreKey: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["ErrorEnvelope"];
            };
        };
        /** @description The request Origin is not on the store's allowed list. */
        OriginNotAllowed: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["ErrorEnvelope"];
            };
        };
        /** @description The store owner has turned the Storefront API off. */
        StorefrontDisabled: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["ErrorEnvelope"];
            };
        };
        /** @description Too many requests. */
        RateLimited: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["ErrorEnvelope"];
            };
        };
        /** @description The whole cart after the call */
        CartResponse: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": {
                    cart: components["schemas"]["Cart"];
                };
            };
        };
        /**
         * @description The API is off (storefront_disabled), the token is missing, unknown,
         *     expired or of a completed order (cart_not_found: create a new cart),
         *     or the line or coupon is not in the cart (item_not_found, coupon_not_found).
         */
        CartNotFound: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["ErrorEnvelope"];
            };
        };
        /** @description The cart is locked to an existing payment and cannot change (cart_locked). */
        CartLocked: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["ErrorEnvelope"];
            };
        };
        /**
         * @description The API is off (storefront_disabled), the cart token is not valid
         *     (cart_not_found), or no active offer has this id (offer_not_found).
         */
        OfferNotFound: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["ErrorEnvelope"];
            };
        };
        /** @description The API is off (storefront_disabled), or no order has this uuid and receipt token (order_not_found). */
        OrderNotFound: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["ErrorEnvelope"];
            };
        };
        /**
         * @description The checkout or the gateway refused: payment_failed (with the gateway's
         *     message), gateway_not_supported, idempotency_mismatch, or a checkout
         *     rule code such as product_unavailable or invalid_payment_method.
         */
        CheckoutRefused: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["ErrorEnvelope"];
            };
        };
        /**
         * @description invalid_store_key, or customer_token_required: the `FCT-Customer-Token`
         *     is missing, expired or revoked, or the account's email still needs
         *     verifying in the WP customer portal.
         */
        CustomerRequired: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["ErrorEnvelope"];
            };
        };
        /**
         * @description The API is off (storefront_disabled), or the record is not the
         *     customer's or does not exist: order_not_found, subscription_not_found,
         *     address_not_found, customer_not_found, license_not_found,
         *     site_not_found. Another customer's record and an unknown one get the
         *     same answer. licenses_unavailable: the store does not sell licenses.
         */
        AccountNotFound: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["ErrorEnvelope"];
            };
        };
        /**
         * @description The store refused the change, with its message: profile_not_saved,
         *     address_not_saved, subscription_not_cancelled or
         *     payment_method_not_updated.
         */
        AccountRefused: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["ErrorEnvelope"];
            };
        };
        /**
         * @description address_not_deleted (a primary address, or the last address) or
         *     subscription_not_cancellable.
         */
        AccountConflict: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["ErrorEnvelope"];
            };
        };
        /** @description The customer */
        AccountCustomer: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": {
                    customer: components["schemas"]["SignedInCustomer"];
                };
            };
        };
        /** @description All the customer's addresses, billing first */
        AddressList: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": {
                    addresses: components["schemas"]["Address"][];
                    /**
                     * @description The business fields the store turned on in Checkout Fields. A
                     *     billing address form asks for them; a shipping address never
                     *     stores them.
                     */
                    business_fields: {
                        /** @enum {string} */
                        key: "company_name" | "vat_number" | "legal_registration_id";
                        label: string;
                        required: boolean;
                    }[];
                };
            };
        };
        /** @description The saved address */
        AddressSaved: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": {
                    address: components["schemas"]["Address"];
                };
            };
        };
        /** @description The subscription */
        SubscriptionResponse: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": {
                    subscription: components["schemas"]["AccountSubscriptionDetail"];
                };
            };
        };
        /** @description The license with its sites */
        LicenseResponse: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": {
                    license: components["schemas"]["AccountLicenseDetail"];
                };
            };
        };
    };
    parameters: {
        /** @description The `next_cursor` of the previous page. Omit it for the first page. */
        Cursor: string;
        /** @description A currency from `store.currencies`. Prices come back converted with the store's rules. Default is the base currency. */
        Currency: string;
        ProductSlug: string;
        /** @description Cart token returned by POST /cart. Sent only in this header, never in a URL. */
        CartToken: string;
        /** @description The `key` of a cart line. */
        ItemKey: string;
        /** @description Customer token returned by POST /auth/verify. */
        CustomerToken: string;
        /** @description A UUID per checkout attempt. A retry with the same key returns the first result. */
        IdempotencyKey: string;
        /** @description The `order_uuid` POST /checkout returned. */
        OrderUuid: string;
        /** @description The `id` of one of the customer's addresses. */
        AddressId: number;
        /** @description The `uuid` of one of the customer's subscriptions. */
        SubscriptionUuid: string;
        /** @description The `license_key` of one of the customer's licenses. */
        LicenseKey: string;
        Page: number;
        /** @description Default 10. */
        PerPage: number;
    };
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    getStore: {
        parameters: {
            query?: never;
            header?: {
                /** @description Optional cart token. With it, `gateways` lists only the gateways this cart can use. */
                "FCT-Cart-Token"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Store information */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StoreInfo"];
                };
            };
            401: components["responses"]["InvalidStoreKey"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["StorefrontDisabled"];
        };
    };
    listProducts: {
        parameters: {
            query?: {
                /** @description The `next_cursor` of the previous page. Omit it for the first page. */
                cursor?: components["parameters"]["Cursor"];
                /** @description Products per page, 1 to 100. Default 20. */
                per_page?: number;
                /** @description Keyword search in the product title. */
                search?: string;
                /** @description Slug of a category or brand from GET /collections. */
                collection?: string;
                /** @description Only products changed at or after this time (ISO 8601). For incremental builds. */
                updated_since?: string;
                /** @description A currency from `store.currencies`. Prices come back converted with the store's rules. Default is the base currency. */
                currency?: components["parameters"]["Currency"];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description A page of products */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProductList"];
                };
            };
            400: components["responses"]["InvalidParam"];
            401: components["responses"]["InvalidStoreKey"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["StorefrontDisabled"];
        };
    };
    getProduct: {
        parameters: {
            query?: {
                /** @description A currency from `store.currencies`. Prices come back converted with the store's rules. Default is the base currency. */
                currency?: components["parameters"]["Currency"];
            };
            header?: never;
            path: {
                slug: components["parameters"]["ProductSlug"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The product with its variants */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        product: components["schemas"]["Product"];
                    };
                };
            };
            400: components["responses"]["InvalidParam"];
            401: components["responses"]["InvalidStoreKey"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["NotFound"];
        };
    };
    listProductReviews: {
        parameters: {
            query?: {
                /** @description The `next_cursor` of the previous page. Omit it for the first page. */
                cursor?: components["parameters"]["Cursor"];
                /** @description Reviews per page, 1 to 50. Default 10. */
                per_page?: number;
            };
            header?: never;
            path: {
                slug: components["parameters"]["ProductSlug"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description A page of reviews */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReviewList"];
                };
            };
            400: components["responses"]["InvalidParam"];
            401: components["responses"]["InvalidStoreKey"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["NotFound"];
        };
    };
    listCollections: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Every category and brand */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        collections: components["schemas"]["Collection"][];
                    };
                };
            };
            401: components["responses"]["InvalidStoreKey"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["StorefrontDisabled"];
        };
    };
    getCart: {
        parameters: {
            query?: never;
            header: {
                /** @description Cart token returned by POST /cart. Sent only in this header, never in a URL. */
                "FCT-Cart-Token": components["parameters"]["CartToken"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: components["responses"]["CartResponse"];
            401: components["responses"]["InvalidStoreKey"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["CartNotFound"];
        };
    };
    createCart: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": {
                    /** @description Optional. Only the store base currency is accepted for now. */
                    currency?: string;
                };
            };
        };
        responses: {
            /** @description The new cart and its token */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        cart_token: string;
                        cart: components["schemas"]["Cart"];
                    };
                };
            };
            400: components["responses"]["InvalidParam"];
            401: components["responses"]["InvalidStoreKey"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["StorefrontDisabled"];
            429: components["responses"]["RateLimited"];
        };
    };
    addCartItem: {
        parameters: {
            query?: never;
            header: {
                /** @description Cart token returned by POST /cart. Sent only in this header, never in a URL. */
                "FCT-Cart-Token": components["parameters"]["CartToken"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    variation_id: number;
                    /** @description Default 1. */
                    quantity?: number;
                };
            };
        };
        responses: {
            200: components["responses"]["CartResponse"];
            400: components["responses"]["InvalidParam"];
            401: components["responses"]["InvalidStoreKey"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["CartNotFound"];
            409: components["responses"]["CartLocked"];
            429: components["responses"]["RateLimited"];
        };
    };
    removeCartItem: {
        parameters: {
            query?: never;
            header: {
                /** @description Cart token returned by POST /cart. Sent only in this header, never in a URL. */
                "FCT-Cart-Token": components["parameters"]["CartToken"];
            };
            path: {
                /** @description The `key` of a cart line. */
                item_key: components["parameters"]["ItemKey"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: components["responses"]["CartResponse"];
            400: components["responses"]["InvalidParam"];
            401: components["responses"]["InvalidStoreKey"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["CartNotFound"];
            409: components["responses"]["CartLocked"];
            429: components["responses"]["RateLimited"];
        };
    };
    updateCartItem: {
        parameters: {
            query?: never;
            header: {
                /** @description Cart token returned by POST /cart. Sent only in this header, never in a URL. */
                "FCT-Cart-Token": components["parameters"]["CartToken"];
            };
            path: {
                /** @description The `key` of a cart line. */
                item_key: components["parameters"]["ItemKey"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    quantity: number;
                };
            };
        };
        responses: {
            200: components["responses"]["CartResponse"];
            400: components["responses"]["InvalidParam"];
            401: components["responses"]["InvalidStoreKey"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["CartNotFound"];
            409: components["responses"]["CartLocked"];
            429: components["responses"]["RateLimited"];
        };
    };
    applyCartCoupon: {
        parameters: {
            query?: never;
            header: {
                /** @description Cart token returned by POST /cart. Sent only in this header, never in a URL. */
                "FCT-Cart-Token": components["parameters"]["CartToken"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    code: string;
                };
            };
        };
        responses: {
            200: components["responses"]["CartResponse"];
            400: components["responses"]["InvalidParam"];
            401: components["responses"]["InvalidStoreKey"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["CartNotFound"];
            409: components["responses"]["CartLocked"];
            429: components["responses"]["RateLimited"];
        };
    };
    removeCartCoupon: {
        parameters: {
            query?: never;
            header: {
                /** @description Cart token returned by POST /cart. Sent only in this header, never in a URL. */
                "FCT-Cart-Token": components["parameters"]["CartToken"];
            };
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: components["responses"]["CartResponse"];
            401: components["responses"]["InvalidStoreKey"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["CartNotFound"];
            409: components["responses"]["CartLocked"];
            429: components["responses"]["RateLimited"];
        };
    };
    addCartOffer: {
        parameters: {
            query?: never;
            header: {
                /** @description Cart token returned by POST /cart. Sent only in this header, never in a URL. */
                "FCT-Cart-Token": components["parameters"]["CartToken"];
            };
            path: {
                /** @description The `config.offer_id` of an `offer` entry in GET /checkout/manifest. */
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: components["responses"]["CartResponse"];
            400: components["responses"]["InvalidParam"];
            401: components["responses"]["InvalidStoreKey"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["OfferNotFound"];
            409: components["responses"]["CartLocked"];
            429: components["responses"]["RateLimited"];
        };
    };
    removeCartOffer: {
        parameters: {
            query?: never;
            header: {
                /** @description Cart token returned by POST /cart. Sent only in this header, never in a URL. */
                "FCT-Cart-Token": components["parameters"]["CartToken"];
            };
            path: {
                /** @description The `config.offer_id` of an `offer` entry in GET /checkout/manifest. */
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: components["responses"]["CartResponse"];
            401: components["responses"]["InvalidStoreKey"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["OfferNotFound"];
            409: components["responses"]["CartLocked"];
            429: components["responses"]["RateLimited"];
        };
    };
    handOffCart: {
        parameters: {
            query?: never;
            header: {
                /** @description Cart token returned by POST /cart. Sent only in this header, never in a URL. */
                "FCT-Cart-Token": components["parameters"]["CartToken"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The single-use link */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Handoff"];
                };
            };
            /** @description The cart is empty (cart_empty). */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorEnvelope"];
                };
            };
            401: components["responses"]["InvalidStoreKey"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["CartNotFound"];
            429: components["responses"]["RateLimited"];
        };
    };
    getCheckoutManifest: {
        parameters: {
            query?: never;
            header: {
                /** @description Cart token returned by POST /cart. Sent only in this header, never in a URL. */
                "FCT-Cart-Token": components["parameters"]["CartToken"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The checkout fields */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CheckoutManifest"];
                };
            };
            401: components["responses"]["InvalidStoreKey"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["CartNotFound"];
        };
    };
    updateCartCustomer: {
        parameters: {
            query?: never;
            header: {
                /** @description Cart token returned by POST /cart. Sent only in this header, never in a URL. */
                "FCT-Cart-Token": components["parameters"]["CartToken"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    [key: string]: string | null;
                };
            };
        };
        responses: {
            200: components["responses"]["CartResponse"];
            400: components["responses"]["InvalidParam"];
            401: components["responses"]["InvalidStoreKey"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["CartNotFound"];
            429: components["responses"]["RateLimited"];
        };
    };
    listShippingRates: {
        parameters: {
            query?: never;
            header: {
                /** @description Cart token returned by POST /cart. Sent only in this header, never in a URL. */
                "FCT-Cart-Token": components["parameters"]["CartToken"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The rates */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ShippingRateList"];
                };
            };
            401: components["responses"]["InvalidStoreKey"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["CartNotFound"];
        };
    };
    selectShippingRate: {
        parameters: {
            query?: never;
            header: {
                /** @description Cart token returned by POST /cart. Sent only in this header, never in a URL. */
                "FCT-Cart-Token": components["parameters"]["CartToken"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @description An `id` from GET /cart/shipping-rates. Another value returns 400 with `fields.rate_id`. */
                    rate_id: string;
                };
            };
        };
        responses: {
            200: components["responses"]["CartResponse"];
            400: components["responses"]["InvalidParam"];
            401: components["responses"]["InvalidStoreKey"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["CartNotFound"];
            429: components["responses"]["RateLimited"];
        };
    };
    placeOrder: {
        parameters: {
            query?: never;
            header: {
                /** @description Cart token returned by POST /cart. Sent only in this header, never in a URL. */
                "FCT-Cart-Token": components["parameters"]["CartToken"];
                /** @description A UUID per checkout attempt. A retry with the same key returns the first result. */
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @description A gateway `slug` from GET /store. Required unless the order is free. */
                    payment_method?: string;
                    /** @description Gateway-specific values, for example a saved payment method id. */
                    payment_data?: {
                        [key: string]: string | number | boolean | null;
                    };
                    /** @description Values of the manifest fields whose `submit_to` is `checkout`, e.g. agree_terms, cf_turnstile_token. Leave out the `saved_payment_method` and `offer` entries. The saved card goes in `payment_data` and an offer through /cart/offers/{id}; the server ignores both here. */
                    fields?: {
                        [key: string]: string | number | boolean | null;
                    };
                    expected_total: components["schemas"]["Money"];
                };
            };
        };
        responses: {
            /** @description The order and its payment session */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PlaceOrderResult"];
                };
            };
            400: components["responses"]["InvalidParam"];
            401: components["responses"]["InvalidStoreKey"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["CartNotFound"];
            /** @description total_changed (with the new cart) or checkout_in_progress. No order is created. */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CheckoutConflict"];
                };
            };
            422: components["responses"]["CheckoutRefused"];
            429: components["responses"]["RateLimited"];
        };
    };
    confirmOrder: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description The `order_uuid` POST /checkout returned. */
                order_uuid: components["parameters"]["OrderUuid"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @description The `receipt_token` POST /checkout returned. */
                    receipt_token: string;
                    /** @description Stripe PaymentIntent id (pi_…). */
                    payment_intent?: string;
                    /** @description Stripe SetupIntent id (seti_…). */
                    setup_intent?: string;
                    /** @description The PayPal order id the buttons approved (`client.paypal_order_id` of the session). The server captures it. */
                    paypal_order_id?: string;
                    /** @description The PayPal subscription id (I-…) the buttons' createSubscription approved. The server checks it belongs to this order's subscription and activates it. */
                    paypal_subscription_id?: string;
                    /** @description Paddle transaction id (txn_…) from the overlay's checkout.completed event. */
                    transaction_id?: string;
                    /** @description Authorize.Net `opaqueData.dataDescriptor` from Accept.js. Send it with data_value; the server charges the token. */
                    data_descriptor?: string;
                    /** @description Authorize.Net `opaqueData.dataValue` from Accept.js, a one-time card token. */
                    data_value?: string;
                };
            };
        };
        responses: {
            /** @description The payment status after the confirmation */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ConfirmResult"];
                };
            };
            400: components["responses"]["InvalidParam"];
            401: components["responses"]["InvalidStoreKey"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["OrderNotFound"];
            422: components["responses"]["CheckoutRefused"];
            429: components["responses"]["RateLimited"];
        };
    };
    getReceipt: {
        parameters: {
            query: {
                receipt_token: string;
            };
            header?: never;
            path: {
                /** @description The `order_uuid` POST /checkout returned. */
                order_uuid: components["parameters"]["OrderUuid"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The receipt */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Receipt"];
                };
            };
            401: components["responses"]["InvalidStoreKey"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["OrderNotFound"];
        };
    };
    requestSignInCode: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** Format: email */
                    email: string;
                };
            };
        };
        responses: {
            /** @description The same message for every email */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SignInCodeSent"];
                };
            };
            400: components["responses"]["InvalidParam"];
            401: components["responses"]["InvalidStoreKey"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["StorefrontDisabled"];
            429: components["responses"]["RateLimited"];
        };
    };
    verifySignInCode: {
        parameters: {
            query?: never;
            header?: {
                /** @description The visitor's cart, to link to the customer. */
                "FCT-Cart-Token"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** Format: email */
                    email: string;
                    code: string;
                };
            };
        };
        responses: {
            /** @description Signed in */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SignInResult"];
                };
            };
            400: components["responses"]["InvalidParam"];
            /** @description invalid_store_key, or invalid_code (wrong, used or expired; the same for an unknown email) */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorEnvelope"];
                };
            };
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["StorefrontDisabled"];
            /** @description too_many_attempts (the email is locked for 15 minutes) or rate_limited */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorEnvelope"];
                };
            };
            /** @description sign_in_failed (the WordPress account could not be created) */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorEnvelope"];
                };
            };
        };
    };
    signOut: {
        parameters: {
            query?: never;
            header: {
                /** @description Customer token returned by POST /auth/verify. */
                "FCT-Customer-Token": components["parameters"]["CustomerToken"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Signed out */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        signed_out: boolean;
                    };
                };
            };
            401: components["responses"]["InvalidStoreKey"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["StorefrontDisabled"];
            429: components["responses"]["RateLimited"];
        };
    };
    getAccount: {
        parameters: {
            query?: never;
            header: {
                /** @description Customer token returned by POST /auth/verify. */
                "FCT-Customer-Token": components["parameters"]["CustomerToken"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: components["responses"]["AccountCustomer"];
            401: components["responses"]["CustomerRequired"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["StorefrontDisabled"];
        };
    };
    updateAccount: {
        parameters: {
            query?: never;
            header: {
                /** @description Customer token returned by POST /auth/verify. */
                "FCT-Customer-Token": components["parameters"]["CustomerToken"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    first_name?: string;
                    last_name?: string;
                };
            };
        };
        responses: {
            200: components["responses"]["AccountCustomer"];
            400: components["responses"]["InvalidParam"];
            401: components["responses"]["CustomerRequired"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["AccountNotFound"];
            422: components["responses"]["AccountRefused"];
            429: components["responses"]["RateLimited"];
        };
    };
    listAddresses: {
        parameters: {
            query?: never;
            header: {
                /** @description Customer token returned by POST /auth/verify. */
                "FCT-Customer-Token": components["parameters"]["CustomerToken"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: components["responses"]["AddressList"];
            401: components["responses"]["CustomerRequired"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["StorefrontDisabled"];
        };
    };
    createAddress: {
        parameters: {
            query?: never;
            header: {
                /** @description Customer token returned by POST /auth/verify. */
                "FCT-Customer-Token": components["parameters"]["CustomerToken"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AddressInput"];
            };
        };
        responses: {
            201: components["responses"]["AddressSaved"];
            400: components["responses"]["InvalidParam"];
            401: components["responses"]["CustomerRequired"];
            /** @description origin_not_allowed, or email_not_verified (the account's email is not proven yet) */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorEnvelope"];
                };
            };
            404: components["responses"]["StorefrontDisabled"];
            422: components["responses"]["AccountRefused"];
            429: components["responses"]["RateLimited"];
        };
    };
    updateAddress: {
        parameters: {
            query?: never;
            header: {
                /** @description Customer token returned by POST /auth/verify. */
                "FCT-Customer-Token": components["parameters"]["CustomerToken"];
            };
            path: {
                /** @description The `id` of one of the customer's addresses. */
                id: components["parameters"]["AddressId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AddressInput"];
            };
        };
        responses: {
            200: components["responses"]["AddressSaved"];
            400: components["responses"]["InvalidParam"];
            401: components["responses"]["CustomerRequired"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["AccountNotFound"];
            422: components["responses"]["AccountRefused"];
            429: components["responses"]["RateLimited"];
        };
    };
    deleteAddress: {
        parameters: {
            query?: never;
            header: {
                /** @description Customer token returned by POST /auth/verify. */
                "FCT-Customer-Token": components["parameters"]["CustomerToken"];
            };
            path: {
                /** @description The `id` of one of the customer's addresses. */
                id: components["parameters"]["AddressId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: components["responses"]["AddressList"];
            401: components["responses"]["CustomerRequired"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["AccountNotFound"];
            409: components["responses"]["AccountConflict"];
            429: components["responses"]["RateLimited"];
        };
    };
    makePrimaryAddress: {
        parameters: {
            query?: never;
            header: {
                /** @description Customer token returned by POST /auth/verify. */
                "FCT-Customer-Token": components["parameters"]["CustomerToken"];
            };
            path: {
                /** @description The `id` of one of the customer's addresses. */
                id: components["parameters"]["AddressId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: components["responses"]["AddressList"];
            401: components["responses"]["CustomerRequired"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["AccountNotFound"];
            422: components["responses"]["AccountRefused"];
            429: components["responses"]["RateLimited"];
        };
    };
    listAccountOrders: {
        parameters: {
            query?: {
                page?: components["parameters"]["Page"];
                /** @description Default 10. */
                per_page?: components["parameters"]["PerPage"];
                search?: string;
            };
            header: {
                /** @description Customer token returned by POST /auth/verify. */
                "FCT-Customer-Token": components["parameters"]["CustomerToken"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description One page of orders */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        orders: components["schemas"]["AccountOrderSummary"][];
                        pagination: components["schemas"]["Pagination"];
                    };
                };
            };
            401: components["responses"]["CustomerRequired"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["StorefrontDisabled"];
        };
    };
    getAccountOrder: {
        parameters: {
            query?: never;
            header: {
                /** @description Customer token returned by POST /auth/verify. */
                "FCT-Customer-Token": components["parameters"]["CustomerToken"];
            };
            path: {
                order_uuid: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The order */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        order: components["schemas"]["AccountOrder"];
                    };
                };
            };
            401: components["responses"]["CustomerRequired"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["AccountNotFound"];
        };
    };
    listDownloads: {
        parameters: {
            query?: {
                page?: components["parameters"]["Page"];
                /** @description Default 10. */
                per_page?: components["parameters"]["PerPage"];
            };
            header: {
                /** @description Customer token returned by POST /auth/verify. */
                "FCT-Customer-Token": components["parameters"]["CustomerToken"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description One page of files */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        downloads: components["schemas"]["AccountDownload"][];
                        pagination: components["schemas"]["Pagination"];
                    };
                };
            };
            401: components["responses"]["CustomerRequired"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["StorefrontDisabled"];
        };
    };
    listSubscriptions: {
        parameters: {
            query?: {
                page?: components["parameters"]["Page"];
                /** @description Default 10. */
                per_page?: components["parameters"]["PerPage"];
            };
            header: {
                /** @description Customer token returned by POST /auth/verify. */
                "FCT-Customer-Token": components["parameters"]["CustomerToken"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description One page of subscriptions */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        subscriptions: components["schemas"]["AccountSubscription"][];
                        pagination: components["schemas"]["Pagination"];
                    };
                };
            };
            401: components["responses"]["CustomerRequired"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["StorefrontDisabled"];
        };
    };
    getSubscription: {
        parameters: {
            query?: never;
            header: {
                /** @description Customer token returned by POST /auth/verify. */
                "FCT-Customer-Token": components["parameters"]["CustomerToken"];
            };
            path: {
                /** @description The `uuid` of one of the customer's subscriptions. */
                uuid: components["parameters"]["SubscriptionUuid"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: components["responses"]["SubscriptionResponse"];
            401: components["responses"]["CustomerRequired"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["AccountNotFound"];
        };
    };
    cancelSubscription: {
        parameters: {
            query?: never;
            header: {
                /** @description Customer token returned by POST /auth/verify. */
                "FCT-Customer-Token": components["parameters"]["CustomerToken"];
            };
            path: {
                /** @description The `uuid` of one of the customer's subscriptions. */
                uuid: components["parameters"]["SubscriptionUuid"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: components["responses"]["SubscriptionResponse"];
            401: components["responses"]["CustomerRequired"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["AccountNotFound"];
            409: components["responses"]["AccountConflict"];
            422: components["responses"]["AccountRefused"];
            429: components["responses"]["RateLimited"];
        };
    };
    updateSubscriptionPaymentMethod: {
        parameters: {
            query?: never;
            header: {
                /** @description Customer token returned by POST /auth/verify. */
                "FCT-Customer-Token": components["parameters"]["CustomerToken"];
            };
            path: {
                /** @description The `uuid` of one of the customer's subscriptions. */
                uuid: components["parameters"]["SubscriptionUuid"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    payment_method: {
                        id: string;
                    };
                    /** @enum {string} */
                    verification_status?: "verify" | "verified";
                };
            };
        };
        responses: {
            /** @description updated, or requires_action */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @enum {string} */
                        status: "updated";
                        subscription: components["schemas"]["AccountSubscriptionDetail"];
                    } | {
                        /** @enum {string} */
                        status: "requires_action";
                        client_secret: string;
                    };
                };
            };
            400: components["responses"]["InvalidParam"];
            401: components["responses"]["CustomerRequired"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["AccountNotFound"];
            422: components["responses"]["AccountRefused"];
            429: components["responses"]["RateLimited"];
        };
    };
    listLicenses: {
        parameters: {
            query?: {
                page?: components["parameters"]["Page"];
                /** @description Default 10. */
                per_page?: components["parameters"]["PerPage"];
            };
            header: {
                /** @description Customer token returned by POST /auth/verify. */
                "FCT-Customer-Token": components["parameters"]["CustomerToken"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description One page of licenses */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        licenses: components["schemas"]["AccountLicense"][];
                        pagination: components["schemas"]["Pagination"];
                    };
                };
            };
            401: components["responses"]["CustomerRequired"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["AccountNotFound"];
        };
    };
    getLicense: {
        parameters: {
            query?: never;
            header: {
                /** @description Customer token returned by POST /auth/verify. */
                "FCT-Customer-Token": components["parameters"]["CustomerToken"];
            };
            path: {
                /** @description The `license_key` of one of the customer's licenses. */
                license_key: components["parameters"]["LicenseKey"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: components["responses"]["LicenseResponse"];
            401: components["responses"]["CustomerRequired"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["AccountNotFound"];
        };
    };
    deactivateLicenseSite: {
        parameters: {
            query?: never;
            header: {
                /** @description Customer token returned by POST /auth/verify. */
                "FCT-Customer-Token": components["parameters"]["CustomerToken"];
            };
            path: {
                /** @description The `license_key` of one of the customer's licenses. */
                license_key: components["parameters"]["LicenseKey"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    site_url: string;
                };
            };
        };
        responses: {
            200: components["responses"]["LicenseResponse"];
            400: components["responses"]["InvalidParam"];
            401: components["responses"]["CustomerRequired"];
            403: components["responses"]["OriginNotAllowed"];
            404: components["responses"]["AccountNotFound"];
            429: components["responses"]["RateLimited"];
        };
    };
}
