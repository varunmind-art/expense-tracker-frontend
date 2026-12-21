import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDuplicateChargeKey,
  buildDuplicateChargeKeyFromIds,
  buildDuplicateInspectUrl,
  parseHighlightIds,
  loadDismissedDuplicateKeys,
  saveDismissedDuplicateKeys,
  filterVisibleDuplicateCharges,
} from '../src/utils/duplicateCharges.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test('buildDuplicateChargeKey produces order-independent canonical pair keys and fallback keys', () => {
  const pairA = {
    merchant: 'Rahul Sharma',
    amount: 15000,
    firstExpense: { id: 'exp_2', dateKey: '2026-12-18' },
    secondExpense: { id: 'exp_1', dateKey: '2026-12-20' },
  };
  const pairB = {
    merchant: 'Rahul Sharma',
    amount: 15000,
    firstExpense: { id: 'exp_1', dateKey: '2026-12-18' },
    secondExpense: { id: 'exp_2', dateKey: '2026-12-20' },
  };
  assert.equal(buildDuplicateChargeKey(pairA), 'pair:exp_1|exp_2');
  assert.equal(buildDuplicateChargeKey(pairA), buildDuplicateChargeKey(pairB));
  assert.equal(buildDuplicateChargeKeyFromIds(['exp_2', 'exp_1']), 'pair:exp_1|exp_2');
  assert.equal(buildDuplicateChargeKeyFromIds(['only_one']), '');

  const fallback = buildDuplicateChargeKey({
    merchant: 'Vita Booth',
    amount: 65,
    firstExpense: { dateKey: '2026-12-12' },
    secondExpense: { dateKey: '2026-12-13' },
  });
  assert.equal(fallback, 'fallback:vita booth|65.00|2026-12-12|2026-12-13');
});

test('buildDuplicateInspectUrl encodes merchant search and both highlighted expense IDs', () => {
  const url = buildDuplicateInspectUrl({
    merchant: 'M S RAFFELS HOS',
    firstExpense: { id: 'e101' },
    secondExpense: { id: 'e102' },
  });
  assert.equal(url, '/expenses?search=M+S+RAFFELS+HOS&highlight=e101%2Ce102');

  const parsed = new URL(`http://localhost${url}`);
  assert.equal(parsed.searchParams.get('search'), 'M S RAFFELS HOS');
  assert.deepEqual(
    Array.from(parseHighlightIds(parsed.searchParams.get('highlight'))),
    ['e101', 'e102']
  );
});

test('dismissed duplicate persistence filters out dismissed pairs per user', () => {
  const store = new Map();
  const mockStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, v),
  };

  const dups = [
    {
      merchant: 'Rahul Sharma',
      amount: 15000,
      firstExpense: { id: 'e1' },
      secondExpense: { id: 'e2' },
    },
    {
      merchant: 'Vita Booth Sect',
      amount: 65,
      firstExpense: { id: 'e3' },
      secondExpense: { id: 'e4' },
    },
  ];

  const key0 = buildDuplicateChargeKey(dups[0]);
  saveDismissedDuplicateKeys('user-a', new Set([key0]), mockStorage);

  const loadedA = loadDismissedDuplicateKeys('user-a', mockStorage);
  const loadedB = loadDismissedDuplicateKeys('user-b', mockStorage);

  assert.equal(filterVisibleDuplicateCharges(dups, loadedA).length, 1);
  assert.equal(filterVisibleDuplicateCharges(dups, loadedA)[0].merchant, 'Vita Booth Sect');
  assert.equal(filterVisibleDuplicateCharges(dups, loadedB).length, 2);
});

test('BillCalendarPage, SubscriptionRadarWidget, ExpenseList, and index.css wire dismiss and highlight cleanly', () => {
  const billsSrc = fs.readFileSync(
    path.resolve(__dirname, '../src/components/Bills/BillCalendarPage.jsx'),
    'utf8'
  );
  const widgetSrc = fs.readFileSync(
    path.resolve(__dirname, '../src/components/Dashboard/SubscriptionRadarWidget.jsx'),
    'utf8'
  );
  const expensesSrc = fs.readFileSync(
    path.resolve(__dirname, '../src/components/Expenses/ExpenseList.jsx'),
    'utf8'
  );
  const cssSrc = fs.readFileSync(
    path.resolve(__dirname, '../src/index.css'),
    'utf8'
  );

  assert.match(billsSrc, /handleDismissDuplicate/);
  assert.match(billsSrc, /buildDuplicateInspectUrl/);
  assert.match(billsSrc, /Dismiss/);
  assert.match(widgetSrc, /filterVisibleDuplicateCharges/);
  assert.match(widgetSrc, /buildDuplicateInspectUrl/);
  assert.match(expensesSrc, /searchParams\.get\('search'\)/);
  assert.match(expensesSrc, /searchParams\.get\('highlight'\)/);
  assert.match(expensesSrc, /expense-row-highlighted/);
  assert.match(expensesSrc, /handleDismissInspectedDuplicate/);
  assert.match(expensesSrc, /Dismiss duplicate/);
  assert.match(cssSrc, /\.expense-row-highlighted/);
});
