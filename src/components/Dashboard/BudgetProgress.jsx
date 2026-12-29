import { formatIndianCurrency } from '../../utils/helpers';
import { computeBudgetProgress } from '../../utils/budgetProgress';
import { formatMonthDisplay } from '../../utils/dateWindow.js';

/**
 * P0-6B — rewritten to fix three defects:
 *
 *   1. `b.period` was ignored (no reference to period anywhere in the old file),
 *      so a WEEKLY or YEARLY budget was measured against whatever window the
 *      dashboard had selected.
 *   2. The parent's filter-scoped expense list was summed directly, so under a
 *      week filter a monthly budget was measured against one week and showed
 *      green even when the month was already overspent.
 *   3. The percentage was clamped with Math.min(..., 100), so 100% and 300%
 *      looked identical and overspending was invisible.
 *
 * Budgets are a deliberately INDEPENDENT period widget: a budget carries its own
 * `period`, so it is measured over its own current period rather than the
 * dashboard's selected range, and that period is printed on every row so the
 * scope is never implicit. `window` is the range the parent actually loaded; if
 * it does not fully cover a budget's period the figure is withheld rather than
 * shown as a misleading under-count.
 */
const BudgetProgress = ({ expenses, budgets, window: availableWindow }) => {
  // When the user selects a specific month (This Month, Last Month, or any
  // historical month with data), anchor monthly budgets to that selected month
  // so category spend stacks up against the monthly budget for that period.
  // Weekly/Yearly periods still enforce full coverage so partial ranges never under-count.
  const reference =
    availableWindow?.granularity === 'month' && availableWindow?.start
      ? availableWindow.start
      : undefined;

  const { rows, summary } = computeBudgetProgress({
    budgets,
    records: expenses,
    availableWindow,
    reference,
  });

  const periodSubtitle =
    availableWindow?.granularity === 'month' && availableWindow?.monthLabel
      ? formatMonthDisplay(availableWindow.monthLabel)
      : null;

  if (rows.length === 0) {
    return (
      <div className="glass-surface p-4 sm:p-6">
        <h3 className="section-title text-slate-900 dark:text-white glass:text-white mb-4">
          Budget Progress
        </h3>
        <p className="text-sm text-slate-500 dark:text-slate-400 glass:text-slate-400 text-center py-6">
          No budgets set yet.
        </p>
      </div>
    );
  }

  return (
    <div className="glass-surface p-4 sm:p-6">
      <div className="flex items-baseline justify-between gap-2 mb-4">
        <div className="flex items-baseline gap-2">
          <h3 className="section-title text-slate-900 dark:text-white glass:text-white">
            Budget Progress
          </h3>
          {periodSubtitle && (
            <span className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
              {periodSubtitle}
            </span>
          )}
        </div>
        {summary.totalPercentage !== null && (
          <span
            className={`text-sm font-medium tabular-nums ${
              summary.overBudgetCount > 0
                ? 'text-red-600 dark:text-red-400 glass:text-glass-error'
                : 'text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant'
            }`}
          >
            {Math.round(summary.totalPercentage)}% of budget
            {summary.overBudgetCount > 0 && ` · ${summary.overBudgetCount} over`}
          </span>
        )}
      </div>

      <div className="space-y-3">
        {rows.map((row) => (
          <div key={row.id}>
            <div className="flex justify-between text-sm text-gray-600 dark:text-gray-400 glass:text-glass-on-surface mb-1">
              <span className="font-medium">
                {row.icon} {row.name}
                <span className="ml-2 text-xs text-gray-400 dark:text-gray-500 glass:text-glass-on-surface-variant">
                  {row.period}
                </span>
              </span>
              {row.spent === null ? (
                <span
                  className="text-xs text-gray-400 dark:text-gray-500 glass:text-glass-on-surface-variant"
                  title={`Not comparable with the loaded range${
                    availableWindow ? ` (${availableWindow.label})` : ''
                  }`}
                >
                  — needs {formatMonthDisplay(row.periodLabel)}
                </span>
              ) : (
                <span
                  className={`tabular-nums ${
                    row.overBudget
                      ? 'text-red-600 dark:text-red-400 glass:text-glass-error font-medium'
                      : 'glass:text-white'
                  }`}
                >
                  {formatIndianCurrency(row.spent)} / {formatIndianCurrency(row.budgetAmount)}
                </span>
              )}
            </div>

            <div className="w-full bg-gray-200 dark:bg-gray-700 glass:bg-white/10 rounded-full h-2.5 overflow-hidden">
              <div
                className={`h-2.5 rounded-full transition-[width] duration-500 ${
                  row.overBudget
                    ? 'bg-red-600 glass:bg-rose-400'
                    : row.percentage > 90
                    ? 'bg-red-500 glass:bg-rose-400'
                    : row.percentage > 70
                    ? 'bg-yellow-400 glass:bg-amber-300'
                    : 'bg-green-500 glass:bg-emerald-400'
                }`}
                // Only the drawn bar is capped; the figure below stays accurate.
                style={{ width: `${row.barWidth}%` }}
              />
            </div>

            {row.spent !== null && (
              <div className="flex justify-between text-xs mt-0.5">
                <span className="text-gray-400 dark:text-gray-500 glass:text-glass-on-surface-variant">
                  {formatMonthDisplay(row.periodLabel)}
                </span>
                <span
                  className={`tabular-nums ${
                    row.overBudget
                      ? 'text-red-600 dark:text-red-400 glass:text-glass-error font-medium'
                      : 'text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant'
                  }`}
                >
                  {Math.round(row.percentage)}%
                  {row.overBudget && ` · over by ${formatIndianCurrency(row.spent - row.budgetAmount)}`}
                </span>
              </div>
            )}
          </div>
        ))}
      </div>

      {summary.skippedCount > 0 && (
        <p className="mt-3 text-xs text-gray-400 dark:text-gray-500 glass:text-glass-on-surface-variant">
          {summary.skippedCount} budget{summary.skippedCount === 1 ? '' : 's'} need a wider date range to be
          measured accurately.
        </p>
      )}
    </div>
  );
};

export default BudgetProgress;
