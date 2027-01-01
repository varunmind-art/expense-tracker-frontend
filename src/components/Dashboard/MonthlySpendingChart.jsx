import { useMemo } from 'react';
import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
} from 'recharts';
import { ExclamationTriangleIcon } from '@heroicons/react/24/outline';
import { formatIndianCurrency } from '../../utils/helpers';
import { compactINR } from '../../utils/expenseTrend';
import { buildMonthlySpendingSeries } from '../../utils/monthlySpending';
import { getChartTheme } from '../../utils/chartTheme';
import { useTheme } from '../../context/ThemeContext';

const formatSignedPercent = (pct) => {
  if (pct === null || pct === undefined || !Number.isFinite(pct)) return null;
  const rounded = Math.abs(pct) >= 10 ? Math.round(pct) : Number(pct.toFixed(1));
  if (rounded > 0) return `▲ +${rounded}%`;
  if (rounded < 0) return `▼ −${Math.abs(rounded)}%`;
  return '0% flat';
};

const MonthlySpendingTooltip = ({ active, payload, selectedMonthKey, chartTheme }) => {
  if (!active || !payload || !payload.length) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  const isSelected = point.monthKey === selectedMonthKey;
  const momText = formatSignedPercent(point.momPercent);

  return (
    <div style={chartTheme.tooltipStyle} className="px-3 py-2 text-xs tabular-nums">
      <div className="flex items-center justify-between gap-3 mb-1">
        <span style={chartTheme.tooltipLabelStyle} className="font-medium !mb-0">
          {point.fullLabel}
        </span>
        {isSelected && (
          <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-sky-500/20 text-sky-400">
            Selected
          </span>
        )}
      </div>
      <p style={chartTheme.tooltipItemStyle} className="text-sm font-semibold">
        {formatIndianCurrency(point.total)}
      </p>
      {momText && (
        <p className="mt-1 text-[11px] opacity-80">
          {momText} vs prior month
        </p>
      )}
      {!isSelected && (
        <p className="mt-1 text-[11px] opacity-65">Click bar to view month</p>
      )}
    </div>
  );
};

