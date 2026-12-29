import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { formatIndianCurrency } from '../../utils/helpers';
import { useTheme } from '../../context/ThemeContext';
import { getChartTheme, GLASS_EXPENSE_COLORS } from '../../utils/chartTheme';

const CLASSIC_COLORS = ['#059669', '#0D9488', '#0284C7', '#D97706', '#2563EB', '#0891B2', '#475569', '#65A30D'];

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
      <div className="glass-surface p-4 sm:p-6 flex flex-col">
        <h3 className="section-title text-slate-900 dark:text-white glass:text-white mb-4">
          Savings Breakdown
        </h3>
        <div className="flex-1 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400 glass:text-slate-400 py-8">
          No savings logged this month
        </div>
      </div>
    );
  }

  return (
    <div className="glass-surface p-4 sm:p-6">
      <div className="flex items-baseline justify-between mb-4">
        <h3 className="section-title text-slate-900 dark:text-white glass:text-white">
          Savings Breakdown
        </h3>
        <span className="text-sm font-semibold text-emerald-700 dark:text-emerald-400 glass:text-emerald-300 tabular-nums">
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
