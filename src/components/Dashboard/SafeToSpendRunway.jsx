import { useMemo, useState } from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
} from 'recharts';
import { CalendarDaysIcon, ExclamationTriangleIcon } from '@heroicons/react/24/outline';
import { formatIndianCurrency } from '../../utils/helpers';
import { getChartTheme } from '../../utils/chartTheme';
import { useTheme } from '../../context/ThemeContext';
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';
import { useViewNavigate } from '../../hooks/useViewNavigate';
import {
  buildCashflowHorizonSeries,
  formatCrunchReason,
  formatShortDateLabel,
} from '../../utils/phase1';

const STATUS_BADGES = Object.freeze({
  HEALTHY: {
    label: 'Healthy Runway',
    cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-700/50 glass:bg-emerald-400/15 glass:text-emerald-200 glass:border-emerald-300/35',
  },
  TIGHT: {
    label: 'Tight Buffer',
    cls: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-200 dark:border-amber-700/50 glass:bg-amber-400/15 glass:text-amber-200 glass:border-amber-300/35',
  },
  DEFICIT: {
    label: 'Projected Deficit',
    cls: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-200 dark:border-rose-700/50 glass:bg-rose-400/15 glass:text-rose-200 glass:border-rose-300/35',
  },
  NO_INCOME_DATA: {
    label: 'No Income Logged',
    cls: 'bg-gray-100 text-gray-700 border-gray-200 dark:bg-gray-700/60 dark:text-gray-200 dark:border-gray-600 glass:bg-white/10 glass:text-glass-on-surface-variant glass:border-white/20',
  },
});

const RunwayTooltip = ({ active, payload, tooltipStyle }) => {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div style={tooltipStyle} className="px-3.5 py-2.5 text-xs space-y-1 min-w-[180px]">
      <div className="flex items-center justify-between gap-3 font-semibold">
        <span>{point.shortDate || point.date}</span>
        {point.isCrunchDate && (
          <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[10px]">
            Crunch
          </span>
        )}
      </div>
      <div className="flex items-center justify-between gap-4 tabular-nums">
        <span className="opacity-75">Projected balance</span>
        <span className="font-bold">{formatIndianCurrency(point.projectedBalance)}</span>
      </div>
      {Number(point.inflow) > 0 && (
        <div className="flex items-center justify-between gap-4 tabular-nums text-emerald-500 dark:text-emerald-300 glass:text-emerald-300">
          <span>Inflow</span>
          <span>+{formatIndianCurrency(point.inflow)}</span>
        </div>
      )}
      {Number(point.outflow) > 0 && (
        <div className="flex items-center justify-between gap-4 tabular-nums text-rose-500 dark:text-rose-300 glass:text-rose-300">
          <span>Outflow</span>
          <span>-{formatIndianCurrency(point.outflow)}</span>
        </div>
      )}
    </div>
  );
};

const renderCrunchDot = (props) => {
  const { cx, cy, payload, index } = props;
  if (!payload?.isCrunchDate || !Number.isFinite(cx) || !Number.isFinite(cy)) {
    return null;
  }
  const fill = Number(payload.projectedBalance) < 0 ? '#fb7185' : '#fbbf24';
  return (
    <circle
      key={`crunch-dot-${payload.date || index}`}
      cx={cx}
      cy={cy}
      r={4.5}
      fill={fill}
      stroke="#ffffff"
      strokeWidth={1.5}
    />
  );
};

