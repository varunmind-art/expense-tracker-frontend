import { useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { XMarkIcon } from '@heroicons/react/24/outline';
import { formatIndianCurrency } from '../../utils/helpers';
import { useViewNavigate } from '../../hooks/useViewNavigate';

const CategoryTransactionsDrawer = ({ categoryName, expenses = [], periodLabel = '', onClose }) => {
  const navigate = useViewNavigate();

  useEffect(() => {
    if (!categoryName) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [categoryName, onClose]);

  const breakdown = useMemo(() => {
    if (!categoryName) return null;
    const totalAll = expenses.reduce((sum, e) => sum + parseFloat(e.amount || 0), 0);
    const matching = expenses
      .filter((e) => (e.category?.name || 'Uncategorized') === categoryName)
      .sort((a, b) => new Date(b.date) - new Date(a.date));

    const total = matching.reduce((sum, e) => sum + parseFloat(e.amount || 0), 0);
    const share = totalAll > 0 ? (total / totalAll) * 100 : 0;
    const categoryId = matching[0]?.categoryId || matching[0]?.category?.id || '';
    const icon = matching[0]?.category?.icon || '🏷️';

    const merchantTotals = {};
    matching.forEach((e) => {
      const m = e.merchant || 'Direct / No merchant';
      merchantTotals[m] = (merchantTotals[m] || 0) + parseFloat(e.amount || 0);
    });
    const topMerchants = Object.entries(merchantTotals)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);

    return {
      icon,
      categoryId,
      total,
      share,
      count: matching.length,
      avg: matching.length > 0 ? total / matching.length : 0,
      matching,
      topMerchants,
    };
  }, [categoryName, expenses]);

  if (!categoryName || !breakdown) return null;

  const openInExpenses = () => {
    onClose();
    const query = breakdown.categoryId ? `?category=${encodeURIComponent(breakdown.categoryId)}` : '';
    navigate(`/expenses${query}`);
  };

  return createPortal(
    <div
      className="fixed inset-0 glass-scrim fade-scrim z-50 flex justify-end"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${categoryName} category breakdown`}
        className="glass-drawer spring-drawer-right h-full w-full max-w-md overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 glass-drawer-header z-10 p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-gray-800 dark:text-white glass:text-white glass-text-shadow truncate">
              {breakdown.icon} {categoryName}
            </h2>
            {periodLabel && (
              <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                {periodLabel}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close category drawer"
            className="touch-target inline-flex items-center justify-center rounded-full p-1.5 text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-white glass:text-white/80 glass:hover:text-white glass:hover:bg-white/10"
          >
            <XMarkIcon className="h-5 w-5" />
          </button>
        </div>

        <div className="p-4 space-y-5">
          {/* Summary cards */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="glass-subcard p-3">
              <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                Spent
              </p>
              <p className="text-sm font-bold text-gray-800 dark:text-white glass:text-white tabular-nums mt-0.5">
                {formatIndianCurrency(breakdown.total)}
              </p>
            </div>
            <div className="glass-subcard p-3">
              <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                Share
              </p>
              <p className="text-sm font-bold text-blue-600 dark:text-blue-400 glass:text-sky-300 tabular-nums mt-0.5">
                {breakdown.share.toFixed(1)}%
              </p>
            </div>
            <div className="glass-subcard p-3">
              <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                Average
              </p>
              <p className="text-sm font-bold text-gray-800 dark:text-white glass:text-white tabular-nums mt-0.5">
                {formatIndianCurrency(breakdown.avg)}
              </p>
            </div>
          </div>

          {/* Top merchants inside this category */}
          {breakdown.topMerchants.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mb-2">
                Top merchants in {categoryName}
              </h3>
              <div className="space-y-1.5">
                {breakdown.topMerchants.map(([merchant, amount]) => {
                  const pct = breakdown.total > 0 ? (amount / breakdown.total) * 100 : 0;
                  return (
                    <div key={merchant} className="glass-subcard px-3 py-2">
                      <div className="flex justify-between text-xs mb-1">
                        <span className="font-medium text-gray-800 dark:text-white glass:text-white truncate">
                          {merchant}
                        </span>
                        <span className="font-semibold text-gray-700 dark:text-gray-200 glass:text-white tabular-nums">
                          {formatIndianCurrency(amount)}
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-gray-200 dark:bg-gray-600 glass:bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-blue-500 glass:bg-sky-400 transition-[width] duration-300"
                          style={{ width: `${Math.min(100, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Transactions list */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                Transactions ({breakdown.count})
              </h3>
              <button
                type="button"
                onClick={openInExpenses}
                className="text-xs font-medium text-blue-600 dark:text-blue-400 glass:text-glass-secondary hover:underline"
              >
                Open in Expenses →
              </button>
            </div>
            <div className="space-y-2">
              {breakdown.matching.map((exp) => (
                <div
                  key={exp.id}
                  className="glass-subcard p-3 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-gray-800 dark:text-white glass:text-white truncate">
                      {exp.merchant || exp.note || categoryName}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                      {new Date(exp.date).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                      {exp.merchant && exp.note ? ` · ${exp.note}` : ''}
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

export default CategoryTransactionsDrawer;
