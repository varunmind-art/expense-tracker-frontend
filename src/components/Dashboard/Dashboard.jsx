import { useState, useEffect, useMemo, useRef } from 'react';
import { flushSync } from 'react-dom';
import {
  BanknotesIcon,
  CalendarDaysIcon,
  ChevronDownIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  TableCellsIcon,
} from '@heroicons/react/24/outline';
import api from '../../api/client';
import toast from 'react-hot-toast';
import ExpenseChart from './ExpenseChart';
import TrendChart from './TrendChart';
import TopCategories from './TopCategories';
import TopMerchants from './TopMerchants';
import BudgetProgress from './BudgetProgress';
import MonthlyFlowCard from './MonthlyFlowCard';
import MonthlySpendingChart from './MonthlySpendingChart';
import SafeToSpendRunway from './SafeToSpendRunway';
import SubscriptionRadarWidget from './SubscriptionRadarWidget';
import WatchlistWidget from './WatchlistWidget';
import SavingsBreakdown from './SavingsBreakdown';
import CategoryTransactionsDrawer from './CategoryTransactionsDrawer';
import PaymentMethodBreakdown from './PaymentMethodBreakdown';
import ExpenseForm from '../Expenses/ExpenseForm';
import QuickEntryBar from '../Expenses/QuickEntryBar';
import DashboardLookToggle from '../Common/DashboardLookToggle';
import SegmentedControl from '../Common/SegmentedControl';
import SplitButton from '../Common/SplitButton';
import FloatingPopover from '../Common/FloatingPopover';
import { DashboardSkeleton } from '../Common/Skeleton';
import { formatIndianCurrency } from '../../utils/helpers';
import {
  resolveWindow,
  formatMonthDisplay,
  buildDashboardMonthOptions,
} from '../../utils/dateWindow.js';
import { resolveFilterForMonth } from '../../utils/monthlySpending';
import { runViewTransition } from '../../utils/viewTransitions';
import { resolveEnergyMood } from '../../utils/energyState';
import { openCommandPalette } from '../../utils/quickAddParser';
import { useTheme } from '../../context/ThemeContext';
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';
import { useViewNavigate } from '../../hooks/useViewNavigate';

