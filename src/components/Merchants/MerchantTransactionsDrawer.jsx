import { Fragment, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import api from '../../api/client';
import { formatIndianCurrency } from '../../utils/helpers';

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// ─── Heatmap cell ────────────────────────────────────────────────
const HeatCell = ({ count, max }) => {
  if (count === 0) {
    return <div className="aspect-square rounded bg-gray-100 dark:bg-gray-700/50 glass:bg-white/[0.07]" />;
  }
  // Intensity: 1 → light, max → dark
  const intensity = max > 0 ? count / max : 0;
  let bg = 'bg-indigo-200 dark:bg-indigo-900/50 glass-aurora:bg-purple-400/30 glass-fintech:bg-emerald-400/25';
  if (intensity >= 0.75) {
    bg = 'bg-indigo-600 dark:bg-indigo-400 glass-aurora:bg-pink-400/90 glass-fintech:bg-emerald-400/90';
  } else if (intensity >= 0.5) {
    bg = 'bg-indigo-500 dark:bg-indigo-500 glass-aurora:bg-purple-400/75 glass-fintech:bg-teal-400/75';
  } else if (intensity >= 0.25) {
    bg = 'bg-indigo-400 dark:bg-indigo-600 glass-aurora:bg-indigo-400/55 glass-fintech:bg-sky-400/55';
  }
  return (
    <div
      className={`aspect-square rounded ${bg} flex items-center justify-center text-[10px] font-medium text-white`}
      title={`${count} visit${count === 1 ? '' : 's'}`}
    >
      {count}
    </div>
  );
};

// ─── Frequency Tab ──────────────────────────────────────────────
const FrequencyTab = ({ merchantName }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!merchantName) return;
    let cancelled = false;
    api.get('/merchants/frequency', { params: { name: merchantName } })
      .then((res) => { if (!cancelled) setData(res.data); })
      .catch(() => { if (!cancelled) setData(null); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [merchantName]);

  if (loading) {
    return (
      <div className="text-center py-10 text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant text-sm">
        Loading…
      </div>
    );
  }
  if (!data || data.totalVisits === 0) {
    return (
      <div className="text-center py-10 text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant text-sm">
        No frequency data yet.
      </div>
    );
  }

  const maxCell = Math.max(...data.matrix.flat(), 1);
  const maxDow = Math.max(...data.byDayOfWeek, 1);

  return (
    <div className="space-y-5">
      {/* Summary strip */}
      <div className="grid grid-cols-2 gap-3">
        <div className="glass-subcard p-3">
          <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
            Total Visits
          </p>
          <p className="text-lg font-bold text-gray-800 dark:text-white glass:text-white tabular-nums">
            {data.totalVisits}
          </p>
        </div>
        <div className="glass-subcard p-3">
          <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
            Total Spent
          </p>
          <p className="text-lg font-bold text-gray-800 dark:text-white glass:text-white tabular-nums">
            {formatIndianCurrency(data.totalAmount)}
          </p>
        </div>
      </div>

      {/* Busiest day callout */}
      {data.busiestDay && (
        <div className="bg-indigo-50 dark:bg-indigo-900/30 glass:bg-white/10 glass:border glass:border-white/15 rounded-lg glass:rounded-xl p-3 text-sm">
          <span className="text-indigo-600 dark:text-indigo-300 glass:text-glass-secondary font-medium">
            📅 You visit most often on <span className="font-bold glass:text-white">{data.busiestDay}</span>
          </span>
        </div>
      )}

      {/* Heatmap grid */}
      <div>
        <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-white mb-2">
          When you shop here
        </h4>
        <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mb-2">
          Rows = week of month · Columns = day of week
        </p>
        <div className="grid grid-cols-8 gap-1">
          <div /> {/* empty top-left corner */}
          {DAY_LABELS.map((d) => (
            <div key={d} className="text-[10px] text-center font-medium text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
              {d}
            </div>
          ))}
          {data.matrix.map((row, wkIdx) => (
            <Fragment key={wkIdx}>
              <div className="text-[10px] flex items-center text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                W{wkIdx + 1}
              </div>
              {row.map((count, dowIdx) => (
                <HeatCell key={dowIdx} count={count} max={maxCell} />
              ))}
            </Fragment>
          ))}
        </div>
      </div>

      {/* Day-of-week bar chart */}
      <div>
        <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-white mb-2">
          Visits by day of week
        </h4>
        <div className="space-y-1.5">
          {data.byDayOfWeek.map((count, idx) => (
            <div key={idx} className="flex items-center gap-2 text-xs">
              <span className="w-8 text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant shrink-0">
                {DAY_LABELS[idx]}
              </span>
              <div className="flex-1 bg-gray-100 dark:bg-gray-700 glass:bg-white/10 rounded-full h-2 overflow-hidden">
                <div
                  className="h-full bg-indigo-500 glass-aurora:bg-gradient-to-r glass-aurora:from-indigo-400 glass-aurora:to-pink-400 glass-fintech:bg-gradient-to-r glass-fintech:from-sky-400 glass-fintech:to-emerald-400 rounded-full"
                  style={{ width: `${(count / maxDow) * 100}%` }}
                />
              </div>
              <span className="w-6 text-right text-gray-700 dark:text-gray-300 glass:text-white font-medium tabular-nums">
                {count}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Hour-of-day chart (bonus) */}
      {data.byHour.some((c) => c > 0) && (
        <div>
          <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-white mb-2">
            Visits by hour
          </h4>
          <div className="flex items-end gap-0.5 h-16">
            {data.byHour.map((count, h) => (
              <div
                key={h}
                className="flex-1 bg-indigo-400 dark:bg-indigo-500 glass-aurora:bg-purple-400/80 glass-fintech:bg-emerald-400/80 rounded-t"
                style={{ height: `${(count / Math.max(...data.byHour, 1)) * 100}%` }}
                title={`${h}:00 — ${count} visit${count === 1 ? '' : 's'}`}
              />
            ))}
          </div>
          <div className="flex justify-between text-[10px] text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mt-1">
            <span>12am</span><span>6am</span><span>12pm</span><span>6pm</span><span>11pm</span>
          </div>
        </div>
      )}
    </div>
  );
};

// ─── Categories Tab ─────────────────────────────────────────────
const CategoriesTab = ({ merchantName }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!merchantName) return;
    let cancelled = false;
    api.get('/merchants/stats')
      .then((res) => {
        if (cancelled) return;
        const match = (res.data?.merchants || []).find((m) => m.name === merchantName);
        setData(match || null);
      })
      .catch(() => { if (!cancelled) setData(null); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [merchantName]);

  if (loading) {
    return (
      <div className="text-center py-10 text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant text-sm">
        Loading…
      </div>
    );
  }
  if (!data || !data.categoryBreakdown || data.categoryBreakdown.length === 0) {
    return (
      <div className="text-center py-10 text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant text-sm">
        No category data yet.
      </div>
    );
  }

  const maxAmount = Math.max(...data.categoryBreakdown.map((c) => c.amount), 1);

  return (
    <div className="space-y-4">
      <div className="bg-indigo-50 dark:bg-indigo-900/30 glass:bg-white/10 glass:border glass:border-white/15 rounded-lg glass:rounded-xl p-3 text-sm">
        <span className="text-indigo-600 dark:text-indigo-300 glass:text-glass-secondary">
          🏪 This merchant is primarily used for{' '}
          <span className="font-bold glass:text-white">{data.primaryCategory?.name}</span>
        </span>
      </div>

      <div className="space-y-3">
        {data.categoryBreakdown.map((c) => (
          <div key={c.name} className="glass-subcard p-3">
            <div className="flex items-center justify-between text-sm mb-1.5">
              <span className="text-gray-700 dark:text-gray-300 glass:text-glass-on-surface font-medium">
                {c.icon} {c.name}
              </span>
              <span className="font-semibold text-gray-800 dark:text-white glass:text-white tabular-nums">
                {formatIndianCurrency(c.amount)}
              </span>
            </div>
            <div className="w-full bg-gray-100 dark:bg-gray-700 glass:bg-white/10 rounded-full h-2 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 glass-aurora:from-indigo-400 glass-aurora:via-purple-400 glass-aurora:to-pink-400 glass-fintech:from-sky-400 glass-fintech:to-emerald-400 rounded-full"
                style={{ width: `${(c.amount / maxAmount) * 100}%` }}
              />
            </div>
            <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mt-1 tabular-nums">
              <span>{c.count} transaction{c.count === 1 ? '' : 's'}</span>
              <span>{c.pct.toFixed(1)}% of merchant spend</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ─── Main Drawer with tabs ──────────────────────────────────────
const MerchantTransactionsDrawerBody = ({ merchantName, onClose }) => {
  const [activeTab, setActiveTab] = useState('transactions');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    api.get('/merchants/transactions', { params: { name: merchantName, limit: 20 } })
      .then((res) => { if (!cancelled) setData(res.data); })
      .catch(() => { if (!cancelled) setData({ merchant: merchantName, aliases: [], transactions: [] }); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [merchantName]);

  const TABS = [
    { key: 'transactions', label: 'Transactions' },
    { key: 'categories', label: 'Categories' },
    { key: 'frequency', label: 'Frequency' },
  ];

  const drawerContent = (
    <div
      className="fixed inset-0 glass-scrim fade-scrim z-50 flex justify-end"
      onClick={onClose}
    >
      <div
        className="glass-drawer spring-drawer-right h-full w-full max-w-md overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 glass-drawer-header z-10">
          <div className="p-4 flex items-center justify-between">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-gray-800 dark:text-white glass:text-white glass-text-shadow truncate">
                🏪 {merchantName}
              </h2>
              {data?.aliases?.length > 0 && (
                <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mt-0.5">
                  Also known as: {data.aliases.join(', ')}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close drawer"
              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 glass:text-white/75 glass:hover:text-white glass:hover:bg-white/10 glass:rounded-full text-2xl leading-none px-2 py-0.5 transition"
            >
              ×
            </button>
          </div>

          {/* Tab bar */}
          <div className="flex border-t dark:border-gray-700 glass:border-white/15">
            {TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveTab(t.key)}
                className={`flex-1 py-2.5 text-xs font-medium transition border-b-2 ${
                  activeTab === t.key
                    ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400 glass:border-white glass:text-white glass:bg-white/[0.06]'
                    : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 glass:text-glass-on-surface-variant glass:hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="p-4">
          {activeTab === 'transactions' && (
            loading ? (
              <div className="text-center py-10 text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant text-sm">
                Loading…
              </div>
            ) : !data?.transactions?.length ? (
              <div className="text-center py-10 text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant text-sm">
                No transactions found for this merchant.
              </div>
            ) : (
              <>
                <div className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mb-3">
                  Showing last {data.transactions.length} transaction{data.transactions.length === 1 ? '' : 's'}
                </div>
                <div className="space-y-2.5">
                  {data.transactions.map((t) => {
                    const amount = parseFloat(t.amount || 0);
                    const isSav = t.type === 'SAVINGS';
                    return (
                      <div
                        key={t.id}
                        className="glass-subcard p-3 flex items-start justify-between gap-3 glass:hover:bg-white/[0.12] transition"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 text-sm">
                            <span className="text-gray-700 dark:text-gray-300 glass:text-glass-on-surface font-medium">
                              {t.category?.icon} {t.category?.name}
                            </span>
                            {isSav && (
                              <span className="text-xs px-1.5 py-0.5 rounded bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300 glass:bg-emerald-400/20 glass:text-emerald-300 glass:border glass:border-emerald-300/30">
                                Savings
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mt-0.5">
                            {new Date(t.date).toLocaleDateString('en-IN', {
                              day: '2-digit', month: 'short', year: 'numeric',
                            })}
                          </div>
                          {t.note && (
                            <div className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mt-1 line-clamp-2">
                              {t.note}
                            </div>
                          )}
                        </div>
                        <div
                          className={`text-sm font-semibold whitespace-nowrap tabular-nums ${
                            isSav
                              ? 'text-green-600 dark:text-green-400 glass:text-emerald-300'
                              : 'text-gray-800 dark:text-white glass:text-white'
                          }`}
                        >
                          {formatIndianCurrency(amount)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )
          )}

          {activeTab === 'categories' && <CategoriesTab merchantName={merchantName} />}
          {activeTab === 'frequency' && <FrequencyTab merchantName={merchantName} />}
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(drawerContent, document.body) : drawerContent;
};

const MerchantTransactionsDrawer = ({ merchantName, onClose }) => {
  if (!merchantName) return null;
  return <MerchantTransactionsDrawerBody key={merchantName} merchantName={merchantName} onClose={onClose} />;
};

export default MerchantTransactionsDrawer;
