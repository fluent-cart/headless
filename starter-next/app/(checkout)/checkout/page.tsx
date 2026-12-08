import LoadElements from '@/components/LoadElements';

export const metadata = { title: 'Checkout', robots: { index: false } };

// The kit's checkout (<fct-checkout>, classic two columns): contact, address, shipping, order bumps and payment
// (Stripe, PayPal, offline), all live from the store. The same markup as CheckoutForm.astro, so the same styles apply.
export default function Checkout() {
  return (
    <>
      <link rel="preconnect" href="https://js.stripe.com" />
      <h1 className="fct-visually-hidden">Checkout</h1>
      <fct-checkout receipt-url="/receipt" class="fct-checkout-columns fct-checkout-classic" layout="classic" sign-in-url="/account/sign-in">
        <fct-order-summary-toggle for="fct-summary-classic" data-part="summary-bar"></fct-order-summary-toggle>
        <div data-part="aside" id="fct-summary-classic">
          <fct-order-summary coupon=""></fct-order-summary>
        </div>
        <div data-part="main">
          <fct-checkout-contact></fct-checkout-contact>
          <fct-checkout-address></fct-checkout-address>
          <fct-checkout-shipping></fct-checkout-shipping>
          <fct-order-bump></fct-order-bump>
          <fct-checkout-payment></fct-checkout-payment>
        </div>
      </fct-checkout>
      {/* Before the first paint: no cart cookie means an empty cart, so the empty state shows at once */}
      <script dangerouslySetInnerHTML={{ __html: "(function (c) { if (c && !/(?:^|;\\s*)fct_cart_token=/.test(document.cookie)) c.setAttribute('data-empty', ''); })(document.currentScript.previousElementSibling);" }} />
      <LoadElements names={['checkout']} />
    </>
  );
}
