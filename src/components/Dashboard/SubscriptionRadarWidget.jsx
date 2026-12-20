import { useMemo } from 'react';
import { SparklesIcon } from '@heroicons/react/24/outline';
import { formatIndianCurrency } from '../../utils/helpers';
import { formatShortDateLabel } from '../../utils/phase1';
import { useViewNavigate } from '../../hooks/useViewNavigate';
import { useAuth } from '../../context/AuthContext';
import {
  buildDuplicateChargeKey,
  buildDuplicateInspectUrl,
  filterVisibleDuplicateCharges,
  loadDismissedDuplicateKeys,
} from '../../utils/duplicateCharges';

const SubscriptionRadarWidget = ({ radar }) => {
  const navigate = useViewNavigate();
  const { user } = useAuth();

  const visibleDuplicates = useMemo(() => {
    const dismissed = loadDismissedDuplicateKeys(user?.id);
    return filterVisibleDuplicateCharges(radar?.duplicateCharges || [], dismissed);
  }, [radar?.duplicateCharges, user?.id]);

  if (!radar || !radar.summary) {
    return null;
  }

  const { summary, priceHikes = [], unregisteredSubscriptions = [] } = radar;
  const duplicateChargeCount = visibleDuplicates.length;

  const hasFindings =
    summary.detectedCount > 0 ||
    summary.priceHikeCount > 0 ||
    duplicateChargeCount > 0;

  return (
    <section
      aria-label="Subscription and Anomaly Radar"
      className="glass-surface p-5 glass:p-6 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <SparklesIcon
            className="h-5 w-5 text-indigo-500 dark:text-indigo-400 glass:text-violet-300"
            aria-hidden="true"
          />
          <div>
            <h2 className="section-title text-gray-800 dark:text-white glass:text-white glass-text-shadow">
              Subscription &amp; Anomaly Radar
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
              Auto-detected recurring charges, silent price hikes (&gt;10%), and 48h duplicates
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate('/bills?tab=radar')}
          className="px-3.5 py-1.5 text-xs font-medium glass-btn-ghost"
        >
          Open Radar →
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="glass-subcard p-3">
          <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
            Est. monthly subscriptions
          </p>
          <p className="text-base font-bold text-gray-900 dark:text-white glass:text-white tabular-nums mt-0.5">
            {formatIndianCurrency(summary.estimatedMonthlySpend)}
          </p>
          <p className="text-[11px] text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant tabular-nums">
            {summary.detectedCount} detected ({summary.unregisteredCount} untracked)
          </p>
        </div>

        <div className="glass-subcard p-3">
          <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
            Untracked recurring
          </p>
          <p className="text-base font-bold text-indigo-600 dark:text-indigo-400 glass:text-sky-300 tabular-nums mt-0.5">
            {summary.unregisteredCount}
          </p>
          <p className="text-[11px] text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant tabular-nums">
            {formatIndianCurrency(summary.unregisteredMonthlySpend)} / mo
          </p>
        </div>

        <div className="glass-subcard p-3">
          <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
            Price hikes (&gt;10%)
          </p>
          <p
            className={`text-base font-bold tabular-nums mt-0.5 ${
              summary.priceHikeCount > 0
                ? 'text-amber-600 dark:text-amber-400 glass:text-amber-300'
                : 'text-gray-900 dark:text-white glass:text-white'
            }`}
          >
            {summary.priceHikeCount}
          </p>
          <p className="text-[11px] text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
            {summary.priceHikeCount > 0 ? 'Review renewals' : 'No silent hikes'}
          </p>
        </div>

        <div className="glass-subcard p-3">
          <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
            Duplicate charges (48h)
          </p>
          <p
            className={`text-base font-bold tabular-nums mt-0.5 ${
              duplicateChargeCount > 0
                ? 'text-rose-600 dark:text-rose-400 glass:text-rose-300'
                : 'text-gray-900 dark:text-white glass:text-white'
            }`}
          >
            {duplicateChargeCount}
          </p>
          <p className="text-[11px] text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
            Last {radar.duplicateLookbackDays || 30} days
          </p>
        </div>
      </div>

      {hasFindings ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {priceHikes.slice(0, 2).map((hike) => (
            <div
              key={`hike-${hike.merchant}`}
              className="glass-subcard px-3.5 py-2.5 flex items-center justify-between gap-3 border border-amber-200/80 dark:border-amber-700/40 glass:border-amber-300/25"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-gray-900 dark:text-white glass:text-white truncate">
                  Price hike · {hike.merchant}
                </p>
                <p className="text-[11px] text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant tabular-nums">
                  {formatIndianCurrency(hike.previousAmount)} → {formatIndianCurrency(hike.latestAmount)}
                </p>
              </div>
              <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200 glass:bg-amber-400/20 glass:text-amber-200 tabular-nums shrink-0">
                +{hike.increasePct}%
              </span>
            </div>
          ))}

          {visibleDuplicates.slice(0, 2).map((dup, idx) => (
            <button
              type="button"
              key={buildDuplicateChargeKey(dup) || `dup-${dup.merchant}-${idx}`}
              onClick={() => navigate(buildDuplicateInspectUrl(dup))}
              className="w-full text-left glass-subcard px-3.5 py-2.5 flex items-center justify-between gap-3 border border-rose-200/80 dark:border-rose-700/40 glass:border-rose-300/25 hover:border-rose-400/70 transition"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-gray-900 dark:text-white glass:text-white truncate">
                  Possible duplicate · {dup.merchant}
                </p>
                <p className="text-[11px] text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant tabular-nums">
                  {dup.hoursApart}h apart ({formatShortDateLabel(dup.secondExpense?.dateKey)})
                </p>
              </div>
              <span className="text-xs font-bold text-rose-600 dark:text-rose-400 glass:text-rose-300 tabular-nums shrink-0">
                {formatIndianCurrency(dup.amount)}
              </span>
            </button>
          ))}

          {priceHikes.length === 0 &&
            visibleDuplicates.length === 0 &&
            unregisteredSubscriptions.slice(0, 2).map((sub) => (
              <div
                key={`unreg-${sub.merchant}`}
                className="glass-subcard px-3.5 py-2.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-gray-900 dark:text-white glass:text-white truncate">
                    Untracked {sub.cadence.toLowerCase()} · {sub.merchant}
                  </p>
                  <p className="text-[11px] text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant tabular-nums">
                    Next expected {formatShortDateLabel(sub.nextExpectedDate)}
                  </p>
                </div>
                <span className="text-xs font-bold text-gray-900 dark:text-white glass:text-white tabular-nums shrink-0">
                  {formatIndianCurrency(sub.latestAmount)}
                </span>
              </div>
            ))}
        </div>
      ) : (
        <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
          No recurring anomalies or silent subscription hikes detected in the last {radar.lookbackDays} days.
        </p>
      )}
    </section>
  );
};

export default SubscriptionRadarWidget;
