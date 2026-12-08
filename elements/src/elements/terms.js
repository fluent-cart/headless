/** Billing intervals as the unit after the price, e.g. "$10.00/month". */
const UNITS = { daily: 'day', weekly: 'week', monthly: 'month', quarterly: 'quarter', half_yearly: '6 months', yearly: 'year' };

/** The unit after a recurring price: "month" for monthly. */
export const intervalUnit = (interval) => UNITS[interval] || String(interval).replace(/_/g, ' ');

/**
 * A cart line's recurring terms as one sentence, e.g.
 * "7-day free trial, then $10.00/month" or "$10.00/month for 12 payments + Setup fee $5.00".
 *
 * @param {object} terms   `line.subscription` of a cart line
 * @param {(value: object) => string} money formats a Money object
 */
export function termsText(terms, money) {
  const unit = intervalUnit(terms.interval);
  let text = `${money(terms.recurring_amount)}/${unit}`;
  if (terms.times) {
    text += ` for ${terms.times} payments`;
  }
  if (terms.trial_days) {
    text = `${terms.trial_days}-day free trial, then ${text}`;
  }
  if (terms.signup_fee) {
    text += ` + ${terms.signup_fee_label || 'Setup fee'} ${money(terms.signup_fee)}`;
  }
  return text;
}
