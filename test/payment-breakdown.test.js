import test from 'node:test';
import assert from 'node:assert/strict';
import { computePaymentBreakdown, getChannelMeta } from '../src/utils/paymentBreakdown.js';

const ACCOUNTS = [
  { id: 'acc-hdfc', name: 'HDFC Millennia', type: 'CREDIT_CARD', institution: 'HDFC', last4: '4321' },
  { id: 'acc-sbi', name: 'SBI Savings', type: 'BANK', institution: 'SBI' },
];

const SAMPLE_EXPENSES = [
  { id: '1', amount: 1200.5, paymentChannel: 'UPI', accountId: 'acc-sbi' },
  { id: '2', amount: 800.5, paymentChannel: 'UPI', accountId: 'acc-sbi' },
  { id: '3', amount: 3000, paymentChannel: 'CARD', accountId: 'acc-hdfc' },
  { id: '4', amount: 500, paymentChannel: 'CASH', accountId: null },
  { id: '5', amount: 500, paymentChannel: null, accountId: null },
];

test('computePaymentBreakdown groups by payment channel using exact paise arithmetic', () => {
  const result = computePaymentBreakdown(SAMPLE_EXPENSES, ACCOUNTS, 'channel');

  assert.equal(result.totalAmount, 6001);
  assert.equal(result.totalCount, 5);
  assert.equal(result.taggedCount, 4);
  assert.equal(result.taggedPct, 80);

  // Sorted by spend descending: CARD (3000), UPI (2001), CASH (500), UNSPECIFIED (500)
  assert.equal(result.items[0].key, 'CARD');
  assert.equal(result.items[0].amount, 3000);
  assert.equal(result.items[0].count, 1);

  assert.equal(result.items[1].key, 'UPI');
  assert.equal(result.items[1].amount, 2001);
  assert.equal(result.items[1].count, 2);
  assert.equal(result.items[1].avgTicket, 1000.5);
  assert.equal(result.items[1].maxTicket, 1200.5);

  assert.equal(result.topMethod.key, 'CARD');
  assert.equal(result.mostFrequent.key, 'UPI');
  assert.equal(result.creditCardAmount, 3000);
  assert.ok(result.digitalSharePct > 90);
});

test('computePaymentBreakdown groups by funding account and attaches account metadata', () => {
  const result = computePaymentBreakdown(SAMPLE_EXPENSES, ACCOUNTS, 'account');

  assert.equal(result.items[0].key, 'acc-hdfc');
  assert.equal(result.items[0].label, 'HDFC Millennia');
  assert.match(result.items[0].sublabel, /4321/);
  assert.equal(result.items[0].amount, 3000);

  assert.equal(result.items[1].key, 'acc-sbi');
  assert.equal(result.items[1].label, 'SBI Savings');
  assert.equal(result.items[1].amount, 2001);

  assert.equal(result.items[2].key, 'UNSPECIFIED');
  assert.equal(result.items[2].amount, 1000);
  assert.equal(result.taggedCount, 3);
});

test('computePaymentBreakdown handles empty arrays and unknown channels safely', () => {
  const empty = computePaymentBreakdown([], [], 'channel');
  assert.equal(empty.totalAmount, 0);
  assert.equal(empty.totalCount, 0);
  assert.equal(empty.items.length, 0);
  assert.equal(empty.topMethod, null);
  assert.equal(empty.digitalSharePct, null);

  assert.equal(getChannelMeta('UPI').label, 'UPI');
  assert.equal(getChannelMeta('').label, 'Unspecified');
  assert.equal(getChannelMeta('CRYPTO_UNKNOWN').label, 'Crypto Unknown');
});
