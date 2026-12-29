import { useMemo } from 'react';
import { BellAlertIcon } from '@heroicons/react/24/outline';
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
      className="glass-surface p-4 sm:p-6 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2">
          <BellAlertIcon
            className="h-5 w-5 text-teal-600 dark:text-sky-400 glass:text-sky-300 mt-0.5 shrink-0"
            aria-hidden="true"
          />
          <div>
            <h2 className="section-title text-slate-900 dark:text-white glass:text-white">
              Subscription &amp; Anomaly Radar
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400 mt-0.5">
              Auto-detected recurring charges, silent price hikes (&gt;10%), and 48h duplicates
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate('/bills?tab=radar')}
          className="px-3 py-1.5 text-xs glass-btn-ghost"
        >
          Open Radar →
        </button>
      </div>

      {/* Unified hairline tonal metric strip */}
      <div className="rounded-lg overflow-hidden bg-slate-200/80 dark:bg-slate-700/70 glass:bg-white/10 grid grid-cols-2 md:grid-cols-4 gap-px border border-slate-200/80 dark:border-slate-700/70 glass:border-white/10">
        <div className="bg-slate-50 dark:bg-slate-900/70 glass:bg-[#111a2e] p-3">
          <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400">
            Est. monthly subscriptions
          </p>
          <p className="text-base font-semibold text-slate-900 dark:text-white glass:text-white tabular-nums mt-1">
            {formatIndianCurrency(summary.estimatedMonthlySpend)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400 tabular-nums mt-0.5">
            {summary.detectedCount} detected ({summary.unregisteredCount} untracked)
          </p>
        </div>

        <div className="bg-slate-50 dark:bg-slate-900/70 glass:bg-[#111a2e] p-3">
          <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400">
            Untracked recurring
          </p>
          <p className="text-base font-semibold text-teal-700 dark:text-sky-400 glass:text-sky-300 tabular-nums mt-1">
            {summary.unregisteredCount}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400 tabular-nums mt-0.5">
            {formatIndianCurrency(summary.unregisteredMonthlySpend)} / mo
          </p>
        </div>

        <div className="bg-slate-50 dark:bg-slate-900/70 glass:bg-[#111a2e] p-3">
          <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400">
            Price hikes (&gt;10%)
          </p>
          <p
            className={`text-base font-semibold tabular-nums mt-1 ${
              summary.priceHikeCount > 0
                ? 'text-amber-700 dark:text-amber-400 glass:text-amber-300'
                : 'text-slate-900 dark:text-white glass:text-white'
            }`}
          >
            {summary.priceHikeCount}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400 mt-0.5">
            {summary.priceHikeCount > 0 ? 'Review renewals' : 'No silent hikes'}
          </p>
        </div>

        <div className="bg-slate-50 dark:bg-slate-900/70 glass:bg-[#111a2e] p-3">
          <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400">
            Duplicate charges (48h)
          </p>
          <p
            className={`text-base font-semibold tabular-nums mt-1 ${
              duplicateChargeCount > 0
                ? 'text-rose-600 dark:text-rose-400 glass:text-rose-300'
                : 'text-slate-900 dark:text-white glass:text-white'
            }`}
          >
            {duplicateChargeCount}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400 mt-0.5">
            Last {radar.duplicateLookbackDays || 30} days
          </p>
        </div>
      </div>

      {hasFindings ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {priceHikes.slice(0, 2).map((hike) => (
            <div
              key={`hike-${hike.merchant}`}
              className="glass-subcard px-4 py-3 flex items-center justify-between gap-3 border-l-2 border-l-amber-500"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 dark:text-white glass:text-white truncate">
                  Price hike · {hike.merchant}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400 tabular-nums mt-0.5">
                  {formatIndianCurrency(hike.previousAmount)} → {formatIndianCurrency(hike.latestAmount)}
                </p>
              </div>
              <span className="px-2 py-0.5 text-xs font-semibold rounded-md bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200 glass:bg-amber-400/20 glass:text-amber-200 tabular-nums shrink-0">
                +{hike.increasePct}%
              </span>
            </div>
          ))}

          {visibleDuplicates.slice(0, 2).map((dup, idx) => (
            <button
              type="button"
              key={buildDuplicateChargeKey(dup) || `dup-${dup.merchant}-${idx}`}
              onClick={() => navigate(buildDuplicateInspectUrl(dup))}
              className="w-full text-left glass-subcard px-4 py-3 flex items-center justify-between gap-3 border-l-2 border-l-rose-500 hover:bg-slate-100 dark:hover:bg-slate-800/80 glass:hover:bg-white/10 transition-colors"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 dark:text-white glass:text-white truncate">
                  Possible duplicate · {dup.merchant}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400 tabular-nums mt-0.5">
                  {dup.hoursApart}h apart ({formatShortDateLabel(dup.secondExpense?.dateKey)})
                </p>
              </div>
              <span className="text-xs font-semibold text-rose-600 dark:text-rose-400 glass:text-rose-300 tabular-nums shrink-0">
                {formatIndianCurrency(dup.amount)}
              </span>
            </button>
          ))}

          {priceHikes.length === 0 &&
            visibleDuplicates.length === 0 &&
            unregisteredSubscriptions.slice(0, 2).map((sub) => (
              <div
                key={`unreg-${sub.merchant}`}
                className="glass-subcard px-4 py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white glass:text-white truncate">
                    Untracked {sub.cadence.toLowerCase()} · {sub.merchant}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400 tabular-nums mt-0.5">
                    Next expected {formatShortDateLabel(sub.nextExpectedDate)}
                  </p>
                </div>
                <span className="text-xs font-semibold text-slate-900 dark:text-white glass:text-white tabular-nums shrink-0">
                  {formatIndianCurrency(sub.latestAmount)}
                </span>
              </div>
            ))}
        </div>
      ) : (
        <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400">
          No recurring anomalies or silent subscription hikes detected in the last {radar.lookbackDays} days.
        </p>
      )}
    </section>
  );
};

export default SubscriptionRadarWidget;
