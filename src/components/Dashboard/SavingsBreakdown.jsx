import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { formatIndianCurrency } from '../../utils/helpers';
import { useTheme } from '../../context/ThemeContext';
import { getChartTheme, GLASS_EXPENSE_COLORS } from '../../utils/chartTheme';

const CLASSIC_COLORS = ['#10B981', '#3B82F6', '#8B5CF6', '#F59E0B', '#EF4444', '#06B6D4', '#EC4899', '#84CC16'];

const SavingsBreakdown = ({ summary }) => {
  const { isGlass, darkMode, glassPalette } = useTheme();
  const chartTheme = getChartTheme({ isGlass, darkMode, glassPalette });
  const palette = isGlass ? GLASS_EXPENSE_COLORS : CLASSIC_COLORS;

  const data = (summary?.savingsByCategory || []).map((item, idx) => ({
    name: item.name,
    value: item.amount,
    color: palette[idx % palette.length],
  }));

  const total = data.reduce((s, d) => s + d.value, 0);

  if (data.length === 0) {
    return (
      <div className="glass-surface p-4 glass:p-5 flex flex-col">
        <h3 className="text-lg font-semibold text-gray-800 dark:text-white glass:text-white glass-text-shadow mb-4">
          Savings Breakdown
        </h3>
        <div className="flex-1 flex items-center justify-center text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant py-8">
          No savings logged this month
        </div>
      </div>
    );
  }

  return (
    <div className="glass-surface p-4 glass:p-5">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-lg font-semibold text-gray-800 dark:text-white glass:text-white glass-text-shadow">
          Savings Breakdown
        </h3>
        <span className="text-sm font-semibold text-green-600 dark:text-green-400 glass:text-emerald-300 tabular-nums">
          {formatIndianCurrency(total)}
        </span>
      </div>
      <ResponsiveContainer width="100%" height={260}>
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius={50}
            outerRadius={88}
            paddingAngle={2}
            stroke={chartTheme.sliceStroke}
            strokeWidth={isGlass ? 1.5 : 1}
            label={isGlass ? false : ({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
          >
            {data.map((entry, idx) => (
              <Cell key={`cell-${idx}`} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip
            formatter={(value) => formatIndianCurrency(value)}
            contentStyle={chartTheme.tooltipStyle}
            itemStyle={chartTheme.tooltipItemStyle}
            labelStyle={chartTheme.tooltipLabelStyle}
          />
          {isGlass && <Legend wrapperStyle={{ color: chartTheme.legendColor, fontSize: '12px' }} />}
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
};

export default SavingsBreakdown;
