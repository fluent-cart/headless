// Readable status labels and pill tones
import test from 'node:test';
import assert from 'node:assert/strict';
import { statusInfo } from '../../elements/src/elements/status.js';

test('known statuses get a readable label and a tone', () => {
  assert.deepEqual(statusInfo('completed'), { label: 'Completed', tone: 'success' });
  assert.deepEqual(statusInfo('processing'), { label: 'Processing', tone: 'info' });
  assert.deepEqual(statusInfo('refunded'), { label: 'Refunded', tone: 'muted' });
  assert.deepEqual(statusInfo('active'), { label: 'Active', tone: 'success' });
  assert.deepEqual(statusInfo('canceled'), { label: 'Cancelled', tone: 'muted' });
  assert.deepEqual(statusInfo('past_due'), { label: 'Past due', tone: 'danger' });
  assert.deepEqual(statusInfo('on-hold'), { label: 'On hold', tone: 'info' });
});

test('an unknown status falls back to its capitalized raw value, muted', () => {
  assert.deepEqual(statusInfo('awaiting_review'), { label: 'Awaiting review', tone: 'muted' });
  assert.deepEqual(statusInfo(''), { label: '', tone: 'muted' });
});
