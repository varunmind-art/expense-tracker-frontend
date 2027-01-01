import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  buildMonthlySpendingSeries,
  resolveFilterForMonth,
} from '../src/utils/monthlySpending.js';

const readSrc = (rel) =>
  readFileSync(new URL(`../src/${rel}`, import.meta.url), 'utf8');

test('buildMonthlySpendingSeries aggregates logged expenses month-on-month in chronological order and ignores SAVINGS', () => {
  const series = buildMonthlySpendingSeries([
    { id: '1', date: '2026-12-05T10:00:00.000Z', amount: '1000.10', type: 'EXPENSE' },
    { id: '2', date: '2026-12-18T10:00:00.000Z', amount: '2500.20', type: 'EXPENSE' },
    { id: '3', date: '2026-12-20T10:00:00.000Z', amount: '50000.00', type: 'SAVINGS' },
    { id: '4', date: '2026-10-12T10:00:00.000Z', amount: '2000.00' }, // legacy missing type -> EXPENSE
    { id: '5', date: '2026-11-02T10:00:00.000Z', amount: '4000.00', type: 'EXPENSE' },
  ]);

  assert.equal(series.isEmpty, false);
  assert.equal(series.monthCount, 3);
  assert.deepEqual(
    series.months.map((m) => ({
      monthKey: m.monthKey,
      shortLabel: m.shortLabel,
      fullLabel: m.fullLabel,
      total: m.total,
      count: m.count,
    })),
    [
      { monthKey: '2026-10', shortLabel: 'Oct', fullLabel: 'Oct 2026', total: 2000, count: 1 },
      { monthKey: '2026-11', shortLabel: 'Nov', fullLabel: 'Nov 2026', total: 4000, count: 1 },
      { monthKey: '2026-12', shortLabel: 'Dec', fullLabel: 'Dec 2026', total: 3500.3, count: 2 },
    ]
  );

  // MoM deltas and percentages
  assert.equal(series.months[0].momDelta, null);
  assert.equal(series.months[0].momPercent, null);
  assert.equal(series.months[1].momDelta, 2000);
  assert.equal(series.months[1].momPercent, 100);
  assert.equal(series.months[2].momDelta, -499.7);
  assert.ok(Math.abs(series.months[2].momPercent - (-12.4925)) < 0.001);

  assert.equal(series.grandTotal, 9500.3);
  assert.equal(series.highestMonth.monthKey, '2026-11');
  assert.equal(series.lowestMonth.monthKey, '2026-10');
  assert.equal(series.latestChange.latestLabel, 'Dec 2026');
  assert.equal(series.latestChange.previousLabel, 'Nov 2026');
});

test('buildMonthlySpendingSeries respects IST (UTC+05:30) month boundaries and includes year suffix across years', () => {
  const series = buildMonthlySpendingSeries([
    // 2025-12-31T20:00:00Z is 2026-01-01 01:30 IST -> belongs to 2026-01
    { id: '1', date: '2025-12-31T20:00:00.000Z', amount: 1200, type: 'EXPENSE' },
    // 2025-12-31T18:00:00Z is 2025-12-31 23:30 IST -> belongs to 2025-12
    { id: '2', date: '2025-12-31T18:00:00.000Z', amount: 800, type: 'EXPENSE' },
  ]);

  assert.equal(series.monthCount, 2);
  assert.deepEqual(
    series.months.map((m) => ({
      monthKey: m.monthKey,
      shortLabel: m.shortLabel,
      total: m.total,
    })),
    [
      { monthKey: '2025-12', shortLabel: "Dec '25", total: 800 },
      { monthKey: '2026-01', shortLabel: "Jan '26", total: 1200 },
    ]
  );
});

test('buildMonthlySpendingSeries handles empty or invalid input cleanly', () => {
  const empty = buildMonthlySpendingSeries([
    { id: '1', date: 'not-a-date', amount: 500, type: 'EXPENSE' },
    { id: '2', date: '2026-12-10', amount: 5000, type: 'SAVINGS' },
  ]);

  assert.equal(empty.isEmpty, true);
  assert.equal(empty.monthCount, 0);
  assert.equal(empty.grandTotal, 0);
  assert.equal(empty.averageMonthly, 0);
  assert.equal(empty.highestMonth, null);
  assert.equal(empty.latestChange, null);
});

test('resolveFilterForMonth maps current/last month back to quick views and older months to YYYY-MM', () => {
  const options = { thisMonthLabel: '2027-01', lastMonthLabel: '2026-12' };
  assert.equal(resolveFilterForMonth('2027-01', options), 'this-month');
  assert.equal(resolveFilterForMonth('2026-12', options), 'last-month');
  assert.equal(resolveFilterForMonth('2026-09', options), '2026-09');
  assert.equal(resolveFilterForMonth('invalid', options), null);
});

test('Dashboard removes SavingsRateRing, Transactions, and Categories cards and wires MonthlySpendingChart', () => {
  const dashboardSrc = readSrc('components/Dashboard/Dashboard.jsx');
  const chartSrc = readSrc('components/Dashboard/MonthlySpendingChart.jsx');

  assert.doesNotMatch(dashboardSrc, /SavingsRateRing/);
  assert.doesNotMatch(dashboardSrc, /Categories used/);
  assert.doesNotMatch(dashboardSrc, />\s*Transactions\s*</);
  assert.doesNotMatch(dashboardSrc, />\s*Categories\s*</);

  assert.match(dashboardSrc, /MonthlySpendingChart/);
  assert.match(dashboardSrc, /handleSelectHistoryMonth/);
  assert.match(dashboardSrc, /handleRetryMonthlyHistory/);

  assert.match(chartSrc, /BarChart/);
  assert.match(chartSrc, /buildMonthlySpendingSeries/);
  assert.match(chartSrc, /Month-on-month spending/);
});