const Dashboard = () => {
  const { setEnergyMood, isClassicLook } = useTheme();
  const navigate = useViewNavigate();
  const [expenses, setExpenses] = useState([]);
  const [allExpenses, setAllExpenses] = useState([]);
  const [monthlyHistoryLoading, setMonthlyHistoryLoading] = useState(true);
  const [monthlyHistoryError, setMonthlyHistoryError] = useState(null);
  const monthlyHistoryReqIdRef = useRef(0);
  const [budgets, setBudgets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [availableMonths, setAvailableMonths] = useState([]);
  const [summary, setSummary] = useState(null);
  const [cashflow, setCashflow] = useState(null);
  const [subscriptionRadar, setSubscriptionRadar] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('this-month');
  const [showForm, setShowForm] = useState(false);
  const [formInitialData, setFormInitialData] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [monthPopoverOpen, setMonthPopoverOpen] = useState(false);
  const monthPopoverBtnRef = useRef(null);

  const dateWindow = useMemo(() => resolveWindow(filter), [filter]);
  const monthOptions = useMemo(
    () => buildDashboardMonthOptions(availableMonths),
    [availableMonths]
  );

  useEffect(() => {
    let cancelled = false;
    api
      .get('/dashboard/months')
      .then((res) => {
        if (!cancelled && Array.isArray(res.data?.months)) {
          setAvailableMonths(res.data.months);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  // Load all logged expenses independently for the month-on-month spending bar chart
  useEffect(() => {
    const reqId = ++monthlyHistoryReqIdRef.current;
    api
      .get('/expenses', { params: { type: 'EXPENSE' } })
      .then((res) => {
        if (monthlyHistoryReqIdRef.current !== reqId) return;
        setAllExpenses(Array.isArray(res.data) ? res.data : []);
        setMonthlyHistoryError(null);
        setMonthlyHistoryLoading(false);
      })
      .catch((err) => {
        if (monthlyHistoryReqIdRef.current !== reqId) return;
        setMonthlyHistoryError(err?.response?.data?.error || err?.message || 'Failed to load monthly spending');
        setMonthlyHistoryLoading(false);
      });
    return () => {
      monthlyHistoryReqIdRef.current += 1;
    };
  }, [refreshKey]);

  const handleRetryMonthlyHistory = async () => {
    const reqId = ++monthlyHistoryReqIdRef.current;
    setMonthlyHistoryLoading(true);
    setMonthlyHistoryError(null);
    try {
      const res = await api.get('/expenses', {
        params: { type: 'EXPENSE' },
        skipCache: true,
      });
      if (monthlyHistoryReqIdRef.current !== reqId) return;
      setAllExpenses(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      if (monthlyHistoryReqIdRef.current !== reqId) return;
      setMonthlyHistoryError(err?.response?.data?.error || err?.message || 'Failed to load monthly spending');
    } finally {
      if (monthlyHistoryReqIdRef.current === reqId) {
        setMonthlyHistoryLoading(false);
      }
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (!dateWindow) {
          toast.error('Invalid date range');
          setLoading(false);
          return;
        }

        const startDate = dateWindow.start;
        const endDate = dateWindow.end;
        const monthStr = dateWindow.monthLabel;

        const [expRes, budRes, catRes, sumRes, accRes, cashflowRes, radarRes] = await Promise.all([
          api.get('/expenses', {
            params: {
              startDate: startDate.toISOString(),
              endDate: endDate.toISOString(),
              type: 'EXPENSE',
            },
          }),
          api.get('/budgets'),
          api.get('/categories'),
          api.get('/dashboard/summary', { params: { month: monthStr } }),
          api.get('/accounts').catch(() => ({ data: [] })),
          api
            .get('/insights/cashflow', { params: { month: monthStr, horizonDays: 90 } })
            .catch(() => ({ data: null })),
          api.get('/insights/subscriptions').catch(() => ({ data: null })),
        ]);
        if (cancelled) return;
        setExpenses(expRes.data);
        setBudgets(budRes.data);
        setCategories(catRes.data);
        setSummary(sumRes.data);
        setAccounts(accRes.data || []);
        setCashflow(cashflowRes.data || null);
        setSubscriptionRadar(radarRes.data || null);
      } catch (error) {
        console.error(error);
        if (!cancelled) toast.error('Failed to load dashboard data');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [dateWindow, refreshKey]);

  useEffect(() => {
    setEnergyMood(resolveEnergyMood(summary));
    return () => setEnergyMood('neutral');
  }, [summary, setEnergyMood]);

  const totalSpent = expenses.reduce((sum, e) => sum + parseFloat(e.amount || 0), 0);
  const avgPerTxn = expenses.length > 0 ? totalSpent / expenses.length : 0;

  const animatedTotalSpent = useAnimatedNumber(totalSpent);

  const handleAddExpense = async (data) => {
    setSubmitting(true);
    try {
      await api.post('/expenses', data);
      toast.success(data.type === 'SAVINGS' ? 'Savings logged!' : 'Expense added!');
      setShowForm(false);
      setRefreshKey((k) => k + 1);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to add');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <DashboardSkeleton />;
  }

  const handlePeriodChange = (nextFilter) => {
    setMonthPopoverOpen(false);
    runViewTransition(() => {
      flushSync(() => setFilter(nextFilter));
    });
  };

  const handleSelectHistoryMonth = (monthKey) => {
    const nextFilter = resolveFilterForMonth(monthKey, monthOptions);
    if (nextFilter && nextFilter !== filter) {
      handlePeriodChange(nextFilter);
    }
  };

  const periodDisplayLabel =
    dateWindow?.granularity === 'week'
      ? 'This Week'
      : dateWindow?.monthLabel
        ? formatMonthDisplay(dateWindow.monthLabel)
        : dateWindow?.label || '';

  const isHistoricalMonth =
    filter !== 'this-week' && filter !== 'this-month' && filter !== 'last-month';

  const quickPeriodOptions = [
    { value: 'this-week', label: 'Week' },
    { value: 'this-month', label: 'This Month' },
    { value: 'last-month', label: 'Last Month' },
  ];

  const openEntryModal = (prefill = null) => {
    setFormInitialData(prefill);
    setShowForm(true);
  };

  return (
    <div className="dashboard-stage space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="page-title text-slate-900 dark:text-white glass:text-white">
            Dashboard
          </h1>
          {periodDisplayLabel && (
            <p className="text-sm text-slate-500 dark:text-slate-400 glass:text-slate-400 mt-1">
              Overview for {periodDisplayLabel}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <DashboardLookToggle />
          <SegmentedControl
            size="sm"
            ariaLabel="Quick dashboard period"
            options={quickPeriodOptions}
            value={isHistoricalMonth ? '' : filter}
            onChange={handlePeriodChange}
          />
          {monthOptions.otherMonths.length > 0 && (
            <>
              <button
                ref={monthPopoverBtnRef}
                type="button"
                onClick={() => setMonthPopoverOpen((o) => !o)}
                aria-expanded={monthPopoverOpen}
                aria-haspopup="dialog"
                className={`touch-target inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                  isHistoricalMonth
                    ? 'bg-teal-50 text-teal-800 border-teal-200 dark:bg-sky-500/15 dark:text-sky-200 dark:border-sky-400/35 glass:bg-white/15 glass:text-white glass:border-white/25'
                    : 'glass-btn-ghost'
                }`}
              >
                <CalendarDaysIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{isHistoricalMonth ? formatMonthDisplay(filter) : 'History'}</span>
                <ChevronDownIcon className="h-3.5 w-3.5 opacity-75" aria-hidden="true" />
              </button>
              <FloatingPopover
                open={monthPopoverOpen}
                onClose={() => setMonthPopoverOpen(false)}
                triggerRef={monthPopoverBtnRef}
                panelWidth={224}
                panelHeight={280}
                align="right"
                ariaLabel="Select historical month"
                className="p-1.5 overflow-y-auto"
              >
                <p className="px-2.5 py-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 glass:text-slate-400">
                  Months with data
                </p>
                <div className="space-y-0.5">
                  {monthOptions.otherMonths.map((monthKey) => {
                    const active = filter === monthKey;
                    return (
                      <button
                        key={monthKey}
                        type="button"
                        onClick={() => handlePeriodChange(monthKey)}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                          active
                            ? 'bg-teal-50 text-teal-800 dark:bg-sky-500/20 dark:text-sky-200 glass:bg-white/15 glass:text-white'
                            : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70 glass:text-slate-200 glass:hover:bg-white/10'
                        }`}
                      >
                        {formatMonthDisplay(monthKey)}
                      </button>
                    );
                  })}
                </div>
              </FloatingPopover>
            </>
          )}
          <SplitButton
            label="Add Expense"
            icon={PlusIcon}
            onClick={() => openEntryModal({ type: 'EXPENSE' })}
            menuAriaLabel="More add options"
            items={[
              {
                id: 'add-savings',
                label: 'Log Savings',
                icon: BanknotesIcon,
                onClick: () => openEntryModal({ type: 'SAVINGS' }),
              },
              {
                id: 'quick-command',
                label: 'Quick Command',
                icon: MagnifyingGlassIcon,
                shortcut: '⌘K',
                onClick: () => openCommandPalette(),
              },
              {
                id: 'open-ledger',
                label: 'Open Full Ledger',
                icon: TableCellsIcon,
                dividerBefore: true,
                onClick: () => navigate('/expenses'),
              },
            ]}
          />
        </div>
      </div>

      <QuickEntryBar
        onCreated={() => setRefreshKey((k) => k + 1)}
        onPrefillEdit={(parsed) => openEntryModal(parsed)}
      />

      {/* Primary Bento overview: Monthly Flow + Total Spent on left, Month-on-Month Spending bar chart on right */}
      <div className="stagger-children grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-6 xl:col-span-5 flex flex-col gap-4 sm:gap-6">
          <div className="flex-1">
            <MonthlyFlowCard summary={summary} />
          </div>
          <div
            data-spotlight="spent"
            className="glass-surface cq-card p-4 sm:p-6 flex flex-wrap items-end justify-between gap-4"
          >
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 glass:text-slate-400">
                Total spent · {periodDisplayLabel}
              </p>
              <p className="kpi-hero text-slate-900 dark:text-white glass:text-white mt-2">
                {formatIndianCurrency(animatedTotalSpent)}
              </p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400">
                Avg per entry
              </p>
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 glass:text-white tabular-nums mt-1">
                {expenses.length > 0 ? formatIndianCurrency(avgPerTxn) : '—'}
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 xl:col-span-7">
          <MonthlySpendingChart
            expenses={allExpenses}
            selectedMonthKey={dateWindow?.monthLabel}
            onSelectMonth={handleSelectHistoryMonth}
            loading={monthlyHistoryLoading}
            error={monthlyHistoryError}
            onRetry={handleRetryMonthlyHistory}
          />
        </div>
      </div>

      <SafeToSpendRunway cashflow={cashflow} />

      {isClassicLook ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <ExpenseChart expenses={expenses} onSelectCategory={setSelectedCategory} />
          <TrendChart expenses={expenses} />
        </div>
      ) : (
        <div className="stagger-children grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5">
            <ExpenseChart expenses={expenses} onSelectCategory={setSelectedCategory} />
          </div>
          <div className="lg:col-span-7">
            <TrendChart expenses={expenses} />
          </div>
        </div>
      )}

      <PaymentMethodBreakdown
        expenses={expenses}
        accounts={accounts}
        periodLabel={periodDisplayLabel}
      />

      <div className="stagger-children grid grid-cols-1 lg:grid-cols-2 gap-6">
        <TopCategories expenses={expenses} onSelectCategory={setSelectedCategory} />
        <TopMerchants key={refreshKey} month={dateWindow.monthLabel} />
      </div>

      <div className="stagger-children grid grid-cols-1 lg:grid-cols-2 gap-6">
        <BudgetProgress expenses={expenses} budgets={budgets} window={dateWindow} />
        <SavingsBreakdown summary={summary} />
      </div>

      {isClassicLook ? (
        <>
          <SubscriptionRadarWidget radar={subscriptionRadar} />
          <WatchlistWidget month={dateWindow.monthLabel} categories={categories} />
        </>
      ) : (
        <div className="stagger-children grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {subscriptionRadar?.summary && (
            <div className="lg:col-span-7">
              <SubscriptionRadarWidget radar={subscriptionRadar} />
            </div>
          )}
          <div className={subscriptionRadar?.summary ? 'lg:col-span-5' : 'lg:col-span-12'}>
            <WatchlistWidget month={dateWindow.monthLabel} categories={categories} />
          </div>
        </div>
      )}

      <CategoryTransactionsDrawer
        categoryName={selectedCategory}
        expenses={expenses}
        periodLabel={periodDisplayLabel}
        onClose={() => setSelectedCategory(null)}
      />

      <ExpenseForm
        isOpen={showForm}
        onClose={() => {
          setShowForm(false);
          setFormInitialData(null);
        }}
        onSubmit={handleAddExpense}
        initialData={formInitialData}
        categories={categories}
        accounts={accounts}
        isLoading={submitting}
      />
    </div>
  );
};

export default Dashboard;
