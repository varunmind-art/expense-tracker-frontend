import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { formatIndianCurrency } from '../../utils/helpers';
import { useTheme } from '../../context/ThemeContext';
import { getChartTheme, GLASS_EXPENSE_COLORS, CLASSIC_GLASS_EXPENSE_COLORS } from '../../utils/chartTheme';

const LEDGER_COLORS = ['#0D9488', '#2563EB', '#059669', '#D97706', '#0284C7', '#E11D48', '#475569', '#0891B2', '#65A30D', '#64748B'];
const CLASSIC_COLORS = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEEAD', '#D4A5A5', '#9B59B6', '#E67E22', '#2ECC71', '#95A5A6'];

const ExpenseChart = ({ expenses, onSelectCategory }) => {
  const { isGlass, darkMode, glassPalette, dashboardLook, isClassicLook } = useTheme();
  const chartTheme = getChartTheme({ isGlass, darkMode, glassPalette, uiLook: dashboardLook });
  const palette = isClassicLook
    ? isGlass
      ? CLASSIC_GLASS_EXPENSE_COLORS
      : CLASSIC_COLORS
    : isGlass
      ? GLASS_EXPENSE_COLORS
      : LEDGER_COLORS;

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
      <div className="glass-surface p-4 sm:p-6 h-full flex flex-col">
        <h3 className="section-title text-slate-900 dark:text-white glass:text-white mb-4">
          Expenses by Category
        </h3>
        <div className="flex-1 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400 glass:text-slate-400 py-8">
          No expense data for this period.
        </div>
      </div>
    );
  }

  return (
    <div className="glass-surface p-4 sm:p-6 h-full">
      <div className="flex items-baseline justify-between gap-2 mb-4">
        <h3 className="section-title text-slate-900 dark:text-white glass:text-white">
          Expenses by Category
        </h3>
        {onSelectCategory && (
          <span className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400">
            Click a slice to inspect
          </span>
        )}
      </div>
      <ResponsiveContainer width="100%" height={280}>
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius={isClassicLook && !isGlass ? 0 : 56}
            outerRadius={92}
            paddingAngle={isClassicLook && !isGlass ? 0 : 2}
            stroke={chartTheme.sliceStroke}
            strokeWidth={1.5}
            label={isClassicLook && !isGlass}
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
