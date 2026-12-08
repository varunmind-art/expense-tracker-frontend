import test from 'node:test';
import assert from 'node:assert/strict';

import {
  computeSplitRemainderPaise,
  extractExpenseTags,
  getWatchlistTone,
  getGoalPacingBadge,
  formatTargetMonth,
} from '../src/utils/phase2.js';
import {
  filterExpenses,
  hasActiveFilters,
} from '../src/utils/expenseFilters.js';

test('computeSplitRemainderPaise detects exact balance, 1-paisa mismatch, and reimbursable shares', () => {
  const balanced = computeSplitRemainderPaise('1500.00', [
    { amount: '900.00', isReimbursable: false },
    { amount: '600.00', isReimbursable: true },
  ]);
  assert.equal(balanced.isBalanced, true);
  assert.equal(balanced.remainingPaise, 0);
  assert.equal(balanced.personalAmount, 900);
  assert.equal(balanced.reimbursableAmount, 600);

  const short = computeSplitRemainderPaise('1000.00', [
    { amount: '500.00', isReimbursable: false },
    { amount: '499.99', isReimbursable: false },
  ]);
  assert.equal(short.isBalanced, false);
  assert.equal(short.remainingPaise, 1);
  assert.equal(short.remainingAmount, 0.01);

  const over = computeSplitRemainderPaise('1000.00', [
    { amount: '700.00', isReimbursable: false },
    { amount: '400.00', isReimbursable: true },
  ]);
  assert.equal(over.isBalanced, false);
  assert.equal(over.remainingPaise, -10000);
});

test('extractExpenseTags flattens join rows cleanly without duplicates', () => {
  const tags = extractExpenseTags({
    tags: [
      { tagId: 't1', tag: { id: 't1', name: 'GoaTrip', color: '#38bdf8' } },
      { tagId: 't2', tag: { id: 't2', name: 'Tax80C' } },
      { tagId: 't1', tag: { id: 't1', name: 'GoaTrip' } },
    ],
  });
  assert.deepEqual(tags, [
    { id: 't1', name: 'GoaTrip', color: '#38bdf8' },
    { id: 't2', name: 'Tax80C', color: '#6366f1' },
  ]);
});

test('getWatchlistTone, getGoalPacingBadge, and formatTargetMonth format UI metadata cleanly', () => {
  assert.equal(getWatchlistTone('EXCEEDED').label, 'Over Cap');
  assert.equal(getWatchlistTone('WARNING').label, 'Near Cap');
  assert.equal(getWatchlistTone('ON_TRACK').label, 'On Track');

  assert.equal(getGoalPacingBadge('COMPLETED').label, 'Completed');
  assert.equal(getGoalPacingBadge('ON_PACE').label, 'On Pace');
  assert.equal(getGoalPacingBadge('BEHIND').label, 'Behind Pace');

  assert.equal(formatTargetMonth('2027-05-01T00:00:00.000Z'), 'May 2027');
  assert.equal(formatTargetMonth(null), 'No deadline');
});

test('filterExpenses and hasActiveFilters support tagId filtering alongside existing filters', () => {
  const expenses = [
    {
      id: 'e1',
      type: 'EXPENSE',
      date: '2026-12-05',
      categoryId: 'c1',
      merchant: 'IndiGo',
      tags: [{ tagId: 't-goa', tag: { id: 't-goa', name: 'GoaTrip' } }],
    },
    {
      id: 'e2',
      type: 'EXPENSE',
      date: '2026-12-06',
      categoryId: 'c1',
      merchant: 'Swiggy',
      tags: [],
    },
  ];

  const filtered = filterExpenses(expenses, { tagId: 't-goa', month: '12' });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, 'e1');

  assert.equal(hasActiveFilters({ tagId: 't-goa' }), true);
  assert.equal(hasActiveFilters({ tagId: '' }), false);
});
