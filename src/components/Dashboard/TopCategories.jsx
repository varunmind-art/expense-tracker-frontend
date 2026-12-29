import { formatIndianCurrency } from '../../utils/helpers';

const TopCategories = ({ expenses, onSelectCategory }) => {
  const catMap = {};
  expenses.forEach((exp) => {
    const name = exp.category?.name || 'Uncategorized';
    catMap[name] = (catMap[name] || 0) + parseFloat(exp.amount || 0);
  });

  const sorted = Object.entries(catMap).sort((a, b) => b[1] - a[1]).slice(0, 5);

  if (sorted.length === 0) {
    return (
      <div className="glass-surface p-4 sm:p-6">
        <h3 className="section-title text-slate-900 dark:text-white glass:text-white mb-4">
          Top Spending Categories
        </h3>
        <p className="text-sm text-slate-500 dark:text-slate-400 glass:text-slate-400 text-center py-6">
          No category spending recorded for this period.
        </p>
      </div>
    );
  }

  return (
    <div className="glass-surface p-4 sm:p-6">
      <div className="flex items-baseline justify-between gap-2 mb-4">
        <h3 className="section-title text-slate-900 dark:text-white glass:text-white">
          Top Spending Categories
        </h3>
        {onSelectCategory && (
          <span className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400">
            Click to inspect
          </span>
        )}
      </div>
      <ul className="divide-y divide-slate-200/80 dark:divide-slate-700/80 glass:divide-white/10">
        {sorted.map(([name, amount], idx) => (
          <li key={name}>
            <button
              type="button"
              onClick={() => onSelectCategory?.(name)}
              className="w-full flex justify-between items-center py-3 px-2 -mx-2 rounded-lg text-left hover:bg-slate-50 dark:hover:bg-slate-700/50 glass:hover:bg-white/[0.06] transition-colors"
            >
              <span className="text-sm text-slate-700 dark:text-slate-200 glass:text-slate-200 font-medium truncate">
                <span className="text-slate-400 dark:text-slate-500 glass:text-slate-400 mr-2 tabular-nums font-normal">
                  {idx + 1}.
                </span>
                {name}
              </span>
              <span className="text-sm font-semibold text-slate-900 dark:text-white glass:text-white tabular-nums shrink-0 ml-3">
                {formatIndianCurrency(amount)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default TopCategories;
