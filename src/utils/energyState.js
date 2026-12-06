/**
 * Financial energy & daily safe-to-spend calculations.
 *
 * Pure client-side helpers derived strictly from the existing /dashboard/summary
 * payload — zero backend schema changes required.
 */

export function getDaysInMonth(year, monthIndexZeroBased) {
  return new Date(year, monthIndexZeroBased + 1, 0).getDate();
}

/**
 * Parse a YYYY-MM string (e.g. "2026-12") into { year, monthIndex } or null.
 */
export function parseYearMonth(monthStr) {
  if (typeof monthStr !== 'string') return null;
  const match = /^(\d{4})-(\d{2})$/.exec(monthStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return null;
  }
  return { year, monthIndex: month - 1 };
}

/**
 * Compute daily safe-to-spend headroom for the active dashboard summary.
 */
export function computeSafeToSpend(summary, now = new Date()) {
  const income = Number(summary?.income || 0);
  const spent = Number(summary?.spent || 0);
  const saved = Number(summary?.saved || 0);
  const unspent = Number(summary?.unspent ?? income - spent - saved);
  const savingsRate = income > 0 ? Number(summary?.savingsRate ?? (saved / income) * 100) : 0;

  const parsed = parseYearMonth(summary?.month);
  const refYear = parsed ? parsed.year : now.getFullYear();
  const refMonth = parsed ? parsed.monthIndex : now.getMonth();
  const daysInMonth = getDaysInMonth(refYear, refMonth);

  const isCurrentMonth =
    refYear === now.getFullYear() && refMonth === now.getMonth();
  const isPastMonth =
    refYear < now.getFullYear() ||
    (refYear === now.getFullYear() && refMonth < now.getMonth());

  // Inclusive of today so on the last day of the month there is 1 day remaining.
  const daysRemaining = isPastMonth
    ? 0
    : isCurrentMonth
      ? Math.max(1, daysInMonth - now.getDate() + 1)
      : daysInMonth;

  const dailyAllowance =
    income > 0 && daysRemaining > 0 ? Math.max(0, unspent / daysRemaining) : 0;

  let status = 'no-income';
  if (income > 0) {
    if (unspent < 0 || savingsRate < 10) {
      status = 'tight';
    } else if (savingsRate >= 30) {
      status = 'thriving';
    } else {
      status = 'steady';
    }
  }

  return {
    income,
    spent,
    saved,
    unspent,
    savingsRate,
    daysInMonth,
    daysRemaining,
    isCurrentMonth,
    isPastMonth,
    dailyAllowance,
    overrun: unspent < 0 ? Math.abs(unspent) : 0,
    status,
  };
}

/**
 * Resolve ambient backdrop mood for the Living Energy Canvas.
 * Returns: 'serene' | 'balanced' | 'alert' | 'neutral'
 */
export function resolveEnergyMood(summary, now = new Date()) {
  if (!summary) return 'neutral';
  const { status } = computeSafeToSpend(summary, now);
  if (status === 'thriving') return 'serene';
  if (status === 'steady') return 'balanced';
  if (status === 'tight') return 'alert';
  return 'neutral';
}
