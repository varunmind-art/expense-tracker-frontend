import { useState, useEffect, useMemo } from 'react';
import { flushSync } from 'react-dom';
import { PlusIcon } from '@heroicons/react/24/outline';
import api from '../../api/client';
import toast from 'react-hot-toast';
import ExpenseChart from './ExpenseChart';
import TrendChart from './TrendChart';
import TopCategories from './TopCategories';
import TopMerchants from './TopMerchants';
import BudgetProgress from './BudgetProgress';
import MonthlyFlowCard from './MonthlyFlowCard';
import SafeToSpendRunway from './SafeToSpendRunway';
import SubscriptionRadarWidget from './SubscriptionRadarWidget';
import WatchlistWidget from './WatchlistWidget';
import SavingsRateRing from './SavingsRateRing';
import SavingsBreakdown from './SavingsBreakdown';
import CategoryTransactionsDrawer from './CategoryTransactionsDrawer';
import PaymentMethodBreakdown from './PaymentMethodBreakdown';
import ExpenseForm from '../Expenses/ExpenseForm';
import QuickEntryBar from '../Expenses/QuickEntryBar';
import DashboardLookToggle from '../Common/DashboardLookToggle';
import { formatIndianCurrency } from '../../utils/helpers';
import {
  resolveWindow,
  formatMonthDisplay,
  buildDashboardMonthOptions,
} from '../../utils/dateWindow.js';
import { runViewTransition } from '../../utils/viewTransitions';
import { resolveEnergyMood } from '../../utils/energyState';
import { useTheme } from '../../context/ThemeContext';
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';

