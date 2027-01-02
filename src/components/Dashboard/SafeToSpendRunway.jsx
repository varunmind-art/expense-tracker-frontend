import { useMemo, useRef, useState } from 'react';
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
import {
  CalendarDaysIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  InformationCircleIcon,
} from '@heroicons/react/24/outline';
import { formatIndianCurrency } from '../../utils/helpers';
import { getChartTheme } from '../../utils/chartTheme';
import { useTheme } from '../../context/ThemeContext';
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';
import { useViewNavigate } from '../../hooks/useViewNavigate';
import FloatingPopover from '../Common/FloatingPopover';
import SegmentedControl from '../Common/SegmentedControl';
import {
  buildCashflowHorizonSeries,
  formatCrunchReason,
  formatShortDateLabel,
} from '../../utils/phase1';

const STATUS_BADGES = Object.freeze({
  HEALTHY: {
    label: 'Healthy Runway',
    icon: CheckCircleIcon,
    cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/50 glass:bg-emerald-400/15 glass:text-emerald-200 glass:border-emerald-300/30',
  },
  TIGHT: {
    label: 'Tight Buffer',
    icon: ExclamationTriangleIcon,
    cls: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-800/50 glass:bg-amber-400/15 glass:text-amber-200 glass:border-amber-300/30',
  },
  DEFICIT: {
    label: 'Projected Deficit',
    icon: ExclamationTriangleIcon,
    cls: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-200 dark:border-rose-800/50 glass:bg-rose-400/15 glass:text-rose-200 glass:border-rose-300/30',
  },
  NO_INCOME_DATA: {
    label: 'No Income Logged',
    icon: InformationCircleIcon,
    cls: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-700/60 dark:text-slate-200 dark:border-slate-600 glass:bg-white/10 glass:text-slate-300 glass:border-white/15',
  },
});

