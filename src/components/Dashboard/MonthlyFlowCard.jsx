import { useState } from 'react';
import {
  CheckCircleIcon,
  ExclamationTriangleIcon,
  InformationCircleIcon,
} from '@heroicons/react/24/outline';
import { formatIndianCurrency } from '../../utils/helpers';
import { formatMonthDisplay } from '../../utils/dateWindow.js';
import { computeSafeToSpend } from '../../utils/energyState';
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';
import { useViewNavigate } from '../../hooks/useViewNavigate';
import { useTheme } from '../../context/ThemeContext';

const MonthlyFlowCard = ({ summary }) => {
  const { isClassicLook } = useTheme();
  const navigate = useViewNavigate();
  const [activeSegment, setActiveSegment] = useState(null); // null | 'spent' | 'saved' | 'unspent'

  const safe = computeSafeToSpend(summary);
  const { income, spent, saved, unspent } = safe;
  const animatedDaily = useAnimatedNumber(safe.dailyAllowance);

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
      dot: 'bg-sky-600 dark:bg-sky-400 glass:bg-sky-400',
    },
    saved: {
      label: 'Saved',
      amount: saved,
      pct: savedPct,
      cta: 'View savings log →',
      path: '/expenses',
      dot: 'bg-emerald-600 dark:bg-emerald-400 glass:bg-emerald-400',
    },
    unspent: {
      label: 'Unspent headroom',
      amount: unspent,
      pct: unspentPct,
      cta: 'Review budgets →',
      path: '/budgets',
      dot: 'bg-slate-400 dark:bg-slate-500 glass:bg-white/40',
    },
  };

  const activeInfo = activeSegment ? segmentDetails[activeSegment] : null;

  const pulseTone =
    safe.status === 'thriving'
      ? {
          wrap: 'bg-emerald-50/90 border-emerald-200 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-800/60 dark:text-emerald-200 glass:bg-emerald-400/12 glass:border-emerald-300/25 glass:text-emerald-100',
          icon: CheckCircleIcon,
          iconColor: 'text-emerald-600 dark:text-emerald-400 glass:text-emerald-300',
          statusLabel: 'On track',
        }
      : safe.status === 'tight'
        ? {
            wrap: 'bg-amber-50/90 border-amber-200 text-amber-900 dark:bg-amber-950/40 dark:border-amber-800/60 dark:text-amber-200 glass:bg-amber-400/12 glass:border-amber-300/25 glass:text-amber-100',
            icon: ExclamationTriangleIcon,
            iconColor: 'text-amber-600 dark:text-amber-400 glass:text-amber-300',
            statusLabel: safe.overrun > 0 ? 'Over inflow' : 'Tight pace',
          }
        : {
            wrap: 'bg-slate-50 border-slate-200 text-slate-800 dark:bg-slate-900/50 dark:border-slate-700 dark:text-slate-200 glass:bg-white/[0.06] glass:border-white/15 glass:text-slate-100',
            icon: InformationCircleIcon,
            iconColor: 'text-sky-600 dark:text-sky-400 glass:text-sky-300',
            statusLabel: 'Balanced',
          };

  const StatusIcon = pulseTone.icon;

  const cardInner = (
    <div className={`glass-surface cq-card p-4 sm:p-6 h-full flex flex-col justify-between ${isClassicLook ? 'rounded-xl' : ''}`}>
      <div>
        <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
          <div>
            <h2 className="section-title text-slate-900 dark:text-white glass:text-white">
              Monthly flow
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400 mt-1">
              {summary?.month ? formatMonthDisplay(summary.month) : 'Current month'}
            </p>
          </div>
          <div className="text-right">
            {isClassicLook ? (
              <>
                <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400">
                  Savings rate
                </p>
                <p className="text-xl sm:text-2xl font-bold text-emerald-600 dark:text-emerald-400 glass:text-emerald-300 tabular-nums mt-0.5">
                  {hasIncome ? `${safe.savingsRate.toFixed(1)}%` : '—'}
                </p>
              </>
            ) : (
              <>
                <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400">
                  Total income
                </p>
                <p className="kpi-hero text-slate-900 dark:text-white glass:text-white mt-0.5">
                  {formatIndianCurrency(income)}
                </p>
              </>
            )}
          </div>
        </div>

        {/* Daily Safe-to-Spend Status Strip (icon + label + value — never color alone) */}
        {hasIncome ? (
          <div
            className={`mb-4 px-4 py-3 rounded-lg border flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm ${pulseTone.wrap}`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <StatusIcon className={`h-4 w-4 shrink-0 ${pulseTone.iconColor}`} aria-hidden="true" />
              {safe.overrun > 0 ? (
                <span>
                  <span className="font-medium">{pulseTone.statusLabel}:</span> Over monthly inflow by{' '}
                  <strong className="tabular-nums font-semibold">
                    {formatIndianCurrency(safe.overrun)}
                  </strong>
                </span>
              ) : safe.daysRemaining > 0 ? (
                <span>
                  Safe to spend:{' '}
                  <strong className="tabular-nums font-semibold">
                    {formatIndianCurrency(animatedDaily)} / day
                  </strong>
                </span>
              ) : (
                <span>
                  Month closed with{' '}
                  <strong className="tabular-nums font-semibold">
                    {formatIndianCurrency(unspent)}
                  </strong>{' '}
                  unspent
                </span>
              )}
            </div>
            {safe.daysRemaining > 0 && (
              <span className="text-xs opacity-85 tabular-nums">
                {pulseTone.statusLabel} · {safe.daysRemaining} day{safe.daysRemaining === 1 ? '' : 's'} left
              </span>
            )}
          </div>
        ) : (
          <div className="mb-4 flex items-center gap-2 text-sm text-amber-800 dark:text-amber-200 glass:text-amber-200 bg-amber-50 dark:bg-amber-950/40 glass:bg-amber-400/12 border border-amber-200 dark:border-amber-800/50 glass:border-amber-300/25 px-4 py-3 rounded-lg">
            <ExclamationTriangleIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>No income logged for this month. Add your salary to unlock daily safe-to-spend and full flow.</span>
          </div>
        )}

        {/* Interactive Stacked Flow Scrubber */}
        <div
          className="w-full h-3 rounded-md bg-slate-200 dark:bg-slate-700 glass:bg-white/10 overflow-hidden flex"
          onMouseLeave={() => setActiveSegment(null)}
        >
          <button
            type="button"
            onMouseEnter={() => setActiveSegment('spent')}
            onFocus={() => setActiveSegment('spent')}
            onClick={() => setActiveSegment((cur) => (cur === 'spent' ? null : 'spent'))}
            className="h-full bg-sky-600 dark:bg-sky-500 glass:bg-sky-400 transition-[width,opacity] duration-500 hover:brightness-110 focus:outline-none"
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
            className="h-full bg-emerald-600 dark:bg-emerald-500 glass:bg-emerald-400 transition-[width,opacity] duration-500 hover:brightness-110 focus:outline-none"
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
            className="h-full bg-slate-400 dark:bg-slate-500 glass:bg-white/30 transition-[width,opacity] duration-500 hover:brightness-110 focus:outline-none"
            style={{
              width: `${unspentPct}%`,
              opacity: activeSegment && activeSegment !== 'unspent' ? 0.45 : 1,
            }}
            aria-label={`Unspent ${unspentPct.toFixed(1)}% (${formatIndianCurrency(unspent)})`}
            title={`Unspent ${unspentPct.toFixed(1)}%`}
          />
        </div>

        {/* Interactive Scrubber Readout Strip */}
        {hasIncome && (
          <div className="mt-3 min-h-[2.25rem] px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900/45 glass:bg-white/[0.05] flex flex-wrap items-center justify-between gap-2 text-xs transition-colors">
            {activeInfo ? (
              <>
                <span className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-200 glass:text-white tabular-nums">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${activeInfo.dot}`} />
                  <strong className="font-semibold">{activeInfo.label}:</strong> {formatIndianCurrency(activeInfo.amount)} (
                  {activeInfo.pct.toFixed(1)}% of income)
                </span>
                <button
                  type="button"
                  onClick={() => navigate(activeInfo.path)}
                  className="font-medium text-teal-700 dark:text-sky-400 glass:text-sky-300 hover:underline"
                >
                  {activeInfo.cta}
                </button>
              </>
            ) : (
              <span className="text-slate-500 dark:text-slate-400 glass:text-slate-400">
                Hover or tap any segment above to inspect its share of monthly income
              </span>
            )}
          </div>
        )}
      </div>

      {/* Breakdown row */}
      <div className="cq-flow-grid mt-6 pt-4 border-t border-slate-200 dark:border-slate-700 glass:border-white/10">
        <button
          type="button"
          data-flow-trigger="spent"
          onMouseEnter={() => setActiveSegment('spent')}
          onMouseLeave={() => setActiveSegment(null)}
          onClick={() => navigate('/expenses')}
          className="text-left flex items-center gap-3 rounded-lg px-2 py-2 -mx-2 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700/40 glass:hover:bg-white/[0.07]"
        >
          <span className="w-2.5 h-2.5 rounded-full bg-sky-600 dark:bg-sky-400 glass:bg-sky-400 shrink-0" />
          <div className="min-w-0">
            <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400 tabular-nums">
              Spent {hasIncome ? `· ${spentPct.toFixed(0)}%` : ''}
            </p>
            <p className="text-sm font-semibold text-slate-900 dark:text-white glass:text-white tabular-nums mt-0.5">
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
          className="text-left flex items-center gap-3 rounded-lg px-2 py-2 -mx-2 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700/40 glass:hover:bg-white/[0.07]"
        >
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 dark:bg-emerald-400 glass:bg-emerald-400 shrink-0" />
          <div className="min-w-0">
            <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400 tabular-nums">
              Saved {hasIncome ? `· ${savedPct.toFixed(0)}%` : ''}
            </p>
            <p className="text-sm font-semibold text-slate-900 dark:text-white glass:text-white tabular-nums mt-0.5">
              {formatIndianCurrency(saved)}
            </p>
          </div>
        </button>
        <button
          type="button"
          onMouseEnter={() => setActiveSegment('unspent')}
          onMouseLeave={() => setActiveSegment(null)}
          onClick={() => navigate('/budgets')}
          className="text-left flex items-center gap-3 rounded-lg px-2 py-2 -mx-2 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700/40 glass:hover:bg-white/[0.07]"
        >
          <span className="w-2.5 h-2.5 rounded-full bg-slate-400 dark:bg-slate-500 glass:bg-white/40 shrink-0" />
          <div className="min-w-0">
            <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400 tabular-nums">
              Unspent {hasIncome ? `· ${unspentPct.toFixed(0)}%` : ''}
            </p>
            <p className="text-sm font-semibold text-slate-900 dark:text-white glass:text-white tabular-nums mt-0.5">
              {formatIndianCurrency(unspent)}
            </p>
          </div>
        </button>
      </div>

      {isClassicLook && (
        <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700 glass:border-white/15 flex items-center justify-between">
          <span className="text-sm text-slate-500 dark:text-slate-400 glass:text-slate-300">
            Total income
          </span>
          <span className="text-base sm:text-lg font-bold text-indigo-600 dark:text-indigo-400 glass:text-white tabular-nums">
            {formatIndianCurrency(income)}
          </span>
        </div>
      )}
    </div>
  );

  if (isClassicLook) {
    return (
      <div className="bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 p-[2px] rounded-xl shadow-lg glass:bg-none glass:p-0 glass:shadow-none glass:rounded-2xl h-full">
        {cardInner}
      </div>
    );
  }

  return cardInner;
};

export default MonthlyFlowCard;
