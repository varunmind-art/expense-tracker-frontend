import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveWindow,
  formatMonthDisplay,
  buildDashboardMonthOptions,
} from '../src/utils/dateWindow.js';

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
