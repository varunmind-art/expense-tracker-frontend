import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getPendingSourceMeta,
  getPendingSourceCounts,
  inferPendingDefaults,
} from '../src/utils/pendingSources.js';

test('getPendingSourceMeta returns clean labels for all supported bank & payment sources', () => {
  assert.equal(getPendingSourceMeta('GMAIL_YESBANK').label, 'YES BANK');
  assert.equal(getPendingSourceMeta('GMAIL_ICICI').label, 'ICICI Bank');
  assert.equal(getPendingSourceMeta('GMAIL_AMAZONPAY').label, 'Amazon Pay');
  assert.equal(getPendingSourceMeta('GMAIL_HDFC').label, 'HDFC Bank');
  assert.equal(getPendingSourceMeta('GMAIL_AXIS').label, 'Axis Bank');
  assert.equal(getPendingSourceMeta('GMAIL_SBI').label, 'SBI');
  assert.equal(getPendingSourceMeta('GMAIL_UNIONBANK').label, 'Union Bank');
  assert.equal(getPendingSourceMeta('GMAIL_BANK').label, 'Bank Alert');
  assert.equal(getPendingSourceMeta('GMAIL_KOTAK').label, 'Kotak');
});

test('getPendingSourceCounts aggregates and sorts counts descending', () => {
  const counts = getPendingSourceCounts([
    { source: 'GMAIL_ICICI' },
    { source: 'GMAIL_AMAZONPAY' },
    { source: 'GMAIL_ICICI' },
    { source: 'GMAIL_YESBANK' },
  ]);

  assert.deepEqual(
    counts.map((c) => [c.source, c.label, c.count]),
    [
      ['GMAIL_ICICI', 'ICICI Bank', 2],
      ['GMAIL_AMAZONPAY', 'Amazon Pay', 1],
      ['GMAIL_YESBANK', 'YES BANK', 1],
    ]
  );
});

test('inferPendingDefaults maps BANK_TRANSFER, WALLET, exact last4, and unique 3-digit suffix accounts', () => {
  const accounts = [
    { id: 'acc-icici-cc', name: 'ICICI Amazon Pay Card', last4: '1006' },
    { id: 'acc-icici-sb', name: 'ICICI Savings', last4: '6243' },
    { id: 'acc-hdfc-cc', name: 'Swiggy HDFC', last4: '9183' },
  ];

  const items = [
    {
      id: 'p1',
      source: 'GMAIL_ICICI',
      note: 'Transaction alert for your ICICI Bank Credit Card · Card ••1006 · CARD',
    },
    {
      id: 'p2',
      source: 'GMAIL_ICICI',
      note: 'NEFT transaction through ICICI Bank iMobile. · Acct ••243 · BANK_TRANSFER · Ref IN123',
    },
    {
      id: 'p3',
      source: 'GMAIL_AMAZONPAY',
      note: 'Rs 406.00 was paid on Amazon.in · WALLET',
    },
    {
      id: 'p4',
      source: 'GMAIL_AMAZONPAY',
      note: 'Your payment to Zomato was successful',
    },
  ];

  const { modeMap, accountMap } = inferPendingDefaults(items, accounts, []);

  assert.equal(modeMap.p1, 'CARD');
  assert.equal(accountMap.p1, 'acc-icici-cc');

  assert.equal(modeMap.p2, 'BANK_TRANSFER');
  assert.equal(accountMap.p2, 'acc-icici-sb');

  assert.equal(modeMap.p3, 'WALLET');
  assert.equal(modeMap.p4, 'WALLET');
});
