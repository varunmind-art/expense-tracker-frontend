import { daysInMonth, parseMonthLabel } from './dateWindow.js';

const MONTH_SHORT_NAMES = Object.freeze([
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
]);

const pad2 = (n) => String(n).padStart(2, '0');

/**
 * Convert "YYYY-MM-DD" to "08 Dec" using pure string/calendar parsing.
 */
export const formatShortDateLabel = (dateKey) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateKey || '').trim());
  if (!match) return '';
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (monthIdx < 0 || monthIdx > 11 || day < 1 || day > 31) return '';
  return `${pad2(day)} ${MONTH_SHORT_NAMES[monthIdx]}`;
};

/**
 * Slice the 90-day runway payload to `horizonDays` (30 | 60 | 90) and derive
 * chart series, milestone summary, and matching crunch dates.
 */
export const buildCashflowHorizonSeries = (runway, horizonDays = 90) => {
  const rawDaily = Array.isArray(runway?.daily) ? runway.daily : [];
  const safeHorizon = Number.isInteger(horizonDays) && horizonDays > 0 ? horizonDays : 90;
  const slice = rawDaily.slice(0, safeHorizon);

  const series = slice.map((item) => ({
    ...item,
    shortDate: formatShortDateLabel(item.date),
  }));

  const dateSet = new Set(series.map((d) => d.date));
  const rawCrunch = Array.isArray(runway?.crunchDates) ? runway.crunchDates : [];
  const crunchDates = rawCrunch.filter((c) => dateSet.has(c.date));

  const existingMilestone = Array.isArray(runway?.horizons)
    ? runway.horizons.find((h) => h.days === safeHorizon)
    : null;

  let milestone = existingMilestone || null;
  if (!milestone && series.length > 0) {
    let totalInflow = 0;
    let totalOutflow = 0;
    let lowestBalance = Number(series[0].projectedBalance || 0);
    let lowestBalanceDate = series[0].date;
    let crunchDateCount = 0;

    for (const row of series) {
      totalInflow += Number(row.inflow || 0);
      totalOutflow += Number(row.outflow || 0);
      const bal = Number(row.projectedBalance || 0);
      if (bal < lowestBalance) {
        lowestBalance = bal;
        lowestBalanceDate = row.date;
      }
      if (row.isCrunchDate) crunchDateCount += 1;
    }

    const last = series[series.length - 1];
    milestone = {
      days: safeHorizon,
      endDate: last.date,
      totalInflow: Number(totalInflow.toFixed(2)),
      totalOutflow: Number(totalOutflow.toFixed(2)),
      netChange: Number((totalInflow - totalOutflow).toFixed(2)),
      endingBalance: Number(last.projectedBalance || 0),
      lowestBalance: Number(lowestBalance.toFixed(2)),
      lowestBalanceDate,
      crunchDateCount,
    };
  }

  const hasNegativeBalance = series.some((d) => Number(d.projectedBalance) < 0);

  return {
    series,
    milestone,
    crunchDates,
    hasNegativeBalance,
  };
};

const CRUNCH_REASON_LABELS = Object.freeze({
  CLUSTERED_OBLIGATIONS: 'Clustered bills',
  HEAVY_OUTFLOW: 'Heavy outflow',
  DEFICIT_BALANCE: 'Cash dip',
});

export const formatCrunchReason = (reason) => {
  if (!reason) return '';
  if (CRUNCH_REASON_LABELS[reason]) return CRUNCH_REASON_LABELS[reason];
  return String(reason)
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
};

export const formatBillUrgencyMeta = (urgency, daysUntilDue = 0) => {
  const days = Number.isFinite(Number(daysUntilDue)) ? Number(daysUntilDue) : 0;
  if (urgency === 'OVERDUE') {
    return {
      label: `${Math.abs(days)}d overdue`,
      tone: 'rose',
    };
  }
  if (urgency === 'DUE_TODAY') {
    return {
      label: 'Due today',
      tone: 'amber',
    };
  }
  if (urgency === 'DUE_SOON') {
    return {
      label: `Due in ${days}d`,
      tone: 'amber',
    };
  }
  return {
    label: `In ${days}d`,
    tone: 'slate',
  };
};

