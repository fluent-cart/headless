/**
 * Order, payment and subscription statuses as readable labels with a tone for
 * the status pill: success, info, muted or danger. An unknown status shows as
 * its raw value with the first letter capitalized, in the muted tone.
 */
const STATUSES = {
  completed: ['Completed', 'success'],
  paid: ['Paid', 'success'],
  active: ['Active', 'success'],
  processing: ['Processing', 'info'],
  pending: ['Pending', 'info'],
  'on-hold': ['On hold', 'info'],
  on_hold: ['On hold', 'info'],
  trialing: ['Trial', 'info'],
  partially_paid: ['Partially paid', 'info'],
  'partially-paid': ['Partially paid', 'info'],
  refunded: ['Refunded', 'muted'],
  partially_refunded: ['Partially refunded', 'muted'],
  'partially-refunded': ['Partially refunded', 'muted'],
  canceled: ['Cancelled', 'muted'],
  cancelled: ['Cancelled', 'muted'],
  expired: ['Expired', 'muted'],
  paused: ['Paused', 'muted'],
  failed: ['Failed', 'danger'],
  past_due: ['Past due', 'danger'],
  expiring: ['Expiring', 'danger'],
};

/** @returns {{ label: string, tone: 'success' | 'info' | 'muted' | 'danger' }} */
export function statusInfo(status) {
  const known = STATUSES[String(status || '').toLowerCase()];
  if (known) {
    return { label: known[0], tone: known[1] };
  }
  const text = String(status || '').replace(/[_-]/g, ' ').trim();
  return { label: text.charAt(0).toUpperCase() + text.slice(1), tone: 'muted' };
}

const TRANSACTION_TYPES = { charge: 'Payment', payment: 'Payment', refund: 'Refund', dispute: 'Dispute', renewal: 'Renewal' };
const TRANSACTION_STATUSES = { succeeded: 'Succeeded', pending: 'Pending', failed: 'Failed', authorized: 'Authorized', requires_capture: 'Authorized', dispute_lost: 'Dispute lost' };

/**
 * A payment line's type and status in words: "Payment · Succeeded",
 * "Refund · Completed". A refund's "refunded" status reads Completed. An
 * unknown value shows as it came.
 *
 * @returns {{ type: string, status: string }}
 */
export function transactionInfo(type, status) {
  const rawType = String(type || '');
  const rawStatus = String(status || '');
  const known = rawType === 'refund' && rawStatus === 'refunded' ? 'Completed' : TRANSACTION_STATUSES[rawStatus];
  return { type: TRANSACTION_TYPES[rawType] || rawType, status: known || rawStatus };
}

const WORDS = {
  billing: 'Billing address',
  shipping: 'Shipping address',
  daily: 'day',
  weekly: 'week',
  monthly: 'month',
  quarterly: 'quarter',
  half_yearly: 'half year',
  yearly: 'year',
  digital: 'Digital',
  physical: 'Physical',
};

/**
 * One word map for the account pages: address types ("Billing address"),
 * billing intervals ("month") and the like. An unknown value shows as it came.
 */
export function words(value) {
  const raw = String(value || '');
  return WORDS[raw] || raw;
}
