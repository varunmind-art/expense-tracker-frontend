import { useState, useEffect, useMemo } from 'react';
import { flushSync } from 'react-dom';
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
  const { setEnergyMood } = useTheme();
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

  // P0-6B: ONE window for the whole dashboard.
  const dateWindow = useMemo(() => resolveWindow(filter), [filter]);
  const monthOptions = useMemo(
    () => buildDashboardMonthOptions(availableMonths),
    [availableMonths]
  );

  // Load distinct months that have expenses/income for the period dropdown
  useEffect(() => {
    let cancelled = false;
    api
      .get('/dashboard/months')
      .then((res) => {
        if (!cancelled && Array.isArray(res.data?.months)) {
          setAvailableMonths(res.data.months);
        }
      })
      .catch(() => {
        // Non-blocking fallback: quick views still work if endpoint unavailable
      });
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

  // Sync Living Energy Canvas mood with monthly financial health
  useEffect(() => {
    setEnergyMood(resolveEnergyMood(summary));
    return () => setEnergyMood('neutral');
  }, [summary, setEnergyMood]);

  const totalSpent = expenses.reduce((sum, e) => sum + parseFloat(e.amount || 0), 0);
  const categoryCount = new Set(expenses.map((e) => e.categoryId)).size;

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
      <div className="text-center py-10 text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant">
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
        <h1 className="page-title text-gray-800 dark:text-white glass:text-white glass-text-shadow">
          Dashboard
        </h1>
        <div className="flex items-center gap-3">
          <select
            value={filter}
            onChange={(e) => handlePeriodChange(e.target.value)}
            aria-label="Dashboard period"
            className="px-3.5 py-2 text-sm font-medium glass-input touch-target"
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
            onClick={() => setShowForm(true)}
            className="px-4 py-2 text-sm glass-btn-primary touch-target"
          >
            + Add
          </button>
        </div>
      </div>

      <QuickEntryBar
        onCreated={() => setRefreshKey((k) => k + 1)}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <MonthlyFlowCard summary={summary} />
        </div>
        <SavingsRateRing summary={summary} />
      </div>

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
