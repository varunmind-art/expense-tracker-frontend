import { useState, useEffect } from 'react';
import api from '../../api/client';
import { formatIndianCurrency } from '../../utils/helpers';
import { useTheme } from '../../context/ThemeContext';
import MerchantTransactionsDrawer from '../Merchants/MerchantTransactionsDrawer';

const TrendIcon = ({ trend }) => {
  if (trend === 'up') {
    return (
      <span
        className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 glass:bg-rose-400/15 glass:text-rose-200"
        title="Increased vs previous month"
      >
        ▲ Up
      </span>
    );
  }
  if (trend === 'down') {
    return (
      <span
        className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 glass:bg-emerald-400/15 glass:text-emerald-200"
        title="Decreased vs previous month"
      >
        ▼ Down
      </span>
    );
  }
  if (trend === 'new') {
    return (
      <span
        className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300 glass:bg-sky-400/15 glass:text-sky-200"
        title="New this month"
      >
        New
      </span>
    );
  }
  return (
    <span className="text-slate-400 dark:text-slate-500 text-xs" title="Same as previous month">
      —
    </span>
  );
};

const TopMerchants = ({ month = null }) => {
  const { isClassicLook } = useTheme();
  const [merchants, setMerchants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedMerchant, setSelectedMerchant] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const params = month ? { month } : {};
    api
      .get('/merchants/stats', { params })
      .then((res) => {
        if (!cancelled) setMerchants((res.data?.merchants || []).slice(0, 5));
      })
      .catch(() => {
        if (!cancelled) setMerchants([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [month]);

  const monthLabel = month
    ? new Date(month + '-01').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
    : 'This Month';

  if (loading) {
    return (
      <div className="glass-surface p-4 sm:p-6 text-center text-sm text-slate-500 dark:text-slate-400 glass:text-slate-400">
        Loading merchants...
      </div>
    );
  }

  if (merchants.length === 0) {
    return (
      <div className="glass-surface p-4 sm:p-6">
        <h3 className="section-title text-slate-900 dark:text-white glass:text-white mb-4">
          Top Merchants ({monthLabel})
        </h3>
        <p className="text-sm text-slate-500 dark:text-slate-400 glass:text-slate-400 text-center py-6">
          No merchant data for {monthLabel}. Add a merchant to your next expense to see insights here.
        </p>
      </div>
    );
  }

  const topAmount = Math.max(...merchants.map((m) => m.monthSpent), 1);

  return (
    <>
      <div className="glass-surface p-4 sm:p-6">
        <div className="flex items-baseline justify-between gap-2 mb-4">
          <h3 className="section-title text-slate-900 dark:text-white glass:text-white">
            Top Merchants ({monthLabel})
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400">
            Click to expand
          </span>
        </div>
        <ul className="space-y-3">
          {merchants.map((m, idx) => {
            const pct = (m.monthSpent / topAmount) * 100;
            return (
              <li
                key={m.name}
                onClick={() => setSelectedMerchant(m.name)}
                className="cursor-pointer rounded-lg p-2 -mx-2 hover:bg-slate-50 dark:hover:bg-slate-700/50 glass:hover:bg-white/[0.06] transition-colors"
                title={`View recent ${m.name} transactions`}
              >
                <div className="flex items-center justify-between gap-3 text-sm mb-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-slate-400 dark:text-slate-500 w-4 shrink-0 tabular-nums">
                      {idx + 1}.
                    </span>
                    <span className="text-slate-900 dark:text-white glass:text-white font-medium truncate">
                      {m.name}
                    </span>
                    <TrendIcon trend={m.trend} />
                  </div>
                  <span className="font-semibold text-slate-900 dark:text-white glass:text-white tabular-nums shrink-0">
                    {formatIndianCurrency(m.monthSpent)}
                  </span>
                </div>
                <div
                  className="bg-slate-200 dark:bg-slate-700 glass:bg-white/10 rounded-full h-1.5 ml-6 overflow-hidden"
                  style={{ width: 'calc(100% - 1.5rem)' }}
                >
                  <div
                    className={`h-1.5 rounded-full ${
                      isClassicLook
                        ? 'bg-gradient-to-r from-indigo-500 to-purple-500 glass-aurora:from-indigo-400 glass-aurora:via-purple-400 glass-aurora:to-pink-400 glass-fintech:from-sky-400 glass-fintech:to-emerald-400'
                        : 'bg-teal-600 dark:bg-sky-500 glass:bg-sky-400'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400 ml-6 mt-1 tabular-nums">
                  {m.monthCount} visit{m.monthCount === 1 ? '' : 's'} · Avg {formatIndianCurrency(m.monthAvg)}
                </p>
              </li>
            );
          })}
        </ul>
      </div>

      <MerchantTransactionsDrawer
        merchantName={selectedMerchant}
        onClose={() => setSelectedMerchant(null)}
      />
    </>
  );
};

export default TopMerchants;
