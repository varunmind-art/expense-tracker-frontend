import { useState } from 'react';
import { formatIndianCurrency } from '../../utils/helpers';
import { formatMonthDisplay } from '../../utils/dateWindow.js';
import { computeSafeToSpend } from '../../utils/energyState';
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';
import { useViewNavigate } from '../../hooks/useViewNavigate';

const MonthlyFlowCard = ({ summary }) => {
  const navigate = useViewNavigate();
  const [activeSegment, setActiveSegment] = useState(null); // null | 'spent' | 'saved' | 'unspent'

  const safe = computeSafeToSpend(summary);
  const { income, spent, saved, unspent } = safe;
  const animatedDaily = useAnimatedNumber(safe.dailyAllowance);

  // Percentages relative to income (guard against divide-by-zero)
  const pctOf = (v) => (income > 0 ? Math.max(0, Math.min(100, (v / income) * 100)) : 0);

  const spentPct = pctOf(spent);
  const savedPct = pctOf(saved);
  const unspentPct = income > 0 ? Math.max(0, 100 - spentPct - savedPct) : 0;

  const hasIncome = income > 0;

  const segmentDetails = {
    spent: {
      label: 'Spent',
      amount: spent,
      pct: spentPct,
      cta: 'Inspect expenses →',
      path: '/expenses',
      dot: 'bg-blue-500 glass:bg-sky-400',
    },
    saved: {
      label: 'Saved',
      amount: saved,
      pct: savedPct,
      cta: 'View savings log →',
      path: '/expenses',
      dot: 'bg-green-500 glass:bg-emerald-400',
    },
    unspent: {
      label: 'Unspent headroom',
      amount: unspent,
      pct: unspentPct,
      cta: 'Review budgets →',
      path: '/budgets',
      dot: 'bg-gray-400 dark:bg-gray-500 glass:bg-white/40',
    },
  };

  const activeInfo = activeSegment ? segmentDetails[activeSegment] : null;

  const pulseTone =
    safe.status === 'thriving'
      ? {
          wrap: 'bg-emerald-50 border-emerald-200/80 text-emerald-900 dark:bg-emerald-900/20 dark:border-emerald-700/40 dark:text-emerald-200 glass:bg-emerald-400/15 glass:border-emerald-300/30 glass:text-emerald-100',
          dot: 'bg-emerald-500 glass:bg-emerald-300',
        }
      : safe.status === 'tight'
        ? {
            wrap: 'bg-amber-50 border-amber-200/80 text-amber-900 dark:bg-amber-900/20 dark:border-amber-700/40 dark:text-amber-200 glass:bg-amber-400/15 glass:border-amber-300/30 glass:text-amber-100',
            dot: 'bg-amber-500 glass:bg-amber-300',
          }
        : {
            wrap: 'bg-blue-50 border-blue-200/80 text-blue-900 dark:bg-blue-900/20 dark:border-blue-700/40 dark:text-blue-200 glass:bg-sky-400/15 glass:border-sky-300/30 glass:text-sky-100',
            dot: 'bg-blue-500 glass:bg-sky-300',
          };

  return (
    <div className="bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 p-[2px] rounded-xl shadow-lg glass:bg-none glass:p-0 glass:shadow-none glass:rounded-2xl h-full">
      <div className="glass-surface cq-card rounded-xl p-5 glass:p-6 h-full flex flex-col justify-between">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="section-title text-gray-800 dark:text-white glass:text-white glass-text-shadow">
                Monthly flow
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400 glass:font-medium glass:text-glass-on-surface-variant">
                {summary?.month ? formatMonthDisplay(summary.month) : 'Current month'}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-gray-500 dark:text-gray-400 glass:font-medium glass:text-glass-on-surface-variant">
                Savings rate
              </p>
              <p className="text-xl glass:text-2xl font-bold text-green-600 dark:text-green-400 glass:text-emerald-300 tabular-nums glass-text-shadow">
                {hasIncome ? `${safe.savingsRate.toFixed(1)}%` : '—'}
              </p>
            </div>
          </div>

          {/* Daily Safe-to-Spend Hero Pulse */}
          {hasIncome ? (
            <div
              className={`mb-4 px-3.5 py-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm ${pulseTone.wrap}`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${pulseTone.dot}`} />
                {safe.overrun > 0 ? (
                  <span>
                    Over monthly inflow by{' '}
                    <strong className="tabular-nums font-bold">
                      {formatIndianCurrency(safe.overrun)}
                    </strong>
                  </span>
                ) : safe.daysRemaining > 0 ? (
                  <span>
                    Safe to spend:{' '}
                    <strong className="tabular-nums font-bold">
                      {formatIndianCurrency(animatedDaily)} / day
                    </strong>
                  </span>
                ) : (
                  <span>
                    Month closed with{' '}
                    <strong className="tabular-nums font-bold">
                      {formatIndianCurrency(unspent)}
                    </strong>{' '}
                    unspent
                  </span>
                )}
              </div>
              {safe.daysRemaining > 0 && (
                <span className="text-xs opacity-80 tabular-nums">
                  {safe.daysRemaining} day{safe.daysRemaining === 1 ? '' : 's'} left
                </span>
              )}
            </div>
          ) : (
            <div className="mb-4 text-sm text-amber-600 dark:text-amber-400 glass:text-amber-200 bg-amber-50 dark:bg-amber-900/20 glass:bg-amber-400/15 glass:border glass:border-amber-300/25 px-3 py-2 rounded-lg glass:rounded-xl">
              ⚠️ No income logged for this month. Add your salary to unlock daily safe-to-spend & full flow.
            </div>
          )}

          {/* Interactive Stacked Flow Scrubber */}
          <div
            className="w-full h-4 rounded-full bg-gray-200 dark:bg-gray-700 glass:bg-white/10 glass:ring-1 glass:ring-white/15 overflow-hidden flex"
            onMouseLeave={() => setActiveSegment(null)}
          >
            <button
              type="button"
              onMouseEnter={() => setActiveSegment('spent')}
              onFocus={() => setActiveSegment('spent')}
              onClick={() => setActiveSegment((cur) => (cur === 'spent' ? null : 'spent'))}
              className="h-full bg-blue-500 glass:bg-sky-400 transition-[width,opacity] duration-500 hover:brightness-110 focus:outline-none"
              style={{
                width: `${spentPct}%`,
                opacity: activeSegment && activeSegment !== 'spent' ? 0.45 : 1,
              }}
              aria-label={`Spent ${spentPct.toFixed(1)}% (${formatIndianCurrency(spent)})`}
              title={`Spent ${spentPct.toFixed(1)}%`}
            />
            <button
              type="button"
              onMouseEnter={() => setActiveSegment('saved')}
              onFocus={() => setActiveSegment('saved')}
              onClick={() => setActiveSegment((cur) => (cur === 'saved' ? null : 'saved'))}
              className="h-full bg-green-500 glass:bg-emerald-400 transition-[width,opacity] duration-500 hover:brightness-110 focus:outline-none"
              style={{
                width: `${savedPct}%`,
                opacity: activeSegment && activeSegment !== 'saved' ? 0.45 : 1,
              }}
              aria-label={`Saved ${savedPct.toFixed(1)}% (${formatIndianCurrency(saved)})`}
              title={`Saved ${savedPct.toFixed(1)}%`}
            />
            <button
              type="button"
              onMouseEnter={() => setActiveSegment('unspent')}
              onFocus={() => setActiveSegment('unspent')}
              onClick={() => setActiveSegment((cur) => (cur === 'unspent' ? null : 'unspent'))}
              className="h-full bg-gray-400 dark:bg-gray-500 glass:bg-white/30 transition-[width,opacity] duration-500 hover:brightness-110 focus:outline-none"
              style={{
                width: `${unspentPct}%`,
                opacity: activeSegment && activeSegment !== 'unspent' ? 0.45 : 1,
              }}
              aria-label={`Unspent ${unspentPct.toFixed(1)}% (${formatIndianCurrency(unspent)})`}
              title={`Unspent ${unspentPct.toFixed(1)}%`}
            />
          </div>

          {/* Interactive Scrubber Readout Strip — always mounted with fixed min-height to prevent layout shift */}
          {hasIncome && (
            <div className="mt-2.5 min-h-[2.25rem] px-3 py-1.5 rounded-xl bg-gray-50/90 dark:bg-gray-700/40 glass:bg-white/[0.07] glass:border glass:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs transition-colors">
              {activeInfo ? (
                <>
                  <span className="inline-flex items-center gap-2 text-gray-700 dark:text-gray-200 glass:text-white tabular-nums">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${activeInfo.dot}`} />
                    <strong>{activeInfo.label}:</strong> {formatIndianCurrency(activeInfo.amount)} (
                    {activeInfo.pct.toFixed(1)}% of income)
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate(activeInfo.path)}
                    className="font-medium text-blue-600 dark:text-blue-400 glass:text-glass-secondary hover:underline"
                  >
                    {activeInfo.cta}
                  </button>
                </>
              ) : (
                <span className="text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                  Hover or tap any segment below to inspect its share of income
                </span>
              )}
            </div>
          )}

          {/* Legend — clean spacing with pure CSS :has() cross-card spotlighting */}
          <div className="cq-flow-grid mt-4">
            <button
              type="button"
              data-flow-trigger="spent"
              onMouseEnter={() => setActiveSegment('spent')}
              onMouseLeave={() => setActiveSegment(null)}
              onClick={() => navigate('/expenses')}
              className="text-left flex items-center gap-2.5 rounded-xl px-2.5 py-2 -mx-2.5 transition-colors hover:bg-gray-50 dark:hover:bg-gray-700/40 glass:hover:bg-white/10"
            >
              <span className="w-3 h-3 rounded-full bg-blue-500 glass:bg-sky-400 shrink-0" />
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400 glass:font-medium glass:text-glass-on-surface-variant">
                  Spent {hasIncome ? `· ${spentPct.toFixed(0)}%` : ''}
                </p>
                <p className="text-sm font-semibold text-gray-800 dark:text-white glass:text-white tabular-nums">
                  {formatIndianCurrency(spent)}
                </p>
              </div>
            </button>
            <button
              type="button"
              data-flow-trigger="saved"
              onMouseEnter={() => setActiveSegment('saved')}
              onMouseLeave={() => setActiveSegment(null)}
              onClick={() => navigate('/expenses')}
              className="text-left flex items-center gap-2.5 rounded-xl px-2.5 py-2 -mx-2.5 transition-colors hover:bg-gray-50 dark:hover:bg-gray-700/40 glass:hover:bg-white/10"
            >
              <span className="w-3 h-3 rounded-full bg-green-500 glass:bg-emerald-400 shrink-0" />
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400 glass:font-medium glass:text-glass-on-surface-variant">
                  Saved {hasIncome ? `· ${savedPct.toFixed(0)}%` : ''}
                </p>
                <p className="text-sm font-semibold text-gray-800 dark:text-white glass:text-white tabular-nums">
                  {formatIndianCurrency(saved)}
                </p>
              </div>
            </button>
            <button
              type="button"
              onMouseEnter={() => setActiveSegment('unspent')}
              onMouseLeave={() => setActiveSegment(null)}
              onClick={() => navigate('/budgets')}
              className="text-left flex items-center gap-2.5 rounded-xl px-2.5 py-2 -mx-2.5 transition-colors hover:bg-gray-50 dark:hover:bg-gray-700/40 glass:hover:bg-white/10"
            >
              <span className="w-3 h-3 rounded-full bg-gray-400 dark:bg-gray-500 glass:bg-white/40 shrink-0" />
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400 glass:font-medium glass:text-glass-on-surface-variant">
                  Unspent {hasIncome ? `· ${unspentPct.toFixed(0)}%` : ''}
                </p>
                <p className="text-sm font-semibold text-gray-800 dark:text-white glass:text-white tabular-nums">
                  {formatIndianCurrency(unspent)}
                </p>
              </div>
            </button>
          </div>
        </div>

        {/* Total income row */}
        <div className="mt-4 pt-4 border-t dark:border-gray-700 glass:border-white/15 flex items-center justify-between">
          <span className="text-sm text-gray-500 dark:text-gray-400 glass:font-medium glass:text-glass-on-surface-variant">
            Total income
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
