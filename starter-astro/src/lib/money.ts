import type { Money } from '@fluent-cart/storefront';

/** Formats a Storefront API money object in the browser's locale. */
export function formatMoney(money: Money): string {
  return new Intl.NumberFormat(undefined, { style: 'currency', currency: money.currency_code }).format(Number(money.amount));
}
