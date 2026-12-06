import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getDaysInMonth,
  parseYearMonth,
  computeSafeToSpend,
  resolveEnergyMood,
} from '../src/utils/energyState.js';

test('getDaysInMonth handles leap and non-leap Februaries accurately', () => {
  assert.equal(getDaysInMonth(2024, 1), 29);
  assert.equal(getDaysInMonth(2026, 1), 28);
  assert.equal(getDaysInMonth(2026, 11), 31);
});

test('parseYearMonth validates YYYY-MM strings strictly', () => {
  assert.deepEqual(parseYearMonth('2026-12'), { year: 2026, monthIndex: 11 });
  assert.deepEqual(parseYearMonth('2026-01'), { year: 2026, monthIndex: 0 });
  assert.equal(parseYearMonth('2026-13'), null);
  assert.equal(parseYearMonth('bad'), null);
  assert.equal(parseYearMonth(null), null);
});

test('computeSafeToSpend computes thriving daily allowance on current month', () => {
  const now = new Date(2026, 11, 22); // Dec 22, 2026 -> 10 days left inclusive (22..31)
  const summary = {
    month: '2026-12',
    income: 100000,
    spent: 40000,
    saved: 40000,
    unspent: 20000,
    savingsRate: 40,
  };

  const result = computeSafeToSpend(summary, now);
  assert.equal(result.daysRemaining, 10);
  assert.equal(result.dailyAllowance, 2000);
  assert.equal(result.status, 'thriving');
  assert.equal(result.overrun, 0);
  assert.equal(resolveEnergyMood(summary, now), 'serene');
});

test('computeSafeToSpend reports tight mood and overrun when unspent is negative', () => {
  const now = new Date(2026, 11, 15);
  const summary = {
    month: '2026-12',
    income: 80000,
    spent: 75000,
    saved: 15000,
    unspent: -10000,
    savingsRate: 18.75,
  };

  const result = computeSafeToSpend(summary, now);
  assert.equal(result.dailyAllowance, 0);
  assert.equal(result.overrun, 10000);
  assert.equal(result.status, 'tight');
  assert.equal(resolveEnergyMood(summary, now), 'alert');
});

test('computeSafeToSpend handles past months and missing income safely', () => {
  const now = new Date(2026, 11, 6);
  const past = computeSafeToSpend(
    { month: '2026-11', income: 100000, spent: 60000, saved: 20000, unspent: 20000, savingsRate: 20 },
    now
  );
  assert.equal(past.isPastMonth, true);
  assert.equal(past.daysRemaining, 0);
  assert.equal(past.dailyAllowance, 0);
  assert.equal(past.status, 'steady');

  const noIncome = computeSafeToSpend({ month: '2026-12', income: 0, spent: 5000 }, now);
  assert.equal(noIncome.status, 'no-income');
  assert.equal(resolveEnergyMood({ month: '2026-12', income: 0 }, now), 'neutral');
});
