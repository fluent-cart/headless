// The <fct-*> web components from @fluent-cart/elements, for TSX: any attribute, any children
import type { DetailedHTMLProps, HTMLAttributes } from 'react';

type FctProps = DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & { [attribute: string]: unknown };

declare module 'react' {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace JSX {
    interface IntrinsicElements {
      'fct-cart': FctProps;
      'fct-cart-badge': FctProps;
      'fct-add-to-cart': FctProps;
      'fct-coupon': FctProps;
      'fct-checkout': FctProps;
      'fct-order-summary': FctProps;
      'fct-order-summary-toggle': FctProps;
      'fct-order-bump': FctProps;
      'fct-checkout-contact': FctProps;
      'fct-checkout-address': FctProps;
      'fct-checkout-shipping': FctProps;
      'fct-checkout-payment': FctProps;
      'fct-checkout-pay': FctProps;
      'fct-receipt': FctProps;
      'fct-sign-in': FctProps;
      'fct-customer-menu': FctProps;
      'fct-account-dashboard': FctProps;
      'fct-account-orders': FctProps;
      'fct-account-order': FctProps;
      'fct-account-downloads': FctProps;
      'fct-account-subscriptions': FctProps;
      'fct-account-subscription': FctProps;
      'fct-account-licenses': FctProps;
      'fct-account-addresses': FctProps;
      'fct-account-profile': FctProps;
    }
  }
}
