import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { flushSync } from 'react-dom';
import { XMarkIcon } from '@heroicons/react/24/outline';
import { formatIndianCurrency } from '../../utils/helpers';
import { computePaymentBreakdown } from '../../utils/paymentBreakdown';
import { useTheme } from '../../context/ThemeContext';
import { usePaymentModes } from '../../context/PaymentModesContext';
import { useViewNavigate } from '../../hooks/useViewNavigate';
import { runViewTransition } from '../../utils/viewTransitions';

const PaymentMethodDrawer = ({ selected, mode, expenses, periodLabel, onClose }) => {
  const navigate = useViewNavigate();

  useEffect(() => {
    if (!selected) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [selected, onClose]);

  const details = useMemo(() => {
    if (!selected) return null;
    const matching = expenses
      .filter((exp) => {
        const key = mode === 'account' ? (exp.accountId || 'UNSPECIFIED') : (exp.paymentChannel || 'UNSPECIFIED');
        return key === selected.key;
      })
      .sort((a, b) => new Date(b.date) - new Date(a.date));

    const catTotals = {};
    matching.forEach((exp) => {
      const cat = `${exp.category?.icon || '🏷️'} ${exp.category?.name || 'Uncategorized'}`;
      catTotals[cat] = (catTotals[cat] || 0) + parseFloat(exp.amount || 0);
    });
    const topCategories = Object.entries(catTotals)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);

    return { matching, topCategories };
  }, [selected, mode, expenses]);

  if (!selected || !details || typeof document === 'undefined') return null;

  const canFilterDeepLink = Boolean(selected.rawKey);
  const openInExpenses = () => {
    onClose();
    if (!canFilterDeepLink) {
      navigate('/expenses?view=insights');
      return;
    }
    const param = mode === 'account' ? 'account' : 'channel';
    navigate(`/expenses?${param}=${encodeURIComponent(selected.rawKey)}`);
  };

  return createPortal(
    <div
      className="fixed inset-0 glass-scrim fade-scrim z-50 flex justify-end"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${selected.label} payment breakdown`}
        className="glass-drawer spring-drawer-right h-full w-full max-w-md overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 glass-drawer-header z-10 p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-gray-800 dark:text-white glass:text-white glass-text-shadow truncate">
              {selected.icon} {selected.label}
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
              {selected.sublabel ? `${selected.sublabel} · ` : ''}
              {periodLabel || 'Selected period'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close payment breakdown drawer"
            className="touch-target inline-flex items-center justify-center rounded-full p-1.5 text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-white glass:text-white/80 glass:hover:text-white glass:hover:bg-white/10"
          >
            <XMarkIcon className="h-5 w-5" />
          </button>
        </div>

        <div className="p-4 space-y-5">
          <div className="grid grid-cols-3 gap-2.5">
            <div className="glass-subcard p-3">
              <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                Total spent
              </p>
              <p className="text-sm font-bold text-gray-800 dark:text-white glass:text-white tabular-nums mt-0.5">
                {formatIndianCurrency(selected.amount)}
              </p>
            </div>
            <div className="glass-subcard p-3">
              <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                Share
              </p>
              <p className="text-sm font-bold text-blue-600 dark:text-blue-400 glass:text-sky-300 tabular-nums mt-0.5">
                {selected.sharePct.toFixed(1)}%
              </p>
            </div>
            <div className="glass-subcard p-3">
              <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                Avg ticket
              </p>
              <p className="text-sm font-bold text-gray-800 dark:text-white glass:text-white tabular-nums mt-0.5">
                {formatIndianCurrency(selected.avgTicket)}
              </p>
            </div>
          </div>

          {details.topCategories.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mb-2">
                Top categories via {selected.label}
              </h3>
              <div className="space-y-1.5">
                {details.topCategories.map(([catName, amount]) => {
                  const pct = selected.amount > 0 ? (amount / selected.amount) * 100 : 0;
                  return (
                    <div key={catName} className="glass-subcard px-3 py-2">
                      <div className="flex justify-between text-xs mb-1">
                        <span className="font-medium text-gray-800 dark:text-white glass:text-white truncate">
                          {catName}
                        </span>
                        <span className="font-semibold text-gray-700 dark:text-gray-200 glass:text-white tabular-nums">
                          {formatIndianCurrency(amount)}
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-gray-200 dark:bg-gray-600 glass:bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-[width] duration-300"
                          style={{
                            width: `${Math.min(100, pct)}%`,
                            backgroundColor: selected.color,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                Transactions ({details.matching.length})
              </h3>
              <button
                type="button"
                onClick={openInExpenses}
                className="text-xs font-medium text-blue-600 dark:text-blue-400 glass:text-glass-secondary hover:underline"
              >
                {canFilterDeepLink ? 'Open filtered in Expenses →' : 'Open Payment Insights →'}
              </button>
            </div>
            <div className="space-y-2">
              {details.matching.map((exp) => (
                <div
                  key={exp.id}
                  className="glass-subcard p-3 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-gray-800 dark:text-white glass:text-white truncate">
                      {exp.category?.icon} {exp.merchant || exp.category?.name || 'Expense'}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                      {new Date(exp.date).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                      {exp.note ? ` · ${exp.note}` : ''}
                    </p>
                  </div>
                  <span className="text-sm font-semibold text-gray-800 dark:text-white glass:text-white tabular-nums shrink-0">
                    {formatIndianCurrency(parseFloat(exp.amount || 0))}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

const PaymentMethodBreakdown = ({ expenses = [], accounts = [], periodLabel = '' }) => {
  const { isGlass } = useTheme();
  const { paymentModes } = usePaymentModes();
  const navigate = useViewNavigate();
  const [mode, setMode] = useState('channel'); // 'channel' | 'account'
  const [hoveredKey, setHoveredKey] = useState(null);
  const [selectedItem, setSelectedItem] = useState(null);

  const breakdown = useMemo(
    () => computePaymentBreakdown(expenses, accounts, mode, paymentModes),
    [expenses, accounts, mode, paymentModes]
  );

  const activeItem = hoveredKey
    ? breakdown.items.find((item) => item.key === hoveredKey) || null
    : null;

  const switchMode = (nextMode) => {
    if (nextMode === mode) return;
    setHoveredKey(null);
    setSelectedItem(null);
    runViewTransition(() => {
      flushSync(() => setMode(nextMode));
    });
  };

  if (breakdown.totalCount === 0) {
    return (
      <div className="glass-surface cq-card p-5 glass:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <h3 className="section-title text-gray-800 dark:text-white glass:text-white glass-text-shadow">
            Payment methods
          </h3>
          <button
            type="button"
            onClick={() => navigate('/accounts?tab=modes')}
            className="text-xs font-medium text-blue-600 dark:text-blue-400 glass:text-glass-secondary hover:underline"
          >
            Manage modes
          </button>
        </div>
        <p className="text-sm text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
          No expenses logged in this period yet. Tag UPI, card, cash, or account when adding expenses to see payment analytics here.
        </p>
      </div>
    );
  }

  return (
    <>
      <section className="glass-surface cq-card p-5 glass:p-6 space-y-4">
        {/* Header row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="section-title text-gray-800 dark:text-white glass:text-white glass-text-shadow">
              Payment methods
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mt-0.5 tabular-nums">
              {breakdown.taggedPct >= 99.5
                ? `100% of ${breakdown.totalCount} transactions tagged`
                : `${breakdown.taggedPct.toFixed(0)}% tagged (${breakdown.taggedCount} of ${breakdown.totalCount})`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="group"
              aria-label="Payment breakdown grouping"
              className="inline-flex rounded-full p-0.5 bg-gray-100 dark:bg-gray-700/80 glass:bg-white/10 glass:border glass:border-white/20"
            >
              {[
                { key: 'channel', label: 'By mode' },
                { key: 'account', label: 'By account' },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => switchMode(opt.key)}
                  aria-pressed={mode === opt.key}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                    mode === opt.key
                      ? 'bg-white text-blue-600 shadow-sm dark:bg-gray-900 dark:text-blue-400 glass:bg-white glass:text-[#2f3131]'
                      : 'text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white glass:text-white/75 glass:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => navigate('/accounts?tab=modes')}
              className="text-xs font-medium text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant hover:text-blue-600 dark:hover:text-blue-400 glass:hover:text-white hover:underline"
            >
              Manage modes
            </button>
            <button
              type="button"
              onClick={() => navigate('/expenses?view=insights')}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 glass:text-glass-secondary hover:underline"
            >
              Full insights →
            </button>
          </div>
        </div>

        {/* High-signal analytical callout strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl bg-gray-50/90 dark:bg-gray-700/40 glass:bg-white/[0.06] glass:border glass:border-white/10 px-3.5 py-2.5">
            <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
              Top by spend
            </p>
            <p className="text-sm font-semibold text-gray-800 dark:text-white glass:text-white mt-0.5 truncate tabular-nums">
              {breakdown.topMethod
                ? `${breakdown.topMethod.icon} ${breakdown.topMethod.label} · ${breakdown.topMethod.sharePct.toFixed(1)}%`
                : '—'}
            </p>
          </div>

          <div className="rounded-xl bg-gray-50/90 dark:bg-gray-700/40 glass:bg-white/[0.06] glass:border glass:border-white/10 px-3.5 py-2.5">
            <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
              Most frequent
            </p>
            <p className="text-sm font-semibold text-gray-800 dark:text-white glass:text-white mt-0.5 truncate tabular-nums">
              {breakdown.mostFrequent
                ? `${breakdown.mostFrequent.icon} ${breakdown.mostFrequent.label} · ${breakdown.mostFrequent.count} txns`
                : '—'}
            </p>
          </div>

          <div className="rounded-xl bg-gray-50/90 dark:bg-gray-700/40 glass:bg-white/[0.06] glass:border glass:border-white/10 px-3.5 py-2.5">
            <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
              {breakdown.creditCardAmount > 0 ? 'Credit card share' : 'Digital share'}
            </p>
            <p className="text-sm font-semibold text-gray-800 dark:text-white glass:text-white mt-0.5 truncate tabular-nums">
              {breakdown.creditCardAmount > 0
                ? `${formatIndianCurrency(breakdown.creditCardAmount)} · ${breakdown.creditCardSharePct.toFixed(1)}%`
                : breakdown.digitalSharePct !== null
                  ? `${breakdown.digitalSharePct.toFixed(1)}% cashless`
                  : 'Tag payment modes'}
            </p>
          </div>
        </div>

        {/* Proportional stacked distribution bar */}
        <div>
          <div
            className="w-full h-3.5 rounded-full bg-gray-200 dark:bg-gray-700 glass:bg-white/10 glass:ring-1 glass:ring-white/15 overflow-hidden flex"
            onMouseLeave={() => setHoveredKey(null)}
          >
            {breakdown.items.map((item) => {
              const barColor = isGlass ? item.color : item.classicColor;
              const dimmed = hoveredKey && hoveredKey !== item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onMouseEnter={() => setHoveredKey(item.key)}
                  onFocus={() => setHoveredKey(item.key)}
                  onClick={() => setSelectedItem(item)}
                  style={{
                    width: `${item.sharePct}%`,
                    backgroundColor: barColor,
                    opacity: dimmed ? 0.4 : 1,
                  }}
                  aria-label={`${item.label}: ${formatIndianCurrency(item.amount)} (${item.sharePct.toFixed(1)}%)`}
                  title={`${item.label}: ${formatIndianCurrency(item.amount)} (${item.sharePct.toFixed(1)}%)`}
                  className="h-full transition-[width,opacity] duration-300 hover:brightness-110 focus:outline-none"
                />
              );
            })}
          </div>

          {/* Fixed-height hover readout (zero layout shift!) */}
          <div className="mt-2.5 min-h-[2.125rem] px-3 py-1.5 rounded-xl bg-gray-50/90 dark:bg-gray-700/40 glass:bg-white/[0.06] glass:border glass:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
            {activeItem ? (
              <>
                <span className="inline-flex items-center gap-2 text-gray-700 dark:text-gray-200 glass:text-white tabular-nums">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: isGlass ? activeItem.color : activeItem.classicColor }}
                  />
                  <strong>{activeItem.label}:</strong> {formatIndianCurrency(activeItem.amount)} (
                  {activeItem.sharePct.toFixed(1)}%) · avg {formatIndianCurrency(activeItem.avgTicket)}
                </span>
                <span className="text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant tabular-nums">
                  Largest: {formatIndianCurrency(activeItem.maxTicket)}
                </span>
              </>
            ) : (
              <span className="text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                Click any payment method below to inspect its transactions & categories
              </span>
            )}
          </div>
        </div>

        {/* Interactive per-method breakdown grid */}
        <div
          className="grid grid-cols-1 md:grid-cols-2 gap-3"
          onMouseLeave={() => setHoveredKey(null)}
        >
          {breakdown.items.map((item) => {
            const barColor = isGlass ? item.color : item.classicColor;
            const isHighlighted = hoveredKey === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onMouseEnter={() => setHoveredKey(item.key)}
                onFocus={() => setHoveredKey(item.key)}
                onClick={() => setSelectedItem(item)}
                className={`text-left rounded-xl p-3 border transition-colors ${
                  isHighlighted
                    ? 'bg-blue-50/70 border-blue-200 dark:bg-gray-700/70 dark:border-blue-500/40 glass:bg-white/15 glass:border-white/30'
                    : 'bg-gray-50/60 border-gray-200/70 hover:bg-gray-50 dark:bg-gray-700/30 dark:border-gray-700 dark:hover:bg-gray-700/50 glass:bg-white/[0.05] glass:border-white/10 glass:hover:bg-white/10'
                }`}
              >
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-gray-800 dark:text-white glass:text-white truncate">
                      <span className="mr-1.5" aria-hidden="true">{item.icon}</span>
                      {item.label}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant tabular-nums">
                      {item.count} txn{item.count === 1 ? '' : 's'} · avg {formatIndianCurrency(item.avgTicket)}
                      {item.sublabel ? ` · ${item.sublabel}` : ''}
                    </p>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <p className="text-sm font-bold text-gray-800 dark:text-white glass:text-white">
                      {formatIndianCurrency(item.amount)}
                    </p>
                    <p className="text-xs font-medium text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                      {item.sharePct.toFixed(1)}%
                    </p>
                  </div>
                </div>

                <div className="w-full h-1.5 rounded-full bg-gray-200 dark:bg-gray-600 glass:bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-[width] duration-500"
                    style={{
                      width: `${Math.max(2, Math.min(100, item.sharePct))}%`,
                      backgroundColor: barColor,
                    }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <PaymentMethodDrawer
        selected={selectedItem}
        mode={mode}
        expenses={expenses}
        periodLabel={periodLabel}
        onClose={() => setSelectedItem(null)}
      />
    </>
  );
};

export default PaymentMethodBreakdown;
