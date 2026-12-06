import { useEffect, useState } from 'react';
import api from '../../api/client';
import toast from 'react-hot-toast';
import { formatIndianCurrency } from '../../utils/helpers';
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';
import { BUTTON, CARD, INPUT, LABEL, formatDate, formatMonths, formatPercent } from '../../utils/loans';

const Stat = ({ label, value, tone = '' }) => (
  <div>
    <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">{label}</p>
    <p className={`text-lg font-bold tabular-nums ${tone || 'text-gray-800 dark:text-white glass:text-white'}`}>{value}</p>
  </div>
);

/**
 * Prepayment and interest-rate simulator.
 *
 * Everything shown here is computed by the backend and nothing is persisted:
 * the simulator never mutates the loan.
 */
const PayoffSimulator = ({ loan, summary, onRecord }) => {
  const [extraAmount, setExtraAmount] = useState('');
  const [monthlyExtra, setMonthlyExtra] = useState('');
  const [keepEmi, setKeepEmi] = useState(true);
  const [newRate, setNewRate] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const outstanding = summary?.outstandingPrincipal || 0;
  const sliderMax = Math.max(10000, Math.round((outstanding * 0.5) / 1000) * 1000);

  const extra = parseFloat(extraAmount);
  const monthly = parseFloat(monthlyExtra);
  const rate = parseFloat(newRate);

  const hasExtra = Number.isFinite(extra) && extra > 0;
  const hasMonthly = Number.isFinite(monthly) && monthly > 0;
  const hasRate = Number.isFinite(rate) && rate >= 0;
  const canSimulate = hasExtra || hasMonthly || hasRate;

  // Nothing is reset synchronously when the inputs are cleared: the results are
  // simply not rendered unless the inputs can produce them.
  useEffect(() => {
    if (!canSimulate) return undefined;

    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const body = {
          extraAmount: hasExtra ? extra : 0,
          monthlyExtra: hasMonthly ? monthly : 0,
          keepEmi,
        };
        if (hasRate) body.newRate = rate;

        const res = await api.post(`/loans/${loan.id}/simulate`, body);
        if (!cancelled) setResult(res.data);
      } catch (error) {
        if (!cancelled) {
          setResult(null);
          toast.error(error.response?.data?.error || 'Simulation failed');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [canSimulate, hasExtra, hasMonthly, hasRate, extra, monthly, rate, keepEmi, loan.id]);

  const prepayment = result?.prepayment;
  const rateChange = result?.rateChange;
  const animatedInterestSaved = useAnimatedNumber(prepayment?.interestSaved || 0);
  const baselineMonths = Number(prepayment?.baseline?.months || 0);
  const scenarioMonths = Number(prepayment?.scenario?.months || 0);
  const scenarioBarPct =
    baselineMonths > 0 ? Math.max(4, Math.min(100, (scenarioMonths / baselineMonths) * 100)) : 100;

  return (
    <div className="space-y-4">
      <div className={CARD}>
        <h2 className="text-lg font-semibold text-gray-800 dark:text-white mb-1">
          Prepayment simulator
        </h2>
        <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
          Nothing here changes your loan. It projects what an extra payment would
          save from today onwards.
        </p>

        <div className="mb-4">
          <label className={LABEL} htmlFor="sim-extra">
            One-time prepayment (₹)
          </label>
          <input
            id="sim-extra"
            type="number"
            step="1000"
            min="0"
            value={extraAmount}
            onChange={(event) => setExtraAmount(event.target.value)}
            className={INPUT}
            placeholder="e.g. 200000"
          />
          <input
            type="range"
            min="0"
            max={sliderMax}
            step="1000"
            value={Number.isFinite(parseFloat(extraAmount)) ? parseFloat(extraAmount) : 0}
            onChange={(event) => setExtraAmount(event.target.value)}
            className="w-full mt-2 accent-blue-600"
            aria-label="Prepayment amount slider"
          />
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Outstanding is {formatIndianCurrency(outstanding)} · drag up to{' '}
            {formatIndianCurrency(sliderMax)}
          </p>
        </div>

        <div className="mb-4">
          <label className={LABEL} htmlFor="sim-monthly">
            Extra every month (₹)
          </label>
          <input
            id="sim-monthly"
            type="number"
            step="500"
            min="0"
            value={monthlyExtra}
            onChange={(event) => setMonthlyExtra(event.target.value)}
            className={INPUT}
            placeholder="e.g. 5000"
          />
        </div>

        <div className="mb-4">
          <span className={LABEL}>If I prepay, I want to</span>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setKeepEmi(true)}
              className={`px-3 py-2 rounded-lg glass:rounded-xl text-sm font-medium transition ${
                keepEmi
                  ? 'bg-blue-600 text-white glass:bg-white glass:text-[#2f3131]'
                  : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 glass:bg-white/10 glass:text-white/80 glass:border glass:border-white/15 glass:hover:bg-white/20'
              }`}
            >
              Reduce my tenure (keep the EMI)
            </button>
            <button
              type="button"
              onClick={() => setKeepEmi(false)}
              className={`px-3 py-2 rounded-lg glass:rounded-xl text-sm font-medium transition ${
                !keepEmi
                  ? 'bg-blue-600 text-white glass:bg-white glass:text-[#2f3131]'
                  : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 glass:bg-white/10 glass:text-white/80 glass:border glass:border-white/15 glass:hover:bg-white/20'
              }`}
            >
              Reduce my EMI
            </button>
          </div>
        </div>

        <div>
          <label className={LABEL} htmlFor="sim-rate">
            What if my interest rate changed to (% per year)
          </label>
          <input
            id="sim-rate"
            type="number"
            step="0.05"
            min="0"
            max="100"
            value={newRate}
            onChange={(event) => setNewRate(event.target.value)}
            className={INPUT}
            placeholder={`current ${formatPercent(summary?.interestRate)}`}
          />
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            A rate change only re-prices the periods you have not paid yet.
          </p>
        </div>
      </div>

      {loading && (
        <div className={`${CARD} energy-shimmer`}>
          <p className="text-sm text-gray-500 dark:text-gray-400 glass:text-glass-on-surface">
            Simulating payoff trajectory…
          </p>
        </div>
      )}

      {!loading && prepayment && (hasExtra || hasMonthly) && (
        <div className={`${CARD} spring-pop`}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h3 className="text-lg font-semibold text-gray-800 dark:text-white glass:text-white">
              Prepayment result
            </h3>
            {(prepayment.interestSaved > 0 || prepayment.monthsSaved > 0) && (
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200 glass:bg-emerald-400/20 glass:text-emerald-200 glass:border glass:border-emerald-300/35 tabular-nums">
                Save {formatIndianCurrency(animatedInterestSaved)}
                {prepayment.monthsSaved > 0 ? ` · finish ${formatMonths(prepayment.monthsSaved)} sooner` : ''}
              </span>
            )}
          </div>

          {/* Visual Timeline Comparison Bar */}
          {baselineMonths > 0 && (
            <div className="mb-5 p-3.5 rounded-xl bg-gray-50 dark:bg-gray-700/40 glass:bg-white/[0.06] glass:border glass:border-white/15 space-y-2.5">
              <div>
                <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mb-1 tabular-nums">
                  <span>Current path</span>
                  <span>
                    {formatMonths(baselineMonths)} · payoff {formatDate(prepayment.baseline.payoffDate)}
                  </span>
                </div>
                <div className="w-full h-3 rounded-full bg-gray-200 dark:bg-gray-600 glass:bg-white/15 overflow-hidden">
                  <div className="h-full w-full rounded-full bg-gray-400 dark:bg-gray-500 glass:bg-white/35" />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-xs font-medium text-emerald-700 dark:text-emerald-300 glass:text-emerald-200 mb-1 tabular-nums">
                  <span>With prepayment</span>
                  <span>
                    {formatMonths(scenarioMonths)} · payoff {formatDate(prepayment.newPayoffDate)}
                  </span>
                </div>
                <div className="w-full h-3 rounded-full bg-gray-200 dark:bg-gray-600 glass:bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-500 glass:bg-gradient-to-r glass:from-sky-400 glass:to-emerald-400 transition-[width] duration-500"
                    style={{ width: `${scenarioBarPct}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-4">
            <Stat
              label="Interest saved"
              value={formatIndianCurrency(animatedInterestSaved)}
              tone="text-green-600 dark:text-green-400 glass:text-emerald-300"
            />
            <Stat label="Tenure reduced" value={formatMonths(prepayment.monthsSaved)} />
            <Stat label="New payoff date" value={formatDate(prepayment.newPayoffDate)} />
            <Stat label="EMI after" value={formatIndianCurrency(prepayment.emiAfter)} />
            <Stat label="Current payoff" value={formatDate(prepayment.baseline.payoffDate)} />
            <Stat
              label="Interest before / after"
              value={`${formatIndianCurrency(prepayment.baseline.totalInterest)} → ${formatIndianCurrency(prepayment.scenario.totalInterest)}`}
            />
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full text-sm tabular-nums">
              <thead className="glass-table-head text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant">
                <tr>
                  <th className="px-3 py-2 text-left font-medium">Scenario</th>
                  <th className="px-3 py-2 text-right font-medium">Months left</th>
                  <th className="px-3 py-2 text-right font-medium">Total interest</th>
                  <th className="px-3 py-2 text-right font-medium">Payoff</th>
                </tr>
              </thead>
              <tbody className="glass-table-body">
                <tr>
                  <td className="px-3 py-2 text-gray-700 dark:text-gray-200 glass:text-glass-on-surface">Do nothing</td>
                  <td className="px-3 py-2 text-right">{prepayment.baseline.months}</td>
                  <td className="px-3 py-2 text-right">
                    {formatIndianCurrency(prepayment.baseline.totalInterest)}
                  </td>
                  <td className="px-3 py-2 text-right">
                    {formatDate(prepayment.baseline.payoffDate)}
                  </td>
                </tr>
                <tr className="bg-green-50 dark:bg-green-900/20 glass:bg-emerald-400/15">
                  <td className="px-3 py-2 font-medium text-green-900 dark:text-green-200 glass:text-emerald-200">
                    With prepayment
                  </td>
                  <td className="px-3 py-2 text-right glass:text-white">{prepayment.scenario.months}</td>
                  <td className="px-3 py-2 text-right glass:text-white">
                    {formatIndianCurrency(prepayment.scenario.totalInterest)}
                  </td>
                  <td className="px-3 py-2 text-right glass:text-white">
                    {formatDate(prepayment.scenario.payoffDate)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {onRecord && parseFloat(extraAmount) > 0 && (
            <button
              type="button"
              onClick={() => onRecord({ mode: 'PREPAYMENT', amount: String(extraAmount) })}
              className={`${BUTTON.primary} mt-4`}
            >
              Record this prepayment
            </button>
          )}
        </div>
      )}

      {!loading && rateChange && hasRate && (
        <div className={CARD}>
          <h3 className="text-lg font-semibold text-gray-800 dark:text-white mb-1">
            If the rate became {formatPercent(rateChange.newRatePercent)}
          </h3>
          <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
            Changes from period {rateChange.changedFrom}. The{' '}
            {rateChange.unaffectedPeriods} period(s) before that are already
            recorded history and are untouched.
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <Stat
              label="Extra interest"
              value={formatIndianCurrency(rateChange.totalInterestDelta)}
              tone={
                rateChange.totalInterestDelta > 0
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-green-600 dark:text-green-400'
              }
            />
            <Stat
              label="Tenure change"
              value={
                rateChange.monthsDelta === 0
                  ? 'No change'
                  : `${rateChange.monthsDelta > 0 ? '+' : ''}${rateChange.monthsDelta} months`
              }
            />
            <Stat label="New payoff date" value={formatDate(rateChange.newPayoffDate)} />
            <Stat
              label="Balance at change"
              value={formatIndianCurrency(rateChange.balanceAtChange)}
            />
            <Stat
              label={`EMI to keep the same term`}
              value={formatIndianCurrency(rateChange.emiForSameTenure)}
            />
            <Stat label="Total interest (lifetime)" value={formatIndianCurrency(rateChange.newTotalInterest)} />
          </div>
        </div>
      )}
    </div>
  );
};

export default PayoffSimulator;
