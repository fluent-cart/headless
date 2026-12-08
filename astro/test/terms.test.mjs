import test from 'node:test';
import assert from 'node:assert/strict';
import { termsText } from '../../elements/src/elements/terms.js';

const money = (value) => '$' + value.amount;
const usd = (amount) => ({ amount, currency_code: 'USD' });

test('recurring terms read as one sentence', () => {
  assert.equal(termsText({ interval: 'monthly', times: 0, trial_days: 7, signup_fee: null, signup_fee_label: '', recurring_amount: usd('10.00') }, money), '7-day free trial, then $10.00/month');
  assert.equal(
    termsText({ interval: 'yearly', times: 3, trial_days: 0, signup_fee: usd('5.00'), signup_fee_label: '', recurring_amount: usd('99.00') }, money),
    '$99.00/year for 3 payments + Setup fee $5.00',
  );
  assert.equal(termsText({ interval: 'half_yearly', times: 0, trial_days: 0, signup_fee: null, signup_fee_label: '', recurring_amount: usd('1.00') }, money), '$1.00/6 months');
});
