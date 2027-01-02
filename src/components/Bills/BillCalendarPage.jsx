import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  BellAlertIcon,
  CalendarDaysIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ExclamationTriangleIcon,
  SparklesIcon,
} from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import api from '../../api/client';
import { formatIndianCurrency } from '../../utils/helpers';
import {
  appLocalDateString,
  appLocalMonthLabel,
  formatMonthDisplay,
} from '../../utils/dateWindow';
import {
  buildCalendarMonthGrid,
  formatBillUrgencyMeta,
  formatShortDateLabel,
  shiftMonthLabel,
} from '../../utils/phase1';
import { useViewNavigate } from '../../hooks/useViewNavigate';
import { useAuth } from '../../context/AuthContext';
import SegmentedControl from '../Common/SegmentedControl';
import FloatingPopover from '../Common/FloatingPopover';
import { SkeletonBlock } from '../Common/Skeleton';
import {
  buildDuplicateChargeKey,
  buildDuplicateInspectUrl,
  filterVisibleDuplicateCharges,
  loadDismissedDuplicateKeys,
  saveDismissedDuplicateKeys,
} from '../../utils/duplicateCharges';

const WEEKDAY_HEADERS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const SOURCE_META = Object.freeze({
  CARD_STATEMENT: {
    label: 'Card Bill',
    dot: 'bg-sky-600 glass:bg-sky-400',
    badge:
      'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/50 dark:text-sky-200 dark:border-sky-800/50 glass:bg-sky-400/15 glass:text-sky-200 glass:border-sky-300/30',
  },
  LOAN_EMI: {
    label: 'Loan EMI',
    dot: 'bg-teal-600 glass:bg-emerald-400',
    badge:
      'bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/50 dark:text-teal-200 dark:border-teal-800/50 glass:bg-teal-400/15 glass:text-teal-200 glass:border-teal-300/30',
  },
  RECURRING_RULE: {
    label: 'Recurring',
    dot: 'bg-slate-500 glass:bg-slate-300',
    badge:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700 glass:bg-white/10 glass:text-slate-200 glass:border-white/15',
  },
});

const URGENCY_BADGE_TONES = Object.freeze({
  rose: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-200 dark:border-rose-700/50 glass:bg-rose-400/15 glass:text-rose-200 glass:border-rose-300/35',
  amber:
    'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-200 dark:border-amber-700/50 glass:bg-amber-400/15 glass:text-amber-200 glass:border-amber-300/35',
  slate:
    'bg-gray-100 text-gray-700 border-gray-200 dark:bg-gray-700/60 dark:text-gray-200 dark:border-gray-600 glass:bg-white/10 glass:text-glass-on-surface-variant glass:border-white/20',
});