/**
 * Build a Monday-first calendar grid for "YYYY-MM" using pure Date.UTC math.
 */
export const buildCalendarMonthGrid = (
  monthLabel,
  calendarByDate = [],
  todayDateKey = null
) => {
  const parsed = parseMonthLabel(monthLabel);
  if (!parsed) {
    return { year: null, monthIndex: null, cells: [] };
  }

  const { year, monthIndex } = parsed;
  const totalDays = daysInMonth(year, monthIndex);
  const firstWeekday = new Date(Date.UTC(year, monthIndex, 1)).getUTCDay();
  const leadingEmpty = (firstWeekday + 6) % 7;

  const entryMap = new Map();
  if (Array.isArray(calendarByDate)) {
    for (const item of calendarByDate) {
      if (item?.date) entryMap.set(item.date, item);
    }
  }

  const cells = [];
  for (let i = 0; i < leadingEmpty; i += 1) {
    cells.push({ inMonth: false, key: `pad-start-${i}` });
  }

  const monthStr = pad2(monthIndex + 1);
  for (let day = 1; day <= totalDays; day += 1) {
    const dateKey = `${year}-${monthStr}-${pad2(day)}`;
    cells.push({
      key: dateKey,
      dateKey,
      day,
      inMonth: true,
      isToday: Boolean(todayDateKey && dateKey === todayDateKey),
      entry: entryMap.get(dateKey) || null,
    });
  }

  const remainder = cells.length % 7;
  if (remainder !== 0) {
    const trailingEmpty = 7 - remainder;
    for (let i = 0; i < trailingEmpty; i += 1) {
      cells.push({ inMonth: false, key: `pad-end-${i}` });
    }
  }

  return { year, monthIndex, cells };
};

/**
 * Shift a "YYYY-MM" month label by `deltaMonths` using pure Date.UTC math.
 */
export const shiftMonthLabel = (monthLabel, deltaMonths = 0) => {
  const parsed = parseMonthLabel(monthLabel);
  if (!parsed) return String(monthLabel || '');
  const d = new Date(Date.UTC(parsed.year, parsed.monthIndex + Number(deltaMonths || 0), 1));
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}`;
};

const FIELD_LABELS = Object.freeze({
  MERCHANT: 'Merchant',
  NOTE: 'Note',
  ANY: 'Any',
});

const formatCompactInr = (value) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return '';
  return `₹${num.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
};

export const summarizeRuleCondition = (rule) => {
  if (!rule) return '';
  const fieldLabel = FIELD_LABELS[String(rule.matchField || 'MERCHANT').toUpperCase()] || 'Merchant';
  const matchType = String(rule.matchType || 'CONTAINS').toUpperCase();
  const pattern = String(rule.pattern || '').trim();

  let base;
  if (matchType === 'REGEX') {
    base = `${fieldLabel} matches /${pattern}/i`;
  } else if (matchType === 'EXACT') {
    base = `${fieldLabel} equals "${pattern}"`;
  } else {
    base = `${fieldLabel} contains "${pattern}"`;
  }

  const hasMin = rule.minAmount !== null && rule.minAmount !== undefined && rule.minAmount !== '';
  const hasMax = rule.maxAmount !== null && rule.maxAmount !== undefined && rule.maxAmount !== '';

  if (hasMin && hasMax) {
    return `${base} · ${formatCompactInr(rule.minAmount)}–${formatCompactInr(rule.maxAmount)}`;
  }
  if (hasMin) {
    return `${base} · ≥ ${formatCompactInr(rule.minAmount)}`;
  }
  if (hasMax) {
    return `${base} · ≤ ${formatCompactInr(rule.maxAmount)}`;
  }
  return base;
};
