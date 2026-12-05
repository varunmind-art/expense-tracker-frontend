import { useState, useEffect } from 'react';
import api from '../../api/client';
import { formatIndianCurrency } from '../../utils/helpers';
import MerchantTransactionsDrawer from '../Merchants/MerchantTransactionsDrawer';

const TrendIcon = ({ trend }) => {
  if (trend === 'up') return <span className="text-red-500 glass:text-rose-300 text-xs" title="Increased vs previous month">▲</span>;
  if (trend === 'down') return <span className="text-green-500 glass:text-emerald-300 text-xs" title="Decreased vs previous month">▼</span>;
  if (trend === 'new') return <span className="text-blue-500 glass:text-sky-300 text-xs" title="New this month">★</span>;
  return <span className="text-gray-400 glass:text-glass-on-surface-variant text-xs" title="Same as previous month">–</span>;
};

const TopMerchants = ({ month = null }) => {
  const [merchants, setMerchants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedMerchant, setSelectedMerchant] = useState(null); // ⭐

  useEffect(() => {
    let cancelled = false;
    const params = month ? { month } : {};
    api.get('/merchants/stats', { params })
      .then((res) => {
        if (!cancelled) setMerchants((res.data?.merchants || []).slice(0, 5));
      })
      .catch(() => {
        if (!cancelled) setMerchants([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [month]);

  const monthLabel = month
    ? new Date(month + '-01').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
    : 'This Month';

  if (loading) {
    return (
      <div className="glass-surface p-4 glass:p-5 text-center text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
        Loading merchants...
      </div>
    );
  }

  if (merchants.length === 0) {
    return (
      <div className="glass-surface p-4 glass:p-5">
        <h3 className="text-lg font-semibold text-gray-800 dark:text-white glass:text-white glass-text-shadow mb-4">
          Top Merchants ({monthLabel})
        </h3>
        <p className="text-sm text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant text-center py-6">
          No merchant data for {monthLabel}. Add a merchant to your next expense to see insights here.
        </p>
      </div>
    );
  }

  const topAmount = Math.max(...merchants.map((m) => m.monthSpent), 1);

  return (
    <>
      <div className="glass-surface p-4 glass:p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-800 dark:text-white glass:text-white glass-text-shadow">
            Top Merchants ({monthLabel})
          </h3>
          <span className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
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
                className="cursor-pointer rounded-lg glass:rounded-xl p-2 -m-2 hover:bg-gray-50 dark:hover:bg-gray-700/50 glass:hover:bg-white/10 transition"
                title={`View recent ${m.name} transactions`}
              >
                <div className="flex items-center justify-between text-sm mb-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant w-4 shrink-0">
                      {idx + 1}.
                    </span>
                    <span className="text-gray-800 dark:text-white glass:text-white font-medium truncate">
                      {m.name}
                    </span>
                    <TrendIcon trend={m.trend} />
                  </div>
                  <span className="font-semibold text-gray-800 dark:text-white glass:text-white tabular-nums shrink-0">
                    {formatIndianCurrency(m.monthSpent)}
                  </span>
                </div>
                <div
                  className="w-full bg-gray-200 dark:bg-gray-700 glass:bg-white/10 rounded-full h-1.5 ml-6 overflow-hidden"
                  style={{ width: 'calc(100% - 1.5rem)' }}
                >
                  <div
                    className="h-1.5 rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 glass-aurora:from-indigo-400 glass-aurora:via-purple-400 glass-aurora:to-pink-400 glass-fintech:from-sky-400 glass-fintech:to-emerald-400"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant ml-6 mt-0.5 tabular-nums">
                  {m.monthCount} visit{m.monthCount === 1 ? '' : 's'} · Avg {formatIndianCurrency(m.monthAvg)}
                </p>
              </li>
            );
          })}
        </ul>
      </div>

      {/* ⭐ Drawer */}
      <MerchantTransactionsDrawer
        merchantName={selectedMerchant}
        onClose={() => setSelectedMerchant(null)}
      />
    </>
  );
};

export default TopMerchants;
