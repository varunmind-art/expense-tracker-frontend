import {
  APP_UTC_OFFSET_MINUTES,
  appLocalMonthLabel,
  formatMonthDisplay,
  parseMonthLabel,
} from './dateWindow.js';

const MONTH_SHORT_NAMES = Object.freeze([
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
]);

const toPaise = (value) => {
  const amount = Number(value);
  return Number.isFinite(amount) ? Math.round(amount * 100) : 0;
};

/** Legacy rows without `type` count as expenses; SAVINGS rows never count as spending. */
const isExpenseEntry = (entry) => ((entry && entry.type) || 'EXPENSE') === 'EXPENSE';

/**
 * Aggregate all logged EXPENSE transactions into a chronological month-on-month
 * total spending series using the application timezone (IST, UTC+05:30).
 *
 * Only months with at least one logged expense are included, sorted oldest -> newest.
 */
export const buildMonthlySpendingSeries = (
  expenses = [],
  { offsetMinutes = APP_UTC_OFFSET_MINUTES } = {}
) => {
  const buckets = new Map();

  for (const exp of expenses || []) {
    if (!exp || !isExpenseEntry(exp)) continue;
    const rawDate = exp.date ? new Date(exp.date) : null;
    if (!rawDate || Number.isNaN(rawDate.getTime())) continue;

    const monthKey = appLocalMonthLabel(rawDate, offsetMinutes);
    const current = buckets.get(monthKey) || { paise: 0, count: 0 };
    current.paise += toPaise(exp.amount);
    current.count += 1;
    buckets.set(monthKey, current);
  }

  const sortedKeys = [...buckets.keys()].sort();
  const years = new Set(
    sortedKeys
      .map((key) => parseMonthLabel(key)?.year)
      .filter((year) => Number.isInteger(year))
  );
  const spansMultipleYears = years.size > 1;

  const months = sortedKeys.map((monthKey, idx) => {
    const parsed = parseMonthLabel(monthKey);
    const bucket = buckets.get(monthKey);
    const total = bucket.paise / 100;
    const prevBucket = idx > 0 ? buckets.get(sortedKeys[idx - 1]) : null;
    const momDeltaPaise = prevBucket ? bucket.paise - prevBucket.paise : null;
    const momDelta = momDeltaPaise !== null ? momDeltaPaise / 100 : null;
    const momPercent =
      prevBucket && prevBucket.paise > 0
        ? ((bucket.paise - prevBucket.paise) / prevBucket.paise) * 100
        : null;

    const shortMonth = parsed ? MONTH_SHORT_NAMES[parsed.monthIndex] : monthKey;
    const shortLabel =
      parsed && spansMultipleYears
        ? `${shortMonth} '${String(parsed.year).slice(-2)}`
        : shortMonth;

    return {
      monthKey,
      shortLabel,
      fullLabel: formatMonthDisplay(monthKey),
      total,
      count: bucket.count,
      momDelta,
      momPercent,
      _paise: bucket.paise,
    };
  });

  const grandTotalPaise = months.reduce((sum, m) => sum + m._paise, 0);
  const averagePaise = months.length > 0 ? Math.round(grandTotalPaise / months.length) : 0;

  let highest = null;
  let lowest = null;
  for (const item of months) {
    if (!highest || item._paise > highest._paise) highest = item;
    if (!lowest || item._paise < lowest._paise) lowest = item;
  }

  const latest = months.length >= 2 ? months[months.length - 1] : null;
  const previous = months.length >= 2 ? months[months.length - 2] : null;
  const latestChange =
    latest && previous
      ? {
          delta: latest.momDelta,
          percent: latest.momPercent,
          latestLabel: latest.fullLabel,
          previousLabel: previous.fullLabel,
        }
      : null;

  return {
    months: months.map((item) => ({
      monthKey: item.monthKey,
      shortLabel: item.shortLabel,
      fullLabel: item.fullLabel,
      total: item.total,
      count: item.count,
      momDelta: item.momDelta,
      momPercent: item.momPercent,
    })),
    monthCount: months.length,
    grandTotal: grandTotalPaise / 100,
    averageMonthly: averagePaise / 100,
    highestMonth: highest
      ? { monthKey: highest.monthKey, fullLabel: highest.fullLabel, total: highest.total }
      : null,
    lowestMonth: lowest
      ? { monthKey: lowest.monthKey, fullLabel: lowest.fullLabel, total: lowest.total }
      : null,
    latestChange,
    isEmpty: months.length === 0,
  };
};

/**
 * Resolve a clicked YYYY-MM bar to the Dashboard's filter value so the period
 * dropdown stays in sync with Quick Views ("this-month" / "last-month").
 */
export const resolveFilterForMonth = (monthKey, monthOptions = {}) => {
  if (!parseMonthLabel(monthKey)) return null;
  if (monthKey === monthOptions.thisMonthLabel) return 'this-month';
  if (monthKey === monthOptions.lastMonthLabel) return 'last-month';
  return monthKey;
};
