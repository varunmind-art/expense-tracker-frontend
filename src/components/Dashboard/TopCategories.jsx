import { formatIndianCurrency } from '../../utils/helpers';

const TopCategories = ({ expenses }) => {
  const catMap = {};
  expenses.forEach(exp => {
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
      <h3 className="text-lg font-semibold text-gray-800 dark:text-white glass:text-white glass-text-shadow mb-4">
        Top Spending Categories
      </h3>
      <ul className="space-y-2">
        {sorted.map(([name, amount], idx) => (
          <li
            key={name}
            className="flex justify-between items-center border-b dark:border-gray-700 glass:border-white/10 pb-1.5 glass:px-2 glass:py-1.5 glass:-mx-2 glass:rounded-xl glass:hover:bg-white/10 glass:transition"
          >
            <span className="text-gray-700 dark:text-gray-300 glass:text-glass-on-surface glass:font-medium">
              <span className="glass:text-glass-on-surface-variant mr-1.5">{idx + 1}.</span>
              {name}
            </span>
            <span className="font-semibold text-gray-800 dark:text-white glass:text-white tabular-nums">
              {formatIndianCurrency(amount)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default TopCategories;
