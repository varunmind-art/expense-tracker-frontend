import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { formatIndianCurrency } from '../../utils/helpers';
import { useTheme } from '../../context/ThemeContext';
import { getChartTheme, GLASS_EXPENSE_COLORS } from '../../utils/chartTheme';

const CLASSIC_COLORS = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEEAD', '#D4A5A5', '#9B59B6', '#E67E22', '#2ECC71', '#95A5A6'];

const ExpenseChart = ({ expenses, onSelectCategory }) => {
  const { isGlass, darkMode, glassPalette } = useTheme();
  const chartTheme = getChartTheme({ isGlass, darkMode, glassPalette });
  const palette = isGlass ? GLASS_EXPENSE_COLORS : CLASSIC_COLORS;

  const categoryMap = {};
  expenses.forEach(exp => {
    const catName = exp.category?.name || 'Uncategorized';
    // ✅ Parse amount to float to avoid string concatenation
    categoryMap[catName] = (categoryMap[catName] || 0) + parseFloat(exp.amount || 0);
  });

  const data = Object.keys(categoryMap).map((name, index) => ({
    name,
    value: categoryMap[name],
    color: palette[index % palette.length],
  }));

  if (data.length === 0) {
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
          Expenses by Category
        </h3>
        {onSelectCategory && (
          <span className="text-xs text-gray-400 dark:text-gray-500 glass:text-glass-on-surface-variant">
            Click a slice to inspect
          </span>
        )}
      </div>
      <ResponsiveContainer width="100%" height={300}>
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius={isGlass ? 54 : 0}
            outerRadius={96}
            paddingAngle={isGlass ? 2 : 0}
            stroke={chartTheme.sliceStroke}
            strokeWidth={isGlass ? 1.5 : 1}
            label={isGlass ? false : true}
            onClick={(entry) => {
              if (onSelectCategory && entry?.name) onSelectCategory(entry.name);
            }}
            className={onSelectCategory ? 'cursor-pointer' : undefined}
          >
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip
            formatter={(value) => formatIndianCurrency(value)}
            contentStyle={chartTheme.tooltipStyle}
            itemStyle={chartTheme.tooltipItemStyle}
            labelStyle={chartTheme.tooltipLabelStyle}
          />
          <Legend wrapperStyle={{ color: chartTheme.legendColor, fontSize: '12px' }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
};

export default ExpenseChart;
