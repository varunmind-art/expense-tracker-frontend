import {
  AreaChart,
  Area,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { appLocalDateString } from '../../utils/dateWindow';
import { formatIndianCurrency } from '../../utils/helpers';
import { useTheme } from '../../context/ThemeContext';
import { getChartTheme } from '../../utils/chartTheme';

const TrendChart = ({ expenses }) => {
  const { isGlass, darkMode, glassPalette } = useTheme();
  const chartTheme = getChartTheme({ isGlass, darkMode, glassPalette });

  const days = {};
  expenses.forEach(exp => {
    const date = appLocalDateString(exp.date);
    // ✅ Parse amount to float
    days[date] = (days[date] || 0) + parseFloat(exp.amount || 0);
  });

  const data = Object.keys(days).sort().map(date => ({
    date,
    amount: days[date],
  }));

  if (data.length === 0) {
    return (
      <div className="glass-surface p-4 glass:p-5 text-center text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
        No trend data
      </div>
    );
  }

  return (
    <div className="glass-surface p-4 glass:p-5">
      <h3 className="text-lg font-semibold text-gray-800 dark:text-white glass:text-white glass-text-shadow mb-4">
        Spending Trend
      </h3>
      <ResponsiveContainer width="100%" height={300}>
        {isGlass ? (
          <AreaChart data={data}>
            <defs>
              <linearGradient id="glassTrendFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={chartTheme.accentStart} stopOpacity={0.45} />
                <stop offset="95%" stopColor={chartTheme.accentStart} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.gridStroke} vertical={false} />
            <XAxis
              dataKey="date"
              stroke={chartTheme.axisStroke}
              tick={{ fill: chartTheme.tickFill, fontSize: 11 }}
              tickLine={false}
            />
            <YAxis
              stroke={chartTheme.axisStroke}
              tick={{ fill: chartTheme.tickFill, fontSize: 11 }}
              tickLine={false}
            />
            <Tooltip
              formatter={(value) => formatIndianCurrency(value)}
              contentStyle={chartTheme.tooltipStyle}
              itemStyle={chartTheme.tooltipItemStyle}
              labelStyle={chartTheme.tooltipLabelStyle}
            />
            <Legend wrapperStyle={{ color: chartTheme.legendColor, fontSize: '12px' }} />
            <Area
              type="monotone"
              dataKey="amount"
              name="Spent"
              stroke={chartTheme.accentStroke}
              strokeWidth={2.5}
              fill="url(#glassTrendFill)"
              activeDot={{ r: 5, fill: '#ffffff', stroke: chartTheme.accentStart, strokeWidth: 2 }}
            />
          </AreaChart>
        ) : (
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.gridStroke} />
            <XAxis dataKey="date" stroke={chartTheme.axisStroke} tick={{ fill: chartTheme.tickFill, fontSize: 11 }} />
            <YAxis stroke={chartTheme.axisStroke} tick={{ fill: chartTheme.tickFill, fontSize: 11 }} />
            <Tooltip
              formatter={(value) => formatIndianCurrency(value)}
              contentStyle={chartTheme.tooltipStyle}
              itemStyle={chartTheme.tooltipItemStyle}
              labelStyle={chartTheme.tooltipLabelStyle}
            />
            <Legend wrapperStyle={{ color: chartTheme.legendColor, fontSize: '12px' }} />
            <Line type="monotone" dataKey="amount" stroke="#8884d8" strokeWidth={2} />
          </LineChart>
        )}
      </ResponsiveContainer>
    </div>
  );
};

export default TrendChart;
