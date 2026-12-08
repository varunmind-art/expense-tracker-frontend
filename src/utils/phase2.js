/**
 * Pure, timezone-invariant UI helpers for Phase 2:
 * Transaction Splits, Custom Tags, Watchlists, Rollover Budgets & Goals.
 */

const toPaise = (value) => {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
};

/**
 * Computes integer-paise balance and personal vs reimbursable split totals.
 *
 * @param {number|string} expenseAmount
 * @param {Array<{amount?:number|string, isReimbursable?:boolean}>} rows
 */
export function computeSplitRemainderPaise(expenseAmount, rows = []) {
  const totalPaise = Math.max(0, toPaise(expenseAmount));
  let assignedPaise = 0;
  let personalPaise = 0;
  let reimbursablePaise = 0;

  for (const row of rows || []) {
    if (!row) continue;
    const paise = Math.max(0, toPaise(row.amount));
    assignedPaise += paise;
    if (row.isReimbursable) {
      reimbursablePaise += paise;
    } else {
      personalPaise += paise;
    }
  }

  const remainingPaise = totalPaise - assignedPaise;
  return {
    totalPaise,
    assignedPaise,
    remainingPaise,
    isBalanced: totalPaise > 0 && remainingPaise === 0,
    personalPaise,
    reimbursablePaise,
    personalAmount: Number((personalPaise / 100).toFixed(2)),
    reimbursableAmount: Number((reimbursablePaise / 100).toFixed(2)),
    remainingAmount: Number((remainingPaise / 100).toFixed(2)),
  };
}

/**
 * Normalises `expense.tags` (Prisma join rows `{ tag: { id, name, color } }`
 * or flat `{ id, name, color }`) into a flat array of tag objects.
 */
export function extractExpenseTags(expense) {
  if (!expense || !Array.isArray(expense.tags)) return [];
  const seen = new Set();
  const out = [];
  for (const entry of expense.tags) {
    const tag = entry?.tag || entry;
    if (!tag || !tag.id || seen.has(tag.id)) continue;
    seen.add(tag.id);
    out.push({
      id: tag.id,
      name: tag.name || '',
      color: tag.color || '#6366f1',
    });
  }
  return out;
}

/**
 * Maps Watchlist status into label + theme-aware badge & bar classes.
 */
export function getWatchlistTone(status) {
  switch (status) {
    case 'EXCEEDED':
      return {
        label: 'Over Cap',
        badge:
          'bg-rose-100 text-rose-700 dark:bg-rose-900/60 dark:text-rose-200 glass:bg-rose-500/20 glass:text-rose-200 glass:border glass:border-rose-400/30',
        bar: 'bg-rose-500',
      };
    case 'WARNING':
      return {
        label: 'Near Cap',
        badge:
          'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200 glass:bg-amber-400/20 glass:text-amber-200 glass:border glass:border-amber-300/30',
        bar: 'bg-amber-500',
      };
    default:
      return {
        label: 'On Track',
        badge:
          'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-200 glass:bg-emerald-400/20 glass:text-emerald-200 glass:border glass:border-emerald-300/30',
        bar: 'bg-emerald-500',
      };
  }
}

/**
 * Maps Goal pacing status into label + styling.
 */
export function getGoalPacingBadge(pacingStatus) {
  switch (pacingStatus) {
    case 'COMPLETED':
      return {
        label: 'Completed',
        classes:
          'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-200 glass:bg-emerald-400/20 glass:text-emerald-200 glass:border glass:border-emerald-300/30',
      };
    case 'ON_PACE':
      return {
        label: 'On Pace',
        classes:
          'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-200 glass:bg-emerald-400/20 glass:text-emerald-200 glass:border glass:border-emerald-300/30',
      };
    case 'ON_TRACK':
      return {
        label: 'Contributing',
        classes:
          'bg-sky-100 text-sky-700 dark:bg-sky-900/60 dark:text-sky-200 glass:bg-sky-400/20 glass:text-sky-200 glass:border glass:border-sky-300/30',
      };
    case 'BEHIND':
      return {
        label: 'Behind Pace',
        classes:
          'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200 glass:bg-amber-400/20 glass:text-amber-200 glass:border glass:border-amber-300/30',
      };
    default:
      return {
        label: 'Flexible',
        classes:
          'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-200 glass:bg-white/10 glass:text-white/80 glass:border glass:border-white/20',
      };
  }
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Timezone-safe target month formatter from ISO string or Date (`May 2027`).
 */
export function formatTargetMonth(dateInput) {
  if (!dateInput) return 'No deadline';
  const raw = typeof dateInput === 'string' ? dateInput.trim() : '';
  const iso = /^(\d{4})-(\d{2})/.exec(raw);
  if (iso) {
    const year = Number(iso[1]);
    const mIdx = Number(iso[2]) - 1;
    if (mIdx >= 0 && mIdx < 12) return `${MONTH_NAMES[mIdx]} ${year}`;
  }
  const parsed = new Date(dateInput);
  if (Number.isNaN(parsed.getTime())) return 'No deadline';
  // Shift to IST (UTC+05:30) and read UTC getters so host TZ cannot drift the month
  const ist = new Date(parsed.getTime() + 330 * 60 * 1000);
  return `${MONTH_NAMES[ist.getUTCMonth()]} ${ist.getUTCFullYear()}`;
}
