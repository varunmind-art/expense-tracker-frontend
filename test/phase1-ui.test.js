import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatShortDateLabel,
  buildCashflowHorizonSeries,
  formatCrunchReason,
  formatBillUrgencyMeta,
  buildCalendarMonthGrid,
  shiftMonthLabel,
  summarizeRuleCondition,
} from '../src/utils/phase1.js';

test('formatShortDateLabel formats YYYY-MM-DD cleanly and rejects invalid inputs', () => {
  assert.equal(formatShortDateLabel('2026-12-08'), '08 Dec');
  assert.equal(formatShortDateLabel('2026-01-31'), '31 Jan');
  assert.equal(formatShortDateLabel('bad-date'), '');
  assert.equal(formatShortDateLabel(null), '');
});

test('buildCashflowHorizonSeries slices runway, finds milestone, and filters crunch dates', () => {
  const daily = Array.from({ length: 90 }, (_, idx) => {
    const d = new Date(Date.UTC(2026, 11, 1 + idx));
    const date = d.toISOString().slice(0, 10);
    return {
      date,
      inflow: idx === 0 ? 50000 : 0,
      outflow: idx === 10 || idx === 45 ? 30000 : 0,
      net: idx === 0 ? 50000 : idx === 10 || idx === 45 ? -30000 : 0,
      projectedBalance: idx < 10 ? 50000 : idx < 45 ? 20000 : -10000,
      isCrunchDate: idx === 10 || idx === 45,
    };
  });

  const runway = {
    daily,
    horizons: [
      { days: 30, endingBalance: 20000, lowestBalance: 20000, crunchDateCount: 1 },
      { days: 60, endingBalance: -10000, lowestBalance: -10000, crunchDateCount: 2 },
    ],
    crunchDates: [
      { date: daily[10].date, totalOutflow: 30000, projectedBalance: 20000, reasons: ['HEAVY_OUTFLOW'] },
      { date: daily[45].date, totalOutflow: 30000, projectedBalance: -10000, reasons: ['DEFICIT_BALANCE'] },
    ],
  };

  const h30 = buildCashflowHorizonSeries(runway, 30);
  assert.equal(h30.series.length, 30);
  assert.equal(h30.series[0].shortDate, '01 Dec');
  assert.equal(h30.milestone.days, 30);
  assert.equal(h30.crunchDates.length, 1);
  assert.equal(h30.hasNegativeBalance, false);

  const h60 = buildCashflowHorizonSeries(runway, 60);
  assert.equal(h60.series.length, 60);
  assert.equal(h60.crunchDates.length, 2);
  assert.equal(h60.hasNegativeBalance, true);
});

test('formatCrunchReason and formatBillUrgencyMeta return human labels and tones', () => {
  assert.equal(formatCrunchReason('CLUSTERED_OBLIGATIONS'), 'Clustered bills');
  assert.equal(formatCrunchReason('HEAVY_OUTFLOW'), 'Heavy outflow');
  assert.equal(formatCrunchReason('DEFICIT_BALANCE'), 'Cash dip');

  assert.deepEqual(formatBillUrgencyMeta('OVERDUE', -4), { label: '4d overdue', tone: 'rose' });
  assert.deepEqual(formatBillUrgencyMeta('DUE_TODAY', 0), { label: 'Due today', tone: 'amber' });
  assert.deepEqual(formatBillUrgencyMeta('DUE_SOON', 3), { label: 'Due in 3d', tone: 'amber' });
  assert.deepEqual(formatBillUrgencyMeta('UPCOMING', 12), { label: 'In 12d', tone: 'slate' });
});

test('buildCalendarMonthGrid and shiftMonthLabel produce Monday-first padded grids', () => {
  assert.equal(shiftMonthLabel('2026-12', 1), '2027-01');
  assert.equal(shiftMonthLabel('2026-01', -1), '2025-12');

  // 2026-12-01 is Tuesday -> 1 leading padding cell (Monday) + 31 days + 3 trailing = 35 cells
  const grid = buildCalendarMonthGrid(
    '2026-12',
    [{ date: '2026-12-11', totalAmount: 15000, count: 2, hasAlert: true }],
    '2026-12-08'
  );
  assert.equal(grid.cells.length, 35);
  assert.equal(grid.cells[0].inMonth, false);
  assert.equal(grid.cells[1].dateKey, '2026-12-01');
  assert.equal(grid.cells[8].isToday, true);
  assert.equal(grid.cells[11].dateKey, '2026-12-11');
  assert.equal(grid.cells[11].entry.totalAmount, 15000);
  assert.deepEqual(buildCalendarMonthGrid('invalid').cells, []);
});

test('summarizeRuleCondition formats matchField, matchType, and amount bounds', () => {
  assert.equal(
    summarizeRuleCondition({
      matchField: 'MERCHANT',
      matchType: 'CONTAINS',
      pattern: 'ZOMATO',
    }),
    'Merchant contains "ZOMATO"'
  );
  assert.equal(
    summarizeRuleCondition({
      matchField: 'ANY',
      matchType: 'REGEX',
      pattern: 'swiggy|zomato',
      minAmount: 50,
      maxAmount: 5000,
    }),
    'Any matches /swiggy|zomato/i · ₹50–₹5,000'
  );
  assert.equal(
    summarizeRuleCondition({
      matchField: 'NOTE',
      matchType: 'EXACT',
      pattern: 'EMI',
      minAmount: 10000,
    }),
    'Note equals "EMI" · ≥ ₹10,000'
  );
});