const BillCalendarPage = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useViewNavigate();
  const activeTab = searchParams.get('tab') === 'radar' ? 'radar' : 'calendar';

  const todayDateKey = useMemo(() => appLocalDateString(new Date()), []);
  const currentMonthLabel = useMemo(() => appLocalMonthLabel(new Date()), []);

  const [viewMode, setViewMode] = useState('month'); // 'month' | 'rolling'
  const [monthLabel, setMonthLabel] = useState(currentMonthLabel);
  const [rollingDays, setRollingDays] = useState(30);
  const [includeOverdue, setIncludeOverdue] = useState(true);
  const [selectedDateKey, setSelectedDateKey] = useState(null);
  const [dayPopoverCell, setDayPopoverCell] = useState(null);
  const dayPopoverTriggerRef = useRef(null);

  const [calendarData, setCalendarData] = useState(null);
  const [loadingBills, setLoadingBills] = useState(true);

  const [radarData, setRadarData] = useState(null);
  const [categories, setCategories] = useState([]);
  const [loadingRadar, setLoadingRadar] = useState(true);
  const [trackingMerchant, setTrackingMerchant] = useState(null);
  const [radarRefreshKey, setRadarRefreshKey] = useState(0);
  const [dismissedDupKeys, setDismissedDupKeys] = useState(() =>
    loadDismissedDuplicateKeys(user?.id)
  );
  const [prevUserId, setPrevUserId] = useState(user?.id);

  if (user?.id !== prevUserId) {
    setPrevUserId(user?.id);
    setDismissedDupKeys(loadDismissedDuplicateKeys(user?.id));
  }

  const visibleDuplicateCharges = useMemo(
    () => filterVisibleDuplicateCharges(radarData?.duplicateCharges || [], dismissedDupKeys),
    [radarData, dismissedDupKeys]
  );

  const dismissedDuplicateCount =
    (radarData?.duplicateCharges?.length || 0) - visibleDuplicateCharges.length;

  const handleDismissDuplicate = (dup) => {
    const key = buildDuplicateChargeKey(dup);
    if (!key) return;
    setDismissedDupKeys((prev) => {
      const next = new Set(prev);
      next.add(key);
      saveDismissedDuplicateKeys(user?.id, next);
      return next;
    });
    toast(
      (t) => (
        <span className="flex items-center gap-3 text-sm">
          <span>Dismissed {dup.merchant} duplicate flag</span>
          <button
            type="button"
            onClick={() => {
              setDismissedDupKeys((prev) => {
                const next = new Set(prev);
                next.delete(key);
                saveDismissedDuplicateKeys(user?.id, next);
                return next;
              });
              toast.dismiss(t.id);
            }}
            className="font-semibold text-blue-600 dark:text-blue-400 hover:underline"
          >
            Undo
          </button>
        </span>
      ),
      { duration: 5000 }
    );
  };

  const handleRestoreDismissedDuplicates = () => {
    const empty = new Set();
    setDismissedDupKeys(empty);
    saveDismissedDuplicateKeys(user?.id, empty);
    toast.success('Restored dismissed duplicate alerts');
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const params =
          viewMode === 'month'
            ? { month: monthLabel }
            : { days: rollingDays, includeOverdue: String(includeOverdue) };
        const res = await api.get('/bills/upcoming', { params });
        if (!cancelled) {
          setCalendarData(res.data);
        }
      } catch {
        if (!cancelled) toast.error('Failed to load upcoming bills');
      } finally {
        if (!cancelled) setLoadingBills(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [viewMode, monthLabel, rollingDays, includeOverdue]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [radarRes, catRes] = await Promise.all([
          api.get('/insights/subscriptions'),
          api.get('/categories'),
        ]);
        if (!cancelled) {
          setRadarData(radarRes.data);
          setCategories(catRes.data || []);
        }
      } catch {
        if (!cancelled) toast.error('Failed to load subscription radar');
      } finally {
        if (!cancelled) setLoadingRadar(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [radarRefreshKey]);

  const monthGrid = useMemo(
    () =>
      viewMode === 'month'
        ? buildCalendarMonthGrid(
            monthLabel,
            calendarData?.calendarByDate || [],
            todayDateKey
          )
        : { cells: [] },
    [viewMode, monthLabel, calendarData, todayDateKey]
  );

  const displayedDayGroups = useMemo(() => {
    const groups = calendarData?.calendarByDate || [];
    if (viewMode === 'month' && selectedDateKey) {
      return groups.filter((g) => g.date === selectedDateKey);
    }
    return groups;
  }, [calendarData, viewMode, selectedDateKey]);

  const handleTabChange = (tab) => {
    if (tab === 'radar') {
      setSearchParams({ tab: 'radar' });
    } else {
      setSearchParams({});
    }
  };

  const handleTrackAsRecurring = async (sub) => {
    if (!sub) return;
    if (sub.cadence === 'QUARTERLY') {
      toast('Quarterly schedules can be customised in Recurring Rules.');
      navigate('/recurring');
      return;
    }

    const fallbackCat =
      categories.find((c) => (c.type || 'EXPENSE') === 'EXPENSE') || categories[0];
    const targetCategoryId = sub.categoryId || fallbackCat?.id;
    if (!targetCategoryId) {
      toast.error('Create an expense category first.');
      return;
    }

    const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(sub.lastChargedDate || ''));
    const dayOfMonth = dateMatch ? Number(dateMatch[3]) : 1;
    const dayOfWeek = dateMatch
      ? new Date(
          Date.UTC(Number(dateMatch[1]), Number(dateMatch[2]) - 1, Number(dateMatch[3]))
        ).getUTCDay()
      : 1;

    setTrackingMerchant(sub.merchant);
    try {
      await api.post('/recurring-rules', {
        description: sub.merchant,
        amount: sub.latestAmount,
        frequency: sub.cadence,
        ...(sub.cadence === 'WEEKLY' ? { dayOfWeek } : { dayOfMonth }),
        categoryId: targetCategoryId,
      });
      toast.success(`Added ${sub.merchant} to Recurring Rules`);
      setRadarRefreshKey((k) => k + 1);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to create recurring rule');
    } finally {
      setTrackingMerchant(null);
    }
  };

  const summary = calendarData?.summary;

  return (
    <div className="space-y-6">
      {/* Header + Tab Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="page-title text-gray-800 dark:text-white glass:text-white glass-text-shadow">
            Bill Calendar &amp; Radar
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mt-0.5">
            Unified schedule of card statements, loan EMIs, recurring bills &amp; subscription anomalies
          </p>
        </div>

        <SegmentedControl
          ariaLabel="Bill calendar sections"
          value={activeTab}
          onChange={handleTabChange}
          options={[
            { value: 'calendar', label: 'Bill Calendar', icon: CalendarDaysIcon },
            {
              value: 'radar',
              label:
                radarData?.summary &&
                radarData.summary.priceHikeCount + visibleDuplicateCharges.length > 0
                  ? `Radar (${radarData.summary.priceHikeCount + visibleDuplicateCharges.length})`
                  : 'Subscription Radar',
              icon: SparklesIcon,
            },
          ]}
        />
      </div>

      {activeTab === 'calendar' ? (
        <div className="space-y-6">
          {/* Controls */}
          <div className="glass-surface p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <SegmentedControl
                size="sm"
                ariaLabel="Calendar view mode"
                value={viewMode}
                onChange={(nextMode) => {
                  setViewMode(nextMode);
                  setSelectedDateKey(null);
                  setDayPopoverCell(null);
                }}
                options={[
                  { value: 'month', label: 'Month Grid' },
                  { value: 'rolling', label: 'Rolling Horizon' },
                ]}
              />

              {viewMode === 'month' ? (
                <div className="inline-flex items-center gap-1 ml-1">
                  <button
                    type="button"
                    aria-label="Previous month"
                    onClick={() => {
                      setSelectedDateKey(null);
                      setDayPopoverCell(null);
                      setMonthLabel((m) => shiftMonthLabel(m, -1));
                    }}
                    className="p-1.5 rounded-lg glass-btn-ghost"
                  >
                    <ChevronLeftIcon className="h-4 w-4" />
                  </button>
                  <span className="px-3 text-sm font-semibold text-slate-900 dark:text-white glass:text-white min-w-[96px] text-center">
                    {formatMonthDisplay(monthLabel)}
                  </span>
                  <button
                    type="button"
                    aria-label="Next month"
                    onClick={() => {
                      setSelectedDateKey(null);
                      setDayPopoverCell(null);
                      setMonthLabel((m) => shiftMonthLabel(m, 1));
                    }}
                    className="p-1.5 rounded-lg glass-btn-ghost"
                  >
                    <ChevronRightIcon className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2 ml-1">
                  <SegmentedControl
                    size="sm"
                    ariaLabel="Rolling horizon days"
                    value={rollingDays}
                    onChange={setRollingDays}
                    options={[
                      { value: 30, label: '30D' },
                      { value: 60, label: '60D' },
                      { value: 90, label: '90D' },
                    ]}
                  />
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 glass:text-glass-on-surface-variant cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeOverdue}
                      onChange={(e) => setIncludeOverdue(e.target.checked)}
                      className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                    />
                    Include overdue
                  </label>
                </div>
              )}
            </div>

            <div className="inline-flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
              <BellAlertIcon className="h-4 w-4 text-amber-500 glass:text-amber-300" aria-hidden="true" />
              <span>3-day email reminders active for Card Bills &amp; Loan EMIs</span>
            </div>
          </div>

          {/* Summary KPI Strip */}
          {summary && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="glass-surface p-4">
                <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                  Total due ({summary.totalCount})
                </p>
                <p className="text-xl font-bold text-gray-900 dark:text-white glass:text-white tabular-nums mt-1">
                  {formatIndianCurrency(summary.totalDue)}
                </p>
              </div>
              <div className="glass-surface p-4">
                <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                  Due within 3 days ({summary.dueWithin3DaysCount})
                </p>
                <p className="text-xl font-bold text-amber-600 dark:text-amber-400 glass:text-amber-300 tabular-nums mt-1">
                  {formatIndianCurrency(summary.dueWithin3DaysTotal)}
                </p>
              </div>
              <div className="glass-surface p-4">
                <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                  Overdue ({summary.overdueCount})
                </p>
                <p
                  className={`text-xl font-bold tabular-nums mt-1 ${
                    summary.overdueCount > 0
                      ? 'text-rose-600 dark:text-rose-400 glass:text-rose-300'
                      : 'text-gray-900 dark:text-white glass:text-white'
                  }`}
                >
                  {formatIndianCurrency(summary.overdueTotal)}
                </p>
              </div>
              <div className="glass-surface p-4 col-span-2 lg:col-span-1 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 whitespace-nowrap text-slate-600 dark:text-slate-300 glass:text-slate-300">
                    <span className="h-2 w-2 rounded-full bg-sky-600 glass:bg-sky-400 shrink-0" />
                    Card Bills ({summary.bySource?.CARD_STATEMENT?.count || 0})
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-white glass:text-white tabular-nums shrink-0">
                    {formatIndianCurrency(summary.bySource?.CARD_STATEMENT?.amount || 0)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 whitespace-nowrap text-slate-600 dark:text-slate-300 glass:text-slate-300">
                    <span className="h-2 w-2 rounded-full bg-teal-600 glass:bg-emerald-400 shrink-0" />
                    Loan EMIs ({summary.bySource?.LOAN_EMI?.count || 0})
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-white glass:text-white tabular-nums shrink-0">
                    {formatIndianCurrency(summary.bySource?.LOAN_EMI?.amount || 0)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 whitespace-nowrap text-slate-600 dark:text-slate-300 glass:text-slate-300">
                    <span className="h-2 w-2 rounded-full bg-slate-500 glass:bg-slate-300 shrink-0" />
                    Recurring ({summary.bySource?.RECURRING_RULE?.count || 0})
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-white glass:text-white tabular-nums shrink-0">
                    {formatIndianCurrency(summary.bySource?.RECURRING_RULE?.amount || 0)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Month Calendar Grid */}
          {viewMode === 'month' && monthGrid.cells.length > 0 && (
            <div className="glass-surface p-4 glass:p-5 space-y-3">
              <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                {WEEKDAY_HEADERS.map((wd) => (
                  <div key={wd} className="py-1">
                    {wd}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {monthGrid.cells.map((cell) => {
                  if (!cell.inMonth) {
                    return (
                      <div
                        key={cell.key}
                        className="h-20 sm:h-24 rounded-lg bg-slate-100/50 dark:bg-slate-800/30 glass:bg-white/[0.02]"
                      />
                    );
                  }

                  const entry = cell.entry;
                  const isSelected = selectedDateKey === cell.dateKey;
                  const sources = new Set((entry?.bills || []).map((b) => b.sourceType));

                  return (
                    <button
                      key={cell.key}
                      type="button"
                      onClick={(event) => {
                        setSelectedDateKey((cur) =>
                          cur === cell.dateKey ? null : cell.dateKey
                        );
                        if (entry?.bills?.length > 0) {
                          dayPopoverTriggerRef.current = event.currentTarget;
                          setDayPopoverCell((cur) =>
                            cur?.dateKey === cell.dateKey ? null : cell
                          );
                        } else {
                          setDayPopoverCell(null);
                        }
                      }}
                      className={`h-20 sm:h-24 rounded-lg p-2 text-left flex flex-col justify-between border transition-colors ${
                        isSelected
                          ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/40 dark:border-teal-400 glass:bg-white/15 glass:border-white/40'
                          : entry?.hasAlert
                            ? 'border-amber-300 bg-amber-50/60 dark:border-amber-600/50 dark:bg-amber-950/30 glass:border-amber-300/40 glass:bg-amber-400/10'
                            : 'border-slate-200/80 bg-white hover:bg-slate-50 dark:border-slate-700/70 dark:bg-slate-800/50 dark:hover:bg-slate-800 glass:border-white/10 glass:bg-white/[0.04] glass:hover:bg-white/10'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`text-xs font-semibold tabular-nums ${
                            cell.isToday
                              ? 'px-1.5 py-0.5 rounded-md bg-slate-900 text-white dark:bg-teal-500 dark:text-slate-950 glass:bg-white glass:text-slate-900'
                              : 'text-slate-700 dark:text-slate-200 glass:text-white'
                          }`}
                        >
                          {cell.day}
                        </span>
                        {sources.size > 0 && (
                          <div className="flex items-center gap-0.5">
                            {[...sources].map((src) => (
                              <span
                                key={src}
                                className={`h-1.5 w-1.5 rounded-full ${SOURCE_META[src]?.dot || 'bg-gray-400'}`}
                              />
                            ))}
                          </div>
                        )}
                      </div>

                      {entry ? (
                        <div className="space-y-0.5">
                          <p className="hidden sm:block text-xs font-bold text-slate-900 dark:text-white glass:text-white tabular-nums truncate">
                            {formatIndianCurrency(entry.totalAmount)}
                          </p>
                          <p className="hidden sm:block text-[10px] text-slate-500 dark:text-slate-400 glass:text-glass-on-surface-variant tabular-nums">
                            {entry.count} {entry.count === 1 ? 'bill' : 'bills'}
                          </p>
                          <span className="sm:hidden inline-flex items-center justify-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-teal-50 text-teal-800 dark:bg-sky-500/20 dark:text-sky-200 glass:bg-white/15 glass:text-white tabular-nums">
                            {entry.count}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[10px] text-transparent select-none">—</span>
                      )}
                    </button>
                  );
                })}
              </div>
              <FloatingPopover
                open={Boolean(dayPopoverCell?.entry?.bills?.length)}
                onClose={() => setDayPopoverCell(null)}
                triggerRef={dayPopoverTriggerRef}
                panelWidth={300}
                panelHeight={260}
                align="left"
                ariaLabel={
                  dayPopoverCell
                    ? `Bills on ${formatShortDateLabel(dayPopoverCell.dateKey)}`
                    : 'Day bills'
                }
                className="p-3.5 space-y-2.5 overflow-y-auto"
              >
                {dayPopoverCell?.entry && (
                  <>
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/80 dark:border-slate-700 glass:border-white/10">
                      <span className="text-xs font-semibold text-slate-900 dark:text-white glass:text-white">
                        {formatShortDateLabel(dayPopoverCell.dateKey)}
                      </span>
                      <span className="text-xs font-bold tabular-nums text-teal-700 dark:text-sky-300 glass:text-sky-300">
                        {formatIndianCurrency(dayPopoverCell.entry.totalAmount)}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {dayPopoverCell.entry.bills.map((bill) => {
                        const sourceMeta = SOURCE_META[bill.sourceType] || SOURCE_META.RECURRING_RULE;
                        return (
                          <div
                            key={bill.id}
                            className="glass-subcard px-2.5 py-2 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-medium text-slate-900 dark:text-white glass:text-white truncate">
                                {bill.title}
                              </p>
                              <span className="text-[10px] text-slate-500 dark:text-slate-400">
                                {sourceMeta.label}
                              </span>
                            </div>
                            <span className="font-semibold tabular-nums text-slate-900 dark:text-white glass:text-white shrink-0">
                              {formatIndianCurrency(bill.amount)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </FloatingPopover>
            </div>
          )}

          {/* Chronological Bill Agenda */}
          <div className="glass-surface p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="section-title text-gray-800 dark:text-white glass:text-white">
                {selectedDateKey
                  ? `Bills on ${formatShortDateLabel(selectedDateKey)}`
                  : 'Chronological Bill Agenda'}
              </h2>
              {selectedDateKey && (
                <button
                  type="button"
                  onClick={() => setSelectedDateKey(null)}
                  className="text-xs font-medium text-blue-600 dark:text-blue-400 glass:text-glass-secondary hover:underline"
                >
                  Show all dates
                </button>
              )}
            </div>

            {loadingBills ? (
              <div className="space-y-3 py-2" role="status" aria-label="Loading bills">
                <SkeletonBlock className="h-14 w-full" />
                <SkeletonBlock className="h-14 w-full" />
                <SkeletonBlock className="h-14 w-full" />
              </div>
            ) : displayedDayGroups.length === 0 ? (
              <p className="text-sm text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant py-6 text-center">
                No bills scheduled in this window.
              </p>
            ) : (
              <div className="space-y-4">
                {displayedDayGroups.map((group) => (
                  <div key={group.date} className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant px-1">
                      <span className="tabular-nums">
                        {formatShortDateLabel(group.date)} ({group.date})
                      </span>
                      <span className="tabular-nums text-gray-800 dark:text-gray-200 glass:text-white">
                        {formatIndianCurrency(group.totalAmount)}
                      </span>
                    </div>
                    <div className="space-y-2">
                      {group.bills.map((bill) => {
                        const urgencyMeta = formatBillUrgencyMeta(
                          bill.urgency,
                          bill.daysUntilDue
                        );
                        const sourceMeta = SOURCE_META[bill.sourceType] || SOURCE_META.RECURRING_RULE;
                        return (
                          <div
                            key={bill.id}
                            className="glass-subcard p-3.5 flex flex-wrap items-center justify-between gap-3"
                          >
                            <div className="space-y-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`px-2 py-0.5 text-[11px] font-medium rounded-md border ${sourceMeta.badge}`}
                                >
                                  {sourceMeta.label}
                                </span>
                                <span
                                  className={`px-2 py-0.5 text-[11px] font-medium rounded-md border tabular-nums ${
                                    URGENCY_BADGE_TONES[urgencyMeta.tone]
                                  }`}
                                >
                                  {urgencyMeta.label}
                                </span>
                                <span className="text-sm font-semibold text-gray-900 dark:text-white glass:text-white">
                                  {bill.title}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                                {bill.subtitle && <span>{bill.subtitle}</span>}
                                {Number(bill.paidAmount || 0) > 0 && (
                                  <span className="tabular-nums text-emerald-600 dark:text-emerald-400 glass:text-emerald-300">
                                    · Paid {formatIndianCurrency(bill.paidAmount)} of{' '}
                                    {formatIndianCurrency(bill.totalAmount)}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="text-right shrink-0">
                              <p className="text-base font-bold text-gray-900 dark:text-white glass:text-white tabular-nums">
                                {formatIndianCurrency(bill.amount)}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Subscription & Anomaly Radar Tab */
        <div className="space-y-6">
          {loadingRadar ? (
            <div className="glass-surface p-8 text-center text-sm text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
              Scanning expenses for subscriptions &amp; anomalies...
            </div>
          ) : (
            <>
              {radarData?.summary && (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="glass-surface p-4">
                    <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                      Detected subscriptions
                    </p>
                    <p className="text-xl font-bold text-gray-900 dark:text-white glass:text-white tabular-nums mt-1">
                      {radarData.summary.detectedCount}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant tabular-nums">
                      {radarData.summary.unregisteredCount} untracked
                    </p>
                  </div>
                  <div className="glass-surface p-4">
                    <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                      Est. monthly total
                    </p>
                    <p className="text-xl font-bold text-indigo-600 dark:text-indigo-400 glass:text-sky-300 tabular-nums mt-1">
                      {formatIndianCurrency(radarData.summary.estimatedMonthlySpend)}
                    </p>
                  </div>
                  <div className="glass-surface p-4">
                    <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                      Price hikes (&gt;10%)
                    </p>
                    <p className="text-xl font-bold text-amber-600 dark:text-amber-400 glass:text-amber-300 tabular-nums mt-1">
                      {radarData.summary.priceHikeCount}
                    </p>
                  </div>
                  <div className="glass-surface p-4">
                    <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                      Duplicate charges (48h)
                    </p>
                    <p className="text-xl font-bold text-rose-600 dark:text-rose-400 glass:text-rose-300 tabular-nums mt-1">
                      {visibleDuplicateCharges.length}
                    </p>
                  </div>
                </div>
              )}

              {/* Silent Price Hikes */}
              <div className="glass-surface p-5 space-y-3">
                <h2 className="section-title text-gray-800 dark:text-white glass:text-white flex items-center gap-2">
                  <ExclamationTriangleIcon
                    className="h-5 w-5 text-amber-500 glass:text-amber-300"
                    aria-hidden="true"
                  />
                  <span>Silent Price Hikes (&gt;10%)</span>
                </h2>
                {(radarData?.priceHikes || []).length === 0 ? (
                  <p className="text-sm text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                    No subscription price increases over 10% detected.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {radarData.priceHikes.map((hike) => (
                      <div
                        key={`ph-${hike.merchant}`}
                        className="glass-subcard p-4 border border-amber-200/80 dark:border-amber-700/40 glass:border-amber-300/30 flex items-center justify-between gap-3"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-gray-900 dark:text-white glass:text-white">
                              {hike.merchant}
                            </span>
                            <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-700 glass:bg-white/10 text-slate-600 dark:text-slate-300 glass:text-slate-300">
                              {hike.cadence}
                            </span>
                          </div>
                          <p className="text-xs text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant tabular-nums">
                            {formatIndianCurrency(hike.previousAmount)} ({formatShortDateLabel(hike.previousDate)}) →{' '}
                            <strong className="text-gray-900 dark:text-white glass:text-white">
                              {formatIndianCurrency(hike.latestAmount)}
                            </strong>{' '}
                            ({formatShortDateLabel(hike.latestDate)})
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="inline-block px-2 py-0.5 text-xs font-semibold rounded-md bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200 glass:bg-amber-400/20 glass:text-amber-200 tabular-nums">
                            +{hike.increasePct}%
                          </span>
                          <p className="text-[11px] text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant tabular-nums mt-1">
                            +{formatIndianCurrency(hike.annualizedExtraCost)} / yr
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Duplicate Charges */}
              <div className="glass-surface p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="section-title text-gray-800 dark:text-white glass:text-white">
                    Possible Duplicate Charges (within 48h)
                  </h2>
                  {dismissedDuplicateCount > 0 && (
                    <button
                      type="button"
                      onClick={handleRestoreDismissedDuplicates}
                      className="text-xs font-medium text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-white glass:text-glass-on-surface-variant glass:hover:text-white underline"
                    >
                      {dismissedDuplicateCount} dismissed · Restore
                    </button>
                  )}
                </div>
                {visibleDuplicateCharges.length === 0 ? (
                  <p className="text-sm text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                    {dismissedDuplicateCount > 0
                      ? 'All flagged duplicate charges have been marked as genuine.'
                      : `No duplicate charges flagged in the last ${radarData?.duplicateLookbackDays || 30} days.`}
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {visibleDuplicateCharges.map((dup, idx) => (
                      <div
                        key={buildDuplicateChargeKey(dup) || `dup-row-${dup.merchant}-${idx}`}
                        className="glass-subcard p-4 border border-rose-200/80 dark:border-rose-700/40 glass:border-rose-300/30 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-gray-900 dark:text-white glass:text-white">
                              {dup.merchant}
                            </span>
                            <span className="px-2 py-0.5 text-xs font-medium rounded-md bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-200 glass:bg-rose-400/20 glass:text-rose-200 tabular-nums">
                              {dup.hoursApart}h apart
                            </span>
                          </div>
                          <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant tabular-nums">
                            1st: {formatShortDateLabel(dup.firstExpense?.dateKey)}
                            {dup.firstExpense?.note ? ` (${dup.firstExpense.note})` : ''} · 2nd:{' '}
                            {formatShortDateLabel(dup.secondExpense?.dateKey)}
                            {dup.secondExpense?.note ? ` (${dup.secondExpense.note})` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <span className="text-base font-bold text-rose-600 dark:text-rose-400 glass:text-rose-300 tabular-nums">
                            {formatIndianCurrency(dup.amount)}
                          </span>
                          <button
                            type="button"
                            onClick={() => navigate(buildDuplicateInspectUrl(dup))}
                            className="px-3 py-1.5 text-xs font-medium glass-btn-ghost"
                          >
                            Inspect
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDismissDuplicate(dup)}
                            title="Mark as genuine and remove from duplicate alerts"
                            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 glass:border-white/20 glass:bg-white/[0.06] glass:text-white/80 glass:hover:bg-white/15 glass:hover:text-white transition"
                          >
                            Dismiss
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Detected Subscriptions */}
              <div className="glass-surface p-5 space-y-3">
                <h2 className="section-title text-gray-800 dark:text-white glass:text-white">
                  Detected Subscriptions
                </h2>
                {(radarData?.detectedSubscriptions || []).length === 0 ? (
                  <p className="text-sm text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                    No recurring subscription cadences detected yet.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {radarData.detectedSubscriptions.map((sub) => (
                      <div
                        key={`sub-${sub.merchant}-${sub.cadence}`}
                        className="glass-subcard p-4 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-gray-900 dark:text-white glass:text-white">
                              {sub.merchant}
                            </span>
                            <span className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200 glass:bg-white/10 glass:text-slate-200">
                              {sub.cadence}
                            </span>
                            <span className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300 glass:bg-white/10 glass:text-slate-300">
                              {sub.confidence} confidence
                            </span>
                            {sub.isRegistered ? (
                              <span className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-200 glass:bg-emerald-400/15 glass:text-emerald-200">
                                Tracked
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200 glass:bg-amber-400/15 glass:text-amber-200">
                                Unregistered
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant tabular-nums">
                            Last charged {formatShortDateLabel(sub.lastChargedDate)} · Next expected{' '}
                            {formatShortDateLabel(sub.nextExpectedDate)} ·{' '}
                            {formatIndianCurrency(sub.annualizedCost)} / yr
                          </p>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <div className="text-right">
                            <p className="text-base font-bold text-gray-900 dark:text-white glass:text-white tabular-nums">
                              {formatIndianCurrency(sub.latestAmount)}
                            </p>
                            <p className="text-[11px] text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant tabular-nums">
                              ~{formatIndianCurrency(sub.monthlyEquivalent)} / mo
                            </p>
                          </div>
                          {!sub.isRegistered && (
                            <button
                              type="button"
                              disabled={trackingMerchant === sub.merchant}
                              onClick={() => handleTrackAsRecurring(sub)}
                              className="px-3 py-1.5 text-xs font-semibold glass-btn-primary disabled:opacity-50"
                            >
                              {trackingMerchant === sub.merchant
                                ? 'Tracking...'
                                : 'Track as Recurring'}
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default BillCalendarPage;
