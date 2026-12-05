import { formatIndianCurrency } from '../../utils/helpers';

const MonthlyFlowCard = ({ summary }) => {
  const income = summary?.income || 0;
  const spent = summary?.spent || 0;
  const saved = summary?.saved || 0;
  const unspent = summary?.unspent || 0;

  // Percentages relative to income (guard against divide-by-zero)
  const pctOf = (v) => (income > 0 ? Math.max(0, Math.min(100, (v / income) * 100)) : 0);

  const spentPct = pctOf(spent);
  const savedPct = pctOf(saved);
  const unspentPct = income > 0 ? Math.max(0, 100 - spentPct - savedPct) : 0;

  const hasIncome = income > 0;

  return (
    <div className="bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 p-[2px] rounded-xl shadow-lg glass:bg-none glass:p-0 glass:shadow-none glass:rounded-2xl h-full">
      <div className="glass-surface rounded-xl p-5 glass:p-6 h-full flex flex-col justify-between">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-lg font-semibold text-gray-800 dark:text-white glass:text-white glass-text-shadow">
                Monthly Flow
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400 glass:uppercase glass:tracking-wider glass:font-medium glass:text-glass-on-surface-variant">
                {summary?.month || 'Current month'}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-gray-500 dark:text-gray-400 glass:uppercase glass:tracking-wider glass:font-semibold glass:text-glass-on-surface-variant">
                Savings Rate
              </p>
              <p className="text-xl glass:text-2xl font-bold text-green-600 dark:text-green-400 glass:text-emerald-300 tabular-nums glass-text-shadow">
                {hasIncome ? `${summary.savingsRate.toFixed(1)}%` : '—'}
              </p>
            </div>
          </div>

          {!hasIncome && (
            <div className="mb-4 text-sm text-amber-600 dark:text-amber-400 glass:text-amber-200 bg-amber-50 dark:bg-amber-900/20 glass:bg-amber-400/15 glass:border glass:border-amber-300/25 px-3 py-2 rounded-lg glass:rounded-xl">
              ⚠️ No income logged for this month. Add your salary to see the full flow.
            </div>
          )}

          {/* Stacked bar */}
          <div className="w-full h-4 rounded-full bg-gray-200 dark:bg-gray-700 glass:bg-white/10 glass:ring-1 glass:ring-white/15 overflow-hidden flex">
            <div
              className="h-full bg-blue-500 glass:bg-sky-400 transition-all duration-500"
              style={{ width: `${spentPct}%` }}
              title={`Spent ${spentPct.toFixed(1)}%`}
            />
            <div
              className="h-full bg-green-500 glass:bg-emerald-400 transition-all duration-500"
              style={{ width: `${savedPct}%` }}
              title={`Saved ${savedPct.toFixed(1)}%`}
            />
            <div
              className="h-full bg-gray-400 dark:bg-gray-500 glass:bg-white/30 transition-all duration-500"
              style={{ width: `${unspentPct}%` }}
              title={`Unspent ${unspentPct.toFixed(1)}%`}
            />
          </div>

          {/* Legend */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4">
            <div className="flex items-center gap-2.5 glass:bg-white/[0.06] glass:border glass:border-white/10 glass:rounded-xl glass:px-3 glass:py-2">
              <span className="w-3 h-3 rounded-full bg-blue-500 glass:bg-sky-400 shrink-0" />
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400 glass:font-medium glass:text-glass-on-surface-variant">
                  Spent
                </p>
                <p className="text-sm font-semibold text-gray-800 dark:text-white glass:text-white tabular-nums">
                  {formatIndianCurrency(spent)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 glass:bg-white/[0.06] glass:border glass:border-white/10 glass:rounded-xl glass:px-3 glass:py-2">
              <span className="w-3 h-3 rounded-full bg-green-500 glass:bg-emerald-400 shrink-0" />
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400 glass:font-medium glass:text-glass-on-surface-variant">
                  Saved
                </p>
                <p className="text-sm font-semibold text-gray-800 dark:text-white glass:text-white tabular-nums">
                  {formatIndianCurrency(saved)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 glass:bg-white/[0.06] glass:border glass:border-white/10 glass:rounded-xl glass:px-3 glass:py-2">
              <span className="w-3 h-3 rounded-full bg-gray-400 dark:bg-gray-500 glass:bg-white/40 shrink-0" />
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400 glass:font-medium glass:text-glass-on-surface-variant">
                  Unspent
                </p>
                <p className="text-sm font-semibold text-gray-800 dark:text-white glass:text-white tabular-nums">
                  {formatIndianCurrency(unspent)}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Total income row */}
        <div className="mt-4 pt-4 border-t dark:border-gray-700 glass:border-white/15 flex items-center justify-between">
          <span className="text-sm text-gray-500 dark:text-gray-400 glass:font-medium glass:text-glass-on-surface-variant">
            Total Income
          </span>
          <span className="text-base glass:text-lg font-bold text-indigo-600 dark:text-indigo-400 glass:text-white tabular-nums glass-text-shadow">
            {formatIndianCurrency(income)}
          </span>
        </div>
      </div>
    </div>
  );
};

export default MonthlyFlowCard;