const SafeToSpendRunway = ({ cashflow }) => {
  const { isGlass, darkMode, glassPalette } = useTheme();
  const chartTheme = getChartTheme({ isGlass, darkMode, glassPalette });
  const navigate = useViewNavigate();
  const [horizonDays, setHorizonDays] = useState(90);
  const [showBreakdown, setShowBreakdown] = useState(true);

  const safe = cashflow?.safeToSpend;
  const breakdown = cashflow?.breakdown;
  const runway = cashflow?.runway;

  const animatedDaily = useAnimatedNumber(safe?.daily ?? 0);
  const animatedMonthly = useAnimatedNumber(safe?.monthly ?? 0);

  const { series, milestone, crunchDates, hasNegativeBalance } = useMemo(
    () => buildCashflowHorizonSeries(runway, horizonDays),
    [runway, horizonDays]
  );

  if (!cashflow || !safe) {
    return null;
  }

  const badge = STATUS_BADGES[safe.status] || STATUS_BADGES.NO_INCOME_DATA;
  const daysLeft = Number(cashflow.daysRemainingInMonth || 0);
  const upcomingRecurringTotal =
    Number(breakdown?.upcomingRecurringExpenses || 0) +
    Number(breakdown?.upcomingRecurringSavings || 0);

  const commitmentTiles = [
    {
      label: 'Expected income',
      value: safe.expectedIncome,
      sub: safe.incomeSource === 'PROJECTED_BASELINE' ? '3-mo baseline' : 'Logged this month',
      tone: 'text-emerald-600 dark:text-emerald-400 glass:text-emerald-300',
    },
    {
      label: 'Committed EMIs',
      value: breakdown?.committedEmis || 0,
      sub: `Paid ${formatIndianCurrency(breakdown?.paidEmis || 0)} · Due ${formatIndianCurrency(breakdown?.upcomingScheduledEmis || 0)}`,
      tone: 'text-gray-800 dark:text-white glass:text-white',
    },
    {
      label: 'Unpaid card bills',
      value: breakdown?.upcomingCardStatements || 0,
      sub:
        Number(breakdown?.cardStatementsTotal || 0) > 0
          ? `${formatIndianCurrency(breakdown?.cardStatementsPaid || 0)} settled`
          : 'No statements due',
      tone: 'text-gray-800 dark:text-white glass:text-white',
    },
    {
      label: 'Upcoming recurring',
      value: upcomingRecurringTotal,
      sub: `Exp ${formatIndianCurrency(breakdown?.upcomingRecurringExpenses || 0)}`,
      tone: 'text-gray-800 dark:text-white glass:text-white',
    },
    {
      label: 'Savings target',
      value: breakdown?.savingsTarget || 0,
      sub: `${formatIndianCurrency(breakdown?.mtdSaved || 0)} saved MTD`,
      tone: 'text-indigo-600 dark:text-indigo-400 glass:text-sky-300',
    },
    {
      label: 'MTD spend',
      value: breakdown?.mtdSpend || 0,
      sub:
        Number(breakdown?.expenseBudgetTotal || 0) > 0
          ? `Budget ${formatIndianCurrency(breakdown.expenseBudgetTotal)}`
          : 'Month-to-date',
      tone: 'text-gray-800 dark:text-white glass:text-white',
    },
  ];

  return (
    <section
      aria-label="Safe-to-Spend and Cash-Flow Runway"
      className="glass-surface cq-card p-5 glass:p-6 space-y-5"
    >
      {/* Hero Safe-to-Spend Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="section-title text-gray-800 dark:text-white glass:text-white glass-text-shadow">
              Safe-to-Spend
            </h2>
            <span
              className={`px-2.5 py-0.5 text-xs font-semibold rounded-full border ${badge.cls}`}
            >
              {badge.label}
            </span>
            {safe.incomeSource === 'PROJECTED_BASELINE' && (
              <span className="px-2.5 py-0.5 text-xs font-medium rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-900/30 dark:text-indigo-200 dark:border-indigo-700/50 glass:bg-indigo-400/15 glass:text-indigo-200 glass:border-indigo-300/30">
                Using 3-mo income baseline
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1 pt-1">
            <div>
              <span className="kpi-hero text-gray-900 dark:text-white glass:text-white tabular-nums glass-text-shadow">
                {daysLeft > 0
                  ? `${formatIndianCurrency(animatedDaily)}`
                  : formatIndianCurrency(animatedMonthly)}
              </span>
              <span className="ml-1.5 text-sm font-medium text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                {daysLeft > 0 ? '/ day' : 'monthly surplus'}
              </span>
            </div>
            <div className="text-sm text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant tabular-nums">
              Monthly headroom:{' '}
              <strong
                className={
                  Number(safe.monthly) < 0
                    ? 'text-rose-600 dark:text-rose-400 glass:text-rose-300'
                    : 'text-gray-900 dark:text-white glass:text-white'
                }
              >
                {formatIndianCurrency(animatedMonthly)}
              </strong>
              {daysLeft > 0 && (
                <span className="ml-2 opacity-75">
                  · {daysLeft} day{daysLeft === 1 ? '' : 's'} left
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowBreakdown((v) => !v)}
            className="px-3 py-1.5 text-xs font-medium glass-btn-ghost"
          >
            {showBreakdown ? 'Hide math' : 'Show math'}
          </button>
          <button
            type="button"
            onClick={() => navigate('/bills')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium glass-btn-ghost"
          >
            <CalendarDaysIcon className="h-4 w-4" aria-hidden="true" />
            <span>Bill Calendar →</span>
          </button>
        </div>
      </div>

      {/* 6-Tile Commitment Breakdown */}
      {showBreakdown && (
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5">
          {commitmentTiles.map((tile) => (
            <div key={tile.label} className="glass-subcard p-3 space-y-0.5">
              <p className="text-[11px] font-medium text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                {tile.label}
              </p>
              <p className={`text-sm sm:text-base font-bold tabular-nums ${tile.tone}`}>
                {formatIndianCurrency(tile.value)}
              </p>
              <p className="text-[11px] text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant truncate tabular-nums">
                {tile.sub}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* 30/60/90-Day Runway Section */}
      {series.length > 0 && (
        <div className="pt-4 border-t border-gray-200 dark:border-gray-700 glass:border-white/15 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-gray-800 dark:text-white glass:text-white glass-text-shadow">
                {horizonDays}-Day Cash-Flow Runway
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                Projected cumulative position across EMIs, card bills, recurring items &amp; expected paydays
              </p>
            </div>

            <div className="inline-flex rounded-xl border border-gray-200 dark:border-gray-700 glass:border-white/20 p-0.5 bg-gray-100/80 dark:bg-gray-800/70 glass:bg-white/[0.06]">
              {[30, 60, 90].map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setHorizonDays(days)}
                  className={`px-3 py-1 text-xs font-semibold rounded-lg transition-colors ${
                    horizonDays === days
                      ? 'bg-white text-blue-600 shadow-sm dark:bg-gray-700 dark:text-white glass:bg-white/20 glass:text-white'
                      : 'text-gray-600 hover:text-gray-900 dark:text-gray-300 glass:text-glass-on-surface-variant glass:hover:text-white'
                  }`}
                >
                  {days}D
                </button>
              ))}
            </div>
          </div>

          {milestone && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div className="glass-subcard p-3">
                <p className="text-[11px] text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                  Ending balance ({horizonDays}d)
                </p>
                <p
                  className={`text-sm font-bold tabular-nums mt-0.5 ${
                    Number(milestone.endingBalance) < 0
                      ? 'text-rose-600 dark:text-rose-400 glass:text-rose-300'
                      : 'text-gray-900 dark:text-white glass:text-white'
                  }`}
                >
                  {formatIndianCurrency(milestone.endingBalance)}
                </p>
              </div>
              <div className="glass-subcard p-3">
                <p className="text-[11px] text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                  Lowest point
                </p>
                <p
                  className={`text-sm font-bold tabular-nums mt-0.5 ${
                    Number(milestone.lowestBalance) < 0
                      ? 'text-rose-600 dark:text-rose-400 glass:text-rose-300'
                      : 'text-gray-900 dark:text-white glass:text-white'
                  }`}
                >
                  {formatIndianCurrency(milestone.lowestBalance)}
                  {milestone.lowestBalanceDate && (
                    <span className="ml-1.5 text-[11px] font-normal opacity-75">
                      ({formatShortDateLabel(milestone.lowestBalanceDate)})
                    </span>
                  )}
                </p>
              </div>
              <div className="glass-subcard p-3">
                <p className="text-[11px] text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                  Net {horizonDays}d change
                </p>
                <p
                  className={`text-sm font-bold tabular-nums mt-0.5 ${
                    Number(milestone.netChange) < 0
                      ? 'text-amber-600 dark:text-amber-400 glass:text-amber-300'
                      : 'text-emerald-600 dark:text-emerald-400 glass:text-emerald-300'
                  }`}
                >
                  {Number(milestone.netChange) > 0 ? '+' : ''}
                  {formatIndianCurrency(milestone.netChange)}
                </p>
              </div>
              <div className="glass-subcard p-3">
                <p className="text-[11px] text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                  Crunch dates
                </p>
                <p className="text-sm font-bold tabular-nums mt-0.5 text-gray-900 dark:text-white glass:text-white">
                  {milestone.crunchDateCount || 0}
                  <span className="ml-1.5 text-[11px] font-normal opacity-75">
                    in next {horizonDays}d
                  </span>
                </p>
              </div>
            </div>
          )}

          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="cashflowRunwayFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={chartTheme.accentStart} stopOpacity={0.42} />
                    <stop offset="95%" stopColor={chartTheme.accentStart} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={chartTheme.gridStroke}
                  vertical={false}
                />
                <XAxis
                  dataKey="shortDate"
                  stroke={chartTheme.axisStroke}
                  tick={{ fill: chartTheme.tickFill, fontSize: 11 }}
                  tickLine={false}
                  minTickGap={24}
                />
                <YAxis
                  stroke={chartTheme.axisStroke}
                  tick={{ fill: chartTheme.tickFill, fontSize: 11 }}
                  tickLine={false}
                  width={68}
                  tickFormatter={(v) => `₹${Math.round(Number(v || 0) / 1000)}k`}
                />
                <Tooltip
                  content={<RunwayTooltip tooltipStyle={chartTheme.tooltipStyle} />}
                />
                {hasNegativeBalance && (
                  <ReferenceLine
                    y={0}
                    stroke="#fb7185"
                    strokeDasharray="4 4"
                    strokeWidth={1.5}
                  />
                )}
                <Area
                  type="monotone"
                  dataKey="projectedBalance"
                  name="Projected Balance"
                  stroke={chartTheme.accentStroke}
                  strokeWidth={2.2}
                  fill="url(#cashflowRunwayFill)"
                  dot={renderCrunchDot}
                  activeDot={{
                    r: 5,
                    fill: '#ffffff',
                    stroke: chartTheme.accentStart,
                    strokeWidth: 2,
                  }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {crunchDates.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300 glass:text-amber-200 flex items-center gap-1.5">
                  <ExclamationTriangleIcon className="h-4 w-4" aria-hidden="true" />
                  <span>Upcoming Crunch Dates</span>
                </p>
                {crunchDates.length > 4 && (
                  <button
                    type="button"
                    onClick={() => navigate('/bills')}
                    className="text-xs font-medium text-blue-600 dark:text-blue-400 glass:text-glass-secondary hover:underline"
                  >
                    View all {crunchDates.length} →
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {crunchDates.slice(0, 4).map((cd) => (
                  <div
                    key={cd.date}
                    className="glass-subcard p-3 flex flex-col justify-between gap-2 border border-amber-200/80 dark:border-amber-700/40 glass:border-amber-300/25"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-gray-900 dark:text-white glass:text-white tabular-nums">
                          {formatShortDateLabel(cd.date)} · Outflow {formatIndianCurrency(cd.totalOutflow)}
                        </p>
                        <p className="text-[11px] text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant truncate">
                          {(cd.events || []).map((e) => e.title).join(', ')}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-bold tabular-nums shrink-0 ${
                          Number(cd.projectedBalance) < 0
                            ? 'text-rose-600 dark:text-rose-400 glass:text-rose-300'
                            : 'text-gray-800 dark:text-gray-200 glass:text-white'
                        }`}
                      >
                        {formatIndianCurrency(cd.projectedBalance)}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(cd.reasons || []).map((reason) => (
                        <span
                          key={reason}
                          className="px-2 py-0.5 text-[10px] font-medium rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200 glass:bg-amber-400/15 glass:text-amber-200"
                        >
                          {formatCrunchReason(reason)}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {runway?.startingPositionNote && (
            <p className="text-[11px] text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
              Baseline: {formatIndianCurrency(runway.startingPosition)} — {runway.startingPositionNote}
            </p>
          )}
        </div>
      )}
    </section>
  );
};

export default SafeToSpendRunway;
