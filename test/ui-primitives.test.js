import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterComboboxOptions,
  buildActiveExpenseFilterChips,
  groupCommandsBySection,
  groupAmortizationByYear,
} from '../src/utils/uiPrimitives.js';

test('filterComboboxOptions filters by label, group, and keywords and appends create option when unmatched', () => {
  const options = [
    { value: 'swiggy', label: 'Swiggy', group: 'Food', keywords: 'delivery lunch' },
    { value: 'zomato', label: 'Zomato', group: 'Food', keywords: 'delivery dinner' },
    { value: 'amazon', label: 'Amazon', group: 'Shopping', keywords: 'ecommerce' },
  ];

  const byLabel = filterComboboxOptions(options, 'swig', { allowCreate: true });
  assert.deepEqual(
    byLabel.matches.map((m) => m.value),
    ['swiggy']
  );
  assert.equal(byLabel.createOption?.label, 'swig');

  const exact = filterComboboxOptions(options, 'Swiggy', { allowCreate: true });
  assert.equal(exact.matches.length, 1);
  assert.equal(exact.createOption, null);

  const byGroup = filterComboboxOptions(options, 'food', { allowCreate: false });
  assert.deepEqual(
    byGroup.matches.map((m) => m.value),
    ['swiggy', 'zomato']
  );
  assert.equal(byGroup.createOption, null);

  const brandNew = filterComboboxOptions(options, 'Blinkit', { allowCreate: true });
  assert.equal(brandNew.matches.length, 0);
  assert.deepEqual(brandNew.createOption, {
    value: 'Blinkit',
    label: 'Blinkit',
    isCreate: true,
  });
});

test('buildActiveExpenseFilterChips derives clean removable chips for all active expense filters', () => {
  const chips = buildActiveExpenseFilterChips({
    search: 'coffee',
    categoryId: 'cat-1',
    merchant: 'Blue Tokai',
    month: '12',
    year: '2026',
    accountId: 'acc-1',
    channel: 'UPI',
    tagId: 'tag-1',
    categories: [{ id: 'cat-1', name: 'Dining' }],
    accounts: [{ id: 'acc-1', name: 'HDFC Savings' }],
    tags: [{ id: 'tag-1', name: 'WorkTrip' }],
    monthOptions: [{ value: '12', label: 'December' }],
    getModeDisplay: (code) => ({ label: code === 'UPI' ? 'UPI' : code }),
  });

  assert.deepEqual(chips, [
    { key: 'search', label: 'Search: "coffee"' },
    { key: 'categoryId', label: 'Category: Dining' },
    { key: 'merchant', label: 'Merchant: Blue Tokai' },
    { key: 'month', label: 'Month: December' },
    { key: 'year', label: 'Year: 2026' },
    { key: 'accountId', label: 'Account: HDFC Savings' },
    { key: 'channel', label: 'Mode: UPI' },
    { key: 'tagId', label: '#WorkTrip' },
  ]);

  const emptyChips = buildActiveExpenseFilterChips({});
  assert.deepEqual(emptyChips, []);
});

test('groupCommandsBySection groups items in first-seen order and preserves flat keyboard indices', () => {
  const grouped = groupCommandsBySection([
    { id: '1', group: 'Quick-Add', label: 'Add ₹350' },
    { id: '2', group: 'Navigate', label: 'Dashboard' },
    { id: '3', group: 'Quick actions', label: 'Export CSV' },
    { id: '4', group: 'Navigate', label: 'Loans' },
  ]);

  assert.equal(grouped.length, 3);
  assert.equal(grouped[0].group, 'Quick-Add');
  assert.equal(grouped[0].items[0].flatIndex, 0);
  assert.equal(grouped[1].group, 'Navigate');
  assert.deepEqual(
    grouped[1].items.map((i) => ({ id: i.id, flatIndex: i.flatIndex })),
    [
      { id: '2', flatIndex: 1 },
      { id: '4', flatIndex: 3 },
    ]
  );
  assert.equal(grouped[2].group, 'Quick actions');
  assert.equal(grouped[2].items[0].flatIndex, 2);
});

test('groupAmortizationByYear groups periods by year with accurate annual rollups', () => {
  const rows = [
    { period: 1, date: '2026-11-05', principal: 10000, interest: 25000, extraPrincipal: 0, emi: 35000, closingBalance: 4990000, status: 'PAID' },
    { period: 2, date: '2026-12-05', principal: 10100, interest: 24900, extraPrincipal: 50000, emi: 35000, closingBalance: 4929900, status: 'PAID' },
    { period: 3, date: '2027-01-05', principal: 10500, interest: 24500, extraPrincipal: 0, emi: 35000, closingBalance: 4919400, status: 'UPCOMING' },
  ];

  const grouped = groupAmortizationByYear(rows);
  assert.equal(grouped.length, 2);
  assert.equal(grouped[0].year, '2026');
  assert.equal(grouped[0].rows.length, 2);
  assert.equal(grouped[0].totalPrincipal, 20100);
  assert.equal(grouped[0].totalInterest, 49900);
  assert.equal(grouped[0].totalExtra, 50000);
  assert.equal(grouped[0].paidCount, 2);
  assert.equal(grouped[0].closingBalance, 4929900);

  assert.equal(grouped[1].year, '2027');
  assert.equal(grouped[1].rows.length, 1);
  assert.equal(grouped[1].paidCount, 0);
  assert.equal(grouped[1].closingBalance, 4919400);
});