const MonthlySpendingChart = ({
  expenses = [],
  selectedMonthKey = null,
  onSelectMonth,
  loading = false,
  error = null,
  onRetry,
}) => {
  const { isGlass, darkMode, glassPalette, dashboardLook } = useTheme();
  const chartTheme = getChartTheme({ isGlass, darkMode, glassPalette, uiLook: dashboardLook });

  const series = useMemo(() => buildMonthlySpendingSeries(expenses), [expenses]);

  const selectedPoint = useMemo(
    () => series.months.find((m) => m.monthKey === selectedMonthKey) || null,
    [series.months, selectedMonthKey]
  );

  const selectedVsAvgPct =
    selectedPoint && series.averageMonthly > 0
      ? ((selectedPoint.total - series.averageMonthly) / series.averageMonthly) * 100
      : null;

  const activeBarColor = chartTheme.accentStart;
  const mutedBarColor = isGlass
    ? 'rgba(148, 163, 184, 0.38)'
    : darkMode
      ? '#475569'
      : '#CBD5E1';
  const avgLineColor = isGlass
    ? 'rgba(203, 213, 225, 0.45)'
    : darkMode
      ? '#64748B'
      : '#94A3B8';

  const handleBarSelect = (entry) => {
    const key = entry?.monthKey || entry?.payload?.monthKey;
    if (key && typeof onSelectMonth === 'function') {
      onSelectMonth(key);
    }
  };

  return (
    <div className="glass-surface cq-card p-4 sm:p-6 h-full flex flex-col justify-between">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
        <div>
          <h2 className="section-title text-slate-900 dark:text-white glass:text-white">
            Month-on-month spending
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400 mt-1 tabular-nums">
            {series.monthCount > 0
              ? `${series.monthCount} logged month${series.monthCount === 1 ? '' : 's'} · Click any bar to switch month`
              : 'All logged monthly expenses'}
          </p>
        </div>

        {!loading && !error && !series.isEmpty && (
          <div className="text-right">
            <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400">
              Monthly average
            </p>
            <p className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white glass:text-white tabular-nums mt-0.5">
              {formatIndianCurrency(series.averageMonthly)}
            </p>
          </div>
        )}
      </div>

      {loading ? (
        <div className="flex-1 min-h-[240px] flex items-center justify-center text-sm text-slate-500 dark:text-slate-400 glass:text-slate-400">
          Loading monthly spending…
        </div>
      ) : error ? (
        <div
          role="alert"
          className="flex-1 min-h-[240px] flex flex-col items-center justify-center gap-3 text-center px-4"
        >
          <div className="flex items-center gap-2 text-sm font-medium text-rose-600 dark:text-rose-400 glass:text-rose-300">
            <ExclamationTriangleIcon className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Couldn&apos;t load monthly spending history</span>
          </div>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="px-3 py-1.5 text-xs font-medium glass-btn-ghost rounded-lg"
            >
              Retry
            </button>
          )}
        </div>
      ) : series.isEmpty ? (
        <div className="flex-1 min-h-[240px] flex items-center justify-center text-center text-sm text-slate-500 dark:text-slate-400 glass:text-slate-400 px-4">
          No monthly expenses logged yet. Add an expense to see month-on-month spending.
        </div>
      ) : (
        <>
          <div className="flex-1 min-h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={series.months}
                margin={{ top: 8, right: 8, left: 0, bottom: 4 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={chartTheme.gridStroke}
                  vertical={false}
                />
                <XAxis
                  dataKey="shortLabel"
                  stroke={chartTheme.axisStroke}
                  tick={{ fill: chartTheme.tickFill, fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  interval="preserveStartEnd"
                  minTickGap={12}
                />
                <YAxis
                  stroke={chartTheme.axisStroke}
                  tick={{ fill: chartTheme.tickFill, fontSize: 11 }}
                  tickFormatter={(v) => compactINR(v)}
                  tickLine={false}
                  axisLine={false}
                  width={56}
                />
                <Tooltip
                  cursor={{
                    fill: isGlass
                      ? 'rgba(255, 255, 255, 0.06)'
                      : darkMode
                        ? 'rgba(148, 163, 184, 0.12)'
                        : 'rgba(15, 23, 42, 0.05)',
                  }}
                  content={
                    <MonthlySpendingTooltip
                      selectedMonthKey={selectedMonthKey}
                      chartTheme={chartTheme}
                    />
                  }
                />
                {series.monthCount >= 2 && (
                  <ReferenceLine
                    y={series.averageMonthly}
                    stroke={avgLineColor}
                    strokeDasharray="4 4"
                    strokeWidth={1.25}
                  />
                )}
                <Bar
                  dataKey="total"
                  name="Total spent"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={44}
                  onClick={handleBarSelect}
                  className="cursor-pointer"
                >
                  {series.months.map((entry) => {
                    const isSelected = entry.monthKey === selectedMonthKey;
                    return (
                      <Cell
                        key={entry.monthKey}
                        fill={isSelected ? activeBarColor : mutedBarColor}
                      />
                    );
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700 glass:border-white/10 grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs tabular-nums">
            <div>
              <p className="text-slate-500 dark:text-slate-400 glass:text-slate-400">
                All-time logged
              </p>
              <p className="text-sm font-semibold text-slate-900 dark:text-white glass:text-white mt-0.5">
                {formatIndianCurrency(series.grandTotal)}
              </p>
            </div>
            {series.highestMonth && (
              <div>
                <p className="text-slate-500 dark:text-slate-400 glass:text-slate-400">
                  Peak · {series.highestMonth.fullLabel}
                </p>
                <p className="text-sm font-semibold text-slate-900 dark:text-white glass:text-white mt-0.5">
                  {formatIndianCurrency(series.highestMonth.total)}
                </p>
              </div>
            )}
            <div className="col-span-2 sm:col-span-1">
              <p className="text-slate-500 dark:text-slate-400 glass:text-slate-400">
                {selectedPoint ? `${selectedPoint.fullLabel} vs avg` : 'Latest change'}
              </p>
              <p className="text-sm font-semibold text-slate-900 dark:text-white glass:text-white mt-0.5">
                {selectedVsAvgPct !== null
                  ? formatSignedPercent(selectedVsAvgPct)
                  : series.latestChange?.percent !== null &&
                      series.latestChange?.percent !== undefined
                    ? `${formatSignedPercent(series.latestChange.percent)} vs ${series.latestChange.previousLabel}`
                    : '—'}
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default MonthlySpendingChart;
