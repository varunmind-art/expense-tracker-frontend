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
      <div className="glass-surface p-4 glass:p-5 text-center text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
        No data
      </div>
    );
  }

  return (
    <div className="glass-surface p-4 glass:p-5">
      <div className="flex items-baseline justify-between gap-2 mb-4">
        <h3 className="text-lg font-semibold text-gray-800 dark:text-white glass:text-white glass-text-shadow">
          Top Spending Categories
        </h3>
        {onSelectCategory && (
          <span className="text-xs text-gray-400 dark:text-gray-500 glass:text-glass-on-surface-variant">
            Click to inspect
          </span>
        )}
      </div>
      <ul className="space-y-1.5">
        {sorted.map(([name, amount], idx) => (
          <li key={name} className="border-b dark:border-gray-700 glass:border-white/10 last:border-b-0">
            <button
              type="button"
              onClick={() => onSelectCategory?.(name)}
              className="w-full flex justify-between items-center py-2 px-2 -mx-2 rounded-xl text-left hover:bg-gray-50 dark:hover:bg-gray-700/60 glass:hover:bg-white/10 transition-colors"
            >
              <span className="text-gray-700 dark:text-gray-300 glass:text-glass-on-surface glass:font-medium">
                <span className="text-gray-400 dark:text-gray-500 glass:text-glass-on-surface-variant mr-1.5 tabular-nums">
                  {idx + 1}.
                </span>
                {name}
              </span>
              <span className="font-semibold text-gray-800 dark:text-white glass:text-white tabular-nums">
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
