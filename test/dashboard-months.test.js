import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveWindow,
  formatMonthDisplay,
  buildDashboardMonthOptions,
} from '../src/utils/dateWindow.js';
import { computeBudgetProgress } from '../src/utils/budgetProgress.js';

test('resolveWindow resolves explicit YYYY-MM month strings into exact half-open IST month windows', () => {
  const oct = resolveWindow('2026-10', { now: new Date('2026-12-07T10:00:00Z') });
  assert.ok(oct);
  assert.equal(oct.key, '2026-10');
  assert.equal(oct.monthLabel, '2026-10');
  assert.equal(oct.granularity, 'month');
  // 2026-10-01 00:00 IST == 2026-09-30T18:30:00.000Z
  assert.equal(oct.start.toISOString(), '2026-09-30T18:30:00.000Z');
  // 2026-11-01 00:00 IST == 2026-10-31T18:30:00.000Z
  assert.equal(oct.end.toISOString(), '2026-10-31T18:30:00.000Z');
});

test('formatMonthDisplay renders human-readable Month YYYY labels without timezone drift', () => {
  assert.equal(formatMonthDisplay('2026-01'), 'Jan 2026');
  assert.equal(formatMonthDisplay('2026-10'), 'Oct 2026');
  assert.equal(formatMonthDisplay('2026-12'), 'Dec 2026');
  assert.equal(formatMonthDisplay('invalid'), 'invalid');
});

test('buildDashboardMonthOptions deduplicates, sorts newest-first, and excludes This/Last Month from otherMonths', () => {
  const opts = buildDashboardMonthOptions(
    ['2026-08', '2026-12', '2026-10', '2026-11', '2026-10', '2025-12', 'bad-value', '2026-13'],
    { now: new Date('2026-12-07T10:00:00Z') }
  );

  assert.equal(opts.thisMonthLabel, '2026-12');
  assert.equal(opts.lastMonthLabel, '2026-11');
  assert.deepEqual(opts.allMonths, ['2026-12', '2026-11', '2026-10', '2026-08', '2025-12']);
  assert.deepEqual(opts.otherMonths, ['2026-10', '2026-08', '2025-12']);
});

test('computeBudgetProgress evaluates monthly budgets accurately when anchored to a historical selected month', () => {
  const octWindow = resolveWindow('2026-10', { now: new Date('2026-12-07T10:00:00Z') });
  const { rows, summary } = computeBudgetProgress({
    budgets: [
      { id: 'b1', amount: 5000, period: 'MONTHLY', categoryId: 'c1', category: { id: 'c1', name: 'Groceries', icon: '🛒' } },
      { id: 'b2', amount: 2000, period: 'MONTHLY', categoryId: 'c2', category: { id: 'c2', name: 'Fruits', icon: '🍎' } },
    ],
    records: [
      { date: '2026-10-05T10:00:00Z', amount: 3000, type: 'EXPENSE', categoryId: 'c1' },
      { date: '2026-10-20T10:00:00Z', amount: 2500, type: 'EXPENSE', categoryId: 'c2' },
    ],
    availableWindow: octWindow,
    reference: octWindow.start,
  });

  assert.equal(summary.skippedCount, 0);
  assert.equal(rows[0].spent, 3000);
  assert.equal(rows[0].percentage, 60);
  assert.equal(rows[0].periodLabel, '2026-10');
  assert.equal(rows[1].spent, 2500);
  assert.equal(rows[1].overBudget, true);
  assert.equal(rows[1].percentage, 125);
});