const Dashboard = () => {
  const { setEnergyMood, isClassicLook } = useTheme();
  const [expenses, setExpenses] = useState([]);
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
  const [submitting, setSubmitting] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState(null);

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
  const categoryCount = new Set(expenses.map((e) => e.categoryId)).size;
  const avgPerTxn = expenses.length > 0 ? totalSpent / expenses.length : 0;

  const animatedTotalSpent = useAnimatedNumber(totalSpent);
  const animatedTxCount = useAnimatedNumber(expenses.length);
  const animatedCategoryCount = useAnimatedNumber(categoryCount);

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
    return (
      <div className="text-center py-12 text-sm text-slate-600 dark:text-slate-300 glass:text-slate-300">
        Loading dashboard...
      </div>
    );
  }

  const handlePeriodChange = (nextFilter) => {
    runViewTransition(() => {
      flushSync(() => setFilter(nextFilter));
    });
  };

  const periodDisplayLabel =
    dateWindow?.granularity === 'week'
      ? 'This Week'
      : dateWindow?.monthLabel
        ? formatMonthDisplay(dateWindow.monthLabel)
        : dateWindow?.label || '';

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
          <select
            value={filter}
            onChange={(e) => handlePeriodChange(e.target.value)}
            aria-label="Dashboard period"
            className="px-3 py-2 text-sm font-medium glass-input touch-target"
          >
            <optgroup label="Quick views">
              <option value="this-week">This Week</option>
              <option value="this-month">
                This Month ({formatMonthDisplay(monthOptions.thisMonthLabel)})
              </option>
              <option value="last-month">
                Last Month ({formatMonthDisplay(monthOptions.lastMonthLabel)})
              </option>
            </optgroup>
            {monthOptions.otherMonths.length > 0 && (
              <optgroup label="Months with data">
                {monthOptions.otherMonths.map((monthKey) => (
                  <option key={monthKey} value={monthKey}>
                    {formatMonthDisplay(monthKey)}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm glass-btn-primary touch-target"
          >
            <PlusIcon className="h-4 w-4" aria-hidden="true" />
            <span>Add Entry</span>
          </button>
        </div>
      </div>

      <QuickEntryBar onCreated={() => setRefreshKey((k) => k + 1)} />

      {/* Asymmetric primary overview: 2:1 Monthly Flow + Savings Rate */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <MonthlyFlowCard summary={summary} />
        </div>
        <SavingsRateRing summary={summary} />
      </div>

      {isClassicLook ? (
        <>
          <SafeToSpendRunway cashflow={cashflow} />

          <div className="snap-rail md:grid-cols-3 md:gap-4">
            <div data-spotlight="spent" className="glass-surface cq-card p-4 glass:p-5">
              <p className="text-sm text-gray-500 dark:text-gray-400 glass:font-medium glass:text-glass-on-surface-variant glass-text-shadow">
                Total spent
              </p>
              <p className="kpi-hero text-gray-800 dark:text-white glass:text-white mt-1 glass-text-shadow">
                {formatIndianCurrency(animatedTotalSpent)}
              </p>
            </div>
            <div className="glass-surface cq-card p-4 glass:p-5">
              <p className="text-sm text-gray-500 dark:text-gray-400 glass:font-medium glass:text-glass-on-surface-variant glass-text-shadow">
                Transactions
              </p>
              <p className="kpi-hero text-gray-800 dark:text-white glass:text-white mt-1 glass-text-shadow">
                {Math.round(animatedTxCount)}
              </p>
            </div>
            <div className="glass-surface cq-card p-4 glass:p-5">
              <p className="text-sm text-gray-500 dark:text-gray-400 glass:font-medium glass:text-glass-on-surface-variant glass-text-shadow">
                Categories used
              </p>
              <p className="kpi-hero text-gray-800 dark:text-white glass:text-white mt-1 glass-text-shadow">
                {Math.round(animatedCategoryCount)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ExpenseChart expenses={expenses} onSelectCategory={setSelectedCategory} />
            <TrendChart expenses={expenses} />
          </div>
        </>
      ) : (
        <>
          {/* Asymmetric spending snapshot: dominant Total Spent (2 cols) + compact supporting counts (1+1 cols) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div
              data-spotlight="spent"
              className="glass-surface cq-card col-span-2 p-4 sm:p-6 flex flex-wrap items-end justify-between gap-4"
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

            <div className="glass-surface cq-card p-4 sm:p-6 flex flex-col justify-between">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 glass:text-slate-400">
                Transactions
              </p>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <p className="text-2xl font-bold text-slate-900 dark:text-white glass:text-white tabular-nums">
                  {Math.round(animatedTxCount)}
                </p>
                <span className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400">
                  logged
                </span>
              </div>
            </div>

            <div className="glass-surface cq-card p-4 sm:p-6 flex flex-col justify-between">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 glass:text-slate-400">
                Categories
              </p>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <p className="text-2xl font-bold text-slate-900 dark:text-white glass:text-white tabular-nums">
                  {Math.round(animatedCategoryCount)}
                </p>
                <span className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400">
                  active
                </span>
              </div>
            </div>
          </div>

          <SafeToSpendRunway cashflow={cashflow} />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5">
              <ExpenseChart expenses={expenses} onSelectCategory={setSelectedCategory} />
            </div>
            <div className="lg:col-span-7">
              <TrendChart expenses={expenses} />
            </div>
          </div>
        </>
      )}

      <PaymentMethodBreakdown
        expenses={expenses}
        accounts={accounts}
        periodLabel={periodDisplayLabel}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <TopCategories expenses={expenses} onSelectCategory={setSelectedCategory} />
        <TopMerchants key={refreshKey} month={dateWindow.monthLabel} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <BudgetProgress expenses={expenses} budgets={budgets} window={dateWindow} />
        <SavingsBreakdown summary={summary} />
      </div>

      <SubscriptionRadarWidget radar={subscriptionRadar} />

      <WatchlistWidget month={dateWindow.monthLabel} categories={categories} />

      <CategoryTransactionsDrawer
        categoryName={selectedCategory}
        expenses={expenses}
        periodLabel={periodDisplayLabel}
        onClose={() => setSelectedCategory(null)}
      />

      <ExpenseForm
        isOpen={showForm}
        onClose={() => setShowForm(false)}
        onSubmit={handleAddExpense}
        initialData={null}
        categories={categories}
        accounts={accounts}
        isLoading={submitting}
      />
    </div>
  );
};

export default Dashboard;
