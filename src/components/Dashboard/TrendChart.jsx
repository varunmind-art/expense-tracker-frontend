import { useMemo, useState } from 'react';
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
import { XMarkIcon } from '@heroicons/react/24/outline';
import { appLocalDateString } from '../../utils/dateWindow';
import { formatIndianCurrency } from '../../utils/helpers';
import { useTheme } from '../../context/ThemeContext';
import { getChartTheme } from '../../utils/chartTheme';

const TrendChart = ({ expenses }) => {
  const { isGlass, darkMode, glassPalette, dashboardLook, isClassicLook } = useTheme();
  const chartTheme = getChartTheme({ isGlass, darkMode, glassPalette, uiLook: dashboardLook });
  const [selectedDay, setSelectedDay] = useState(null);

  const { data, byDay } = useMemo(() => {
    const totals = {};
    const grouped = {};
    expenses.forEach((exp) => {
      const date = appLocalDateString(exp.date);
      totals[date] = (totals[date] || 0) + parseFloat(exp.amount || 0);
      if (!grouped[date]) grouped[date] = [];
      grouped[date].push(exp);
    });

    const sortedData = Object.keys(totals)
      .sort()
      .map((date) => ({
        date,
        amount: totals[date],
      }));

    return { data: sortedData, byDay: grouped };
  }, [expenses]);

  const activeDay = selectedDay && byDay[selectedDay] ? selectedDay : null;
  const dayTransactions = activeDay ? byDay[activeDay] : [];
  const dayTotal = dayTransactions.reduce((sum, e) => sum + parseFloat(e.amount || 0), 0);

  const handleChartClick = (state) => {
    const label = state?.activeLabel;
    if (label && byDay[label]) {
      setSelectedDay((cur) => (cur === label ? null : label));
    }
  };

  if (data.length === 0) {
    return (
      <div className="glass-surface p-4 sm:p-6 h-full flex flex-col">
        <h3 className="section-title text-slate-900 dark:text-white glass:text-white mb-4">
          Spending Trend
        </h3>
        <div className="flex-1 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400 glass:text-slate-400 py-8">
          No trend data for this period.
        </div>
      </div>
    );
  }

  return (
    <div className="glass-surface p-4 sm:p-6 h-full">
      <div className="flex items-baseline justify-between gap-2 mb-4">
        <h3 className="section-title text-slate-900 dark:text-white glass:text-white">
          Spending Trend
        </h3>
        <span className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400">
          Click a day to inspect
        </span>
      </div>

      <ResponsiveContainer width="100%" height={280}>
        {isGlass ? (
          <AreaChart data={data} onClick={handleChartClick} className="cursor-pointer">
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
              activeDot={{ r: 6, fill: '#ffffff', stroke: chartTheme.accentStart, strokeWidth: 2 }}
            />
          </AreaChart>
        ) : (
          <LineChart data={data} onClick={handleChartClick} className="cursor-pointer">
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
            <Line type="monotone" dataKey="amount" name="Spent" stroke={isClassicLook ? '#8884d8' : chartTheme.accentStroke} strokeWidth={2} activeDot={{ r: 5 }} />
          </LineChart>
        )}
      </ResponsiveContainer>

      {activeDay && (
        <div className="mt-4 pt-3 border-t border-gray-200 dark:border-gray-700 glass:border-white/15 spring-pop">
          <div className="flex items-center justify-between gap-2 mb-2">
            <p className="text-xs font-semibold text-gray-700 dark:text-gray-200 glass:text-white tabular-nums">
              {activeDay} · {dayTransactions.length} transaction{dayTransactions.length === 1 ? '' : 's'} ·{' '}
              {formatIndianCurrency(dayTotal)}
            </p>
            <button
              type="button"
              onClick={() => setSelectedDay(null)}
              aria-label="Close day breakdown"
              className="p-1 rounded-full text-gray-400 hover:text-gray-700 dark:hover:text-white glass:text-white/70 glass:hover:text-white glass:hover:bg-white/10"
            >
              <XMarkIcon className="h-4 w-4" />
            </button>
          </div>
          <ul className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
            {dayTransactions.map((exp) => (
              <li
                key={exp.id}
                className="glass-subcard px-3 py-2 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-medium text-gray-800 dark:text-white glass:text-white">
                    {exp.category?.icon} {exp.merchant || exp.category?.name || 'Expense'}
                  </span>
                  {exp.note && (
                    <span className="text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant ml-1.5 truncate">
                      · {exp.note}
                    </span>
                  )}
                </div>
                <span className="font-semibold text-gray-800 dark:text-white glass:text-white tabular-nums shrink-0">
                  {formatIndianCurrency(parseFloat(exp.amount || 0))}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default TrendChart;