const RunwayTooltip = ({ active, payload, tooltipStyle }) => {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div style={tooltipStyle} className="px-3 py-2 text-xs space-y-1 min-w-[180px]">
      <div className="flex items-center justify-between gap-3 font-semibold">
        <span>{point.shortDate || point.date}</span>
        {point.isCrunchDate && (
          <span className="px-1.5 py-0.5 rounded-md bg-rose-500/20 text-rose-400 text-[10px]">
            Crunch
          </span>
        )}
      </div>
      <div className="flex items-center justify-between gap-4 tabular-nums">
        <span className="opacity-75">Projected balance</span>
        <span className="font-semibold">{formatIndianCurrency(point.projectedBalance)}</span>
      </div>
      {Number(point.inflow) > 0 && (
        <div className="flex items-center justify-between gap-4 tabular-nums text-emerald-600 dark:text-emerald-300 glass:text-emerald-300">
          <span>Inflow</span>
          <span>+{formatIndianCurrency(point.inflow)}</span>
        </div>
      )}
      {Number(point.outflow) > 0 && (
        <div className="flex items-center justify-between gap-4 tabular-nums text-rose-600 dark:text-rose-300 glass:text-rose-300">
          <span>Outflow</span>
          <span>−{formatIndianCurrency(point.outflow)}</span>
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
  const fill = Number(payload.projectedBalance) < 0 ? '#e11d48' : '#d97706';
  return (
    <circle
      key={`crunch-dot-${payload.date || index}`}
      cx={cx}
      cy={cy}
      r={4}
      fill={fill}
      stroke="#ffffff"
      strokeWidth={1.5}
    />
  );
};

const SafeToSpendRunway = ({ cashflow }) => {
  const { isGlass, darkMode, glassPalette, dashboardLook, isClassicLook } = useTheme();
  const chartTheme = getChartTheme({ isGlass, darkMode, glassPalette, uiLook: dashboardLook });
  const navigate = useViewNavigate();
  const [horizonDays, setHorizonDays] = useState(90);
  const [showBreakdown, setShowBreakdown] = useState(true);
  const [infoOpen, setInfoOpen] = useState(false);
  const infoBtnRef = useRef(null);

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
  const BadgeIcon = badge.icon;
  const daysLeft = Number(cashflow.daysRemainingInMonth || 0);
  const upcomingRecurringTotal =
    Number(breakdown?.upcomingRecurringExpenses || 0) +
    Number(breakdown?.upcomingRecurringSavings || 0);

  const commitmentTiles = [
    {
      label: 'Expected income',
      value: safe.expectedIncome,
      sub: safe.incomeSource === 'PROJECTED_BASELINE' ? '3-mo baseline' : 'Logged this month',
      tone: 'text-emerald-700 dark:text-emerald-400 glass:text-emerald-300',
    },
    {
      label: 'Committed EMIs',
      value: breakdown?.committedEmis || 0,
      sub: `Paid ${formatIndianCurrency(breakdown?.paidEmis || 0)} · Due ${formatIndianCurrency(breakdown?.upcomingScheduledEmis || 0)}`,
      tone: 'text-slate-900 dark:text-white glass:text-white',
    },
    {
      label: 'Unpaid card bills',
      value: breakdown?.upcomingCardStatements || 0,
      sub:
        Number(breakdown?.cardStatementsTotal || 0) > 0
          ? `${formatIndianCurrency(breakdown?.cardStatementsPaid || 0)} settled`
          : 'No statements due',
      tone: 'text-slate-900 dark:text-white glass:text-white',
    },
    {
      label: 'Upcoming recurring',
      value: upcomingRecurringTotal,
      sub: `Exp ${formatIndianCurrency(breakdown?.upcomingRecurringExpenses || 0)}`,
      tone: 'text-slate-900 dark:text-white glass:text-white',
    },
    {
      label: 'Savings target',
      value: breakdown?.savingsTarget || 0,
      sub: `${formatIndianCurrency(breakdown?.mtdSaved || 0)} saved MTD`,
      tone: 'text-teal-700 dark:text-sky-400 glass:text-sky-300',
    },
    {
      label: 'MTD spend',
      value: breakdown?.mtdSpend || 0,
      sub:
        Number(breakdown?.expenseBudgetTotal || 0) > 0
          ? `Budget ${formatIndianCurrency(breakdown.expenseBudgetTotal)}`
          : 'Month-to-date',
      tone: 'text-slate-900 dark:text-white glass:text-white',
    },
  ];

  return (
    <section
      aria-label="Safe-to-Spend and Cash-Flow Runway"
      className="glass-surface cq-card p-4 sm:p-6 space-y-6"
    >
      {/* Hero Safe-to-Spend Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="section-title text-slate-900 dark:text-white glass:text-white">
              Safe-to-Spend
            </h2>
            <button
              ref={infoBtnRef}
              type="button"
              onClick={() => setInfoOpen((o) => !o)}
              aria-label="How Safe-to-Spend is calculated"
              aria-expanded={infoOpen}
              className="inline-flex items-center justify-center rounded-md p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-white dark:hover:bg-slate-700 glass:text-slate-400 glass:hover:text-white glass:hover:bg-white/10 transition-colors"
            >
              <InformationCircleIcon className="h-4 w-4" aria-hidden="true" />
            </button>
            <FloatingPopover
              open={infoOpen}
              onClose={() => setInfoOpen(false)}
              triggerRef={infoBtnRef}
              panelWidth={300}
              panelHeight={220}
              align="left"
              ariaLabel="Safe-to-Spend calculation details"
              className="p-4 space-y-2 text-xs text-slate-600 dark:text-slate-300 glass:text-slate-200"
            >
              <p className="font-semibold text-slate-900 dark:text-white glass:text-white">
                How Safe-to-Spend is computed
              </p>
              <p className="leading-relaxed">
                Starts with expected monthly income, then subtracts committed loan EMIs, unpaid
                credit card bills, upcoming recurring items, savings targets, and spend already
                logged this month.
              </p>
              <p className="leading-relaxed text-slate-500 dark:text-slate-400 glass:text-slate-400">
                Daily allowance divides remaining headroom across the days left in the month.
              </p>
            </FloatingPopover>
            <span
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium rounded-md border ${badge.cls}`}
            >
              <BadgeIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{badge.label}</span>
            </span>
            {safe.incomeSource === 'PROJECTED_BASELINE' && (
              <span className="px-2 py-0.5 text-xs font-medium rounded-md bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700 glass:bg-white/10 glass:text-slate-200 glass:border-white/15">
                3-mo income baseline
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
            <div>
              <span className="kpi-hero text-slate-900 dark:text-white glass:text-white">
                {daysLeft > 0
                  ? `${formatIndianCurrency(animatedDaily)}`
                  : formatIndianCurrency(animatedMonthly)}
              </span>
              <span className="ml-2 text-sm font-normal text-slate-500 dark:text-slate-400 glass:text-slate-400">
                {daysLeft > 0 ? '/ day' : 'monthly surplus'}
              </span>
            </div>
            <div className="text-sm text-slate-600 dark:text-slate-300 glass:text-slate-300 tabular-nums">
              Monthly headroom:{' '}
              <strong
                className={`font-semibold ${
                  Number(safe.monthly) < 0
                    ? 'text-rose-600 dark:text-rose-400 glass:text-rose-300'
                    : 'text-slate-900 dark:text-white glass:text-white'
                }`}
              >
                {formatIndianCurrency(animatedMonthly)}
              </strong>
              {daysLeft > 0 && (
                <span className="ml-2 text-slate-500 dark:text-slate-400 glass:text-slate-400">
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
            className="px-3 py-1.5 text-xs glass-btn-ghost"
          >
            {showBreakdown ? 'Hide math' : 'Show math'}
          </button>
          <button
            type="button"
            onClick={() => navigate('/bills')}
            className="inline-flex items-center gap-2 px-3 py-1.5 text-xs glass-btn-ghost"
          >
            <CalendarDaysIcon className="h-4 w-4" aria-hidden="true" />
            <span>Bill Calendar</span>
          </button>
        </div>
      </div>

      {/* Commitment Breakdown: classic separated subcards vs new hairline tonal grid */}
      {showBreakdown && (
        <div
          className={
            isClassicLook
              ? 'grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5'
              : 'rounded-lg overflow-hidden bg-slate-200/80 dark:bg-slate-700/70 glass:bg-white/10 grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-px border border-slate-200/80 dark:border-slate-700/70 glass:border-white/10'
          }
        >
          {commitmentTiles.map((tile) => (
            <div
              key={tile.label}
              className={
                isClassicLook
                  ? 'glass-subcard p-3 space-y-1'
                  : 'bg-slate-50 dark:bg-slate-900/70 glass:bg-[#111a2e] p-3 space-y-1'
              }
            >
              <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400">
                {tile.label}
              </p>
              <p className={`text-sm sm:text-base font-semibold tabular-nums ${tile.tone}`}>
                {formatIndianCurrency(tile.value)}
              </p>
              <p className="text-[11px] leading-snug text-slate-500 dark:text-slate-400 glass:text-slate-400 tabular-nums">
                {tile.sub}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* 30/60/90-Day Runway Section */}
      {series.length > 0 && (
        <div className="pt-6 border-t border-slate-200 dark:border-slate-700 glass:border-white/10 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white glass:text-white">
                {horizonDays}-Day Cash-Flow Runway
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400 mt-0.5">
                Projected cumulative position across EMIs, card bills, recurring items &amp; expected paydays
              </p>
            </div>

            <SegmentedControl
              size="sm"
              ariaLabel="Runway projection horizon"
              value={horizonDays}
              onChange={setHorizonDays}
              options={[
                { value: 30, label: '30D' },
                { value: 60, label: '60D' },
                { value: 90, label: '90D' },
              ]}
            />
          </div>

          {milestone && (
            <div className="rounded-lg overflow-hidden bg-slate-200/80 dark:bg-slate-700/70 glass:bg-white/10 grid grid-cols-2 lg:grid-cols-4 gap-px border border-slate-200/80 dark:border-slate-700/70 glass:border-white/10">
              <div className="bg-slate-50 dark:bg-slate-900/70 glass:bg-[#111a2e] p-3">
                <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400">
                  Ending balance ({horizonDays}d)
                </p>
                <p
                  className={`text-sm font-semibold tabular-nums mt-1 ${
                    Number(milestone.endingBalance) < 0
                      ? 'text-rose-600 dark:text-rose-400 glass:text-rose-300'
                      : 'text-slate-900 dark:text-white glass:text-white'
                  }`}
                >
                  {formatIndianCurrency(milestone.endingBalance)}
                </p>
              </div>
              <div className="bg-slate-50 dark:bg-slate-900/70 glass:bg-[#111a2e] p-3">
                <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400">
                  Lowest point
                </p>
                <p
                  className={`text-sm font-semibold tabular-nums mt-1 ${
                    Number(milestone.lowestBalance) < 0
                      ? 'text-rose-600 dark:text-rose-400 glass:text-rose-300'
                      : 'text-slate-900 dark:text-white glass:text-white'
                  }`}
                >
                  {formatIndianCurrency(milestone.lowestBalance)}
                  {milestone.lowestBalanceDate && (
                    <span className="ml-1 text-xs font-normal text-slate-500 dark:text-slate-400">
                      ({formatShortDateLabel(milestone.lowestBalanceDate)})
                    </span>
                  )}
                </p>
              </div>
              <div className="bg-slate-50 dark:bg-slate-900/70 glass:bg-[#111a2e] p-3">
                <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400">
                  Net {horizonDays}d change
                </p>
                <p
                  className={`text-sm font-semibold tabular-nums mt-1 ${
                    Number(milestone.netChange) < 0
                      ? 'text-amber-700 dark:text-amber-400 glass:text-amber-300'
                      : 'text-emerald-700 dark:text-emerald-400 glass:text-emerald-300'
                  }`}
                >
                  {Number(milestone.netChange) > 0 ? '+' : ''}
                  {formatIndianCurrency(milestone.netChange)}
                </p>
              </div>
              <div className="bg-slate-50 dark:bg-slate-900/70 glass:bg-[#111a2e] p-3">
                <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400">
                  Crunch dates
                </p>
                <p className="text-sm font-semibold tabular-nums mt-1 text-slate-900 dark:text-white glass:text-white">
                  {milestone.crunchDateCount || 0}
                  <span className="ml-1 text-xs font-normal text-slate-500 dark:text-slate-400">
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
                    <stop offset="5%" stopColor={chartTheme.accentStart} stopOpacity={0.28} />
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
                    stroke="#e11d48"
                    strokeDasharray="4 4"
                    strokeWidth={1.5}
                  />
                )}
                <Area
                  type="monotone"
                  dataKey="projectedBalance"
                  name="Projected Balance"
                  stroke={chartTheme.accentStroke}
                  strokeWidth={2}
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
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300 glass:text-amber-200 flex items-center gap-2">
                  <ExclamationTriangleIcon className="h-4 w-4" aria-hidden="true" />
                  <span>Upcoming Crunch Dates</span>
                </p>
                {crunchDates.length > 4 && (
                  <button
                    type="button"
                    onClick={() => navigate('/bills')}
                    className="text-xs font-medium text-teal-700 dark:text-sky-400 glass:text-sky-300 hover:underline"
                  >
                    View all {crunchDates.length} →
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {crunchDates.slice(0, 4).map((cd) => (
                  <div
                    key={cd.date}
                    className="glass-subcard p-3 flex flex-col justify-between gap-2 border-l-2 border-l-amber-500"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 dark:text-white glass:text-white tabular-nums">
                          {formatShortDateLabel(cd.date)} · Outflow {formatIndianCurrency(cd.totalOutflow)}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400 truncate mt-0.5">
                          {(cd.events || []).map((e) => e.title).join(', ')}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-semibold tabular-nums shrink-0 ${
                          Number(cd.projectedBalance) < 0
                            ? 'text-rose-600 dark:text-rose-400 glass:text-rose-300'
                            : 'text-slate-800 dark:text-slate-200 glass:text-white'
                        }`}
                      >
                        {formatIndianCurrency(cd.projectedBalance)}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {(cd.reasons || []).map((reason) => (
                        <span
                          key={reason}
                          className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-amber-100/80 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200 glass:bg-amber-400/15 glass:text-amber-200"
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
            <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400">
              Baseline: {formatIndianCurrency(runway.startingPosition)} — {runway.startingPositionNote}
            </p>
          )}
        </div>
      )}
    </section>
  );
};

export default SafeToSpendRunway;
