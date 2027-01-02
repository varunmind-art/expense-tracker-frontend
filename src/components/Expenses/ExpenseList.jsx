import { useState, useEffect, useMemo, useRef } from 'react';
import { flushSync } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import {
  AdjustmentsHorizontalIcon,
  ArrowDownTrayIcon,
  BanknotesIcon,
  BuildingLibraryIcon,
  MagnifyingGlassIcon,
  PencilSquareIcon,
  PlusIcon,
  ScissorsIcon,
  TrashIcon,
  CheckCircleIcon,
} from '@heroicons/react/24/outline';
import api from '../../api/client';
import toast from 'react-hot-toast';
import ExpenseForm from './ExpenseForm';
import ExpenseTrendChart from './ExpenseTrendChart';
import PaymentInsights from './PaymentInsights';
import SplitExpenseModal from './SplitExpenseModal';
import QuickEntryBar from './QuickEntryBar';
import { LedgerTableSkeleton } from '../Common/Skeleton';
import SegmentedControl from '../Common/SegmentedControl';
import SearchableCombobox from '../Common/SearchableCombobox';
import SplitButton from '../Common/SplitButton';
import KebabMenu from '../Common/KebabMenu';
import FilterChip from '../Common/FilterChip';
import Breadcrumbs from '../Common/Breadcrumbs';
import ResponsiveSheet from '../Common/ResponsiveSheet';
import SlideOverDrawer from '../Common/SlideOverDrawer';
import { formatIndianCurrency } from '../../utils/helpers';
import { extractExpenseTags } from '../../utils/phase2';
import { usePaymentModes } from '../../context/PaymentModesContext';
import { useAuth } from '../../context/AuthContext';
import { useConfirm } from '../../context/ConfirmContext';
import { runViewTransition } from '../../utils/viewTransitions';
import { openCommandPalette } from '../../utils/quickAddParser';
import { isLikelyEmiText, suggestLoanForTransaction } from '../../utils/emiDetection';
import { buildActiveExpenseFilterChips } from '../../utils/uiPrimitives';
import {
  buildDuplicateChargeKeyFromIds,
  loadDismissedDuplicateKeys,
  parseHighlightIds,
  saveDismissedDuplicateKeys,
} from '../../utils/duplicateCharges';
import {
  MONTH_OPTIONS,
  availableYears,
  filterExpenses,
  hasActiveFilters,
  sortExpenses,
  summarizeTransactions,
} from '../../utils/expenseFilters';

const ExpenseList = () => {
  const { user } = useAuth();
  const confirm = useConfirm();
  const { paymentModes, getModeDisplay } = usePaymentModes();
  const [searchParams, setSearchParams] = useSearchParams();
  const paramMerchant = searchParams.get('merchant') || '';
  const paramCategory = searchParams.get('category') || '';
  const paramChannel = searchParams.get('channel') || '';
  const paramAccount = searchParams.get('account') || '';
  const paramSearch = searchParams.get('search') || '';
  const paramHighlight = searchParams.get('highlight') || '';
  const paramView = searchParams.get('view') || '';
  const paramNew = searchParams.get('new');
  const paramAmount = searchParams.get('amount') || '';
  const paramNote = searchParams.get('note') || '';
  const paramType = searchParams.get('type') || '';
  const [prevParamMerchant, setPrevParamMerchant] = useState(paramMerchant);
  const [prevParamCategory, setPrevParamCategory] = useState(paramCategory);
  const [prevParamChannel, setPrevParamChannel] = useState(paramChannel);
  const [prevParamAccount, setPrevParamAccount] = useState(paramAccount);
  const [prevParamSearch, setPrevParamSearch] = useState(paramSearch);
  const [prevParamHighlight, setPrevParamHighlight] = useState(paramHighlight);
  const [prevParamView, setPrevParamView] = useState(paramView);
  const [prevNewSignature, setPrevNewSignature] = useState(null);
  const scrolledHighlightRef = useRef('');
  const [expenses, setExpenses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [merchantList, setMerchantList] = useState([]); // ⭐
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(paramSearch);
  const [filterCategory, setFilterCategory] = useState(paramCategory);
  const [filterMerchant, setFilterMerchant] = useState(paramNew === '1' ? '' : paramMerchant); // ⭐
  const [sortBy, setSortBy] = useState('date');
  const [sortOrder, setSortOrder] = useState('desc');
  const [showForm, setShowForm] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [typeTab, setTypeTab] = useState('ALL');
  const [filterMonth, setFilterMonth] = useState('');
  const [filterAccount, setFilterAccount] = useState(paramAccount);
  const [filterChannel, setFilterChannel] = useState(paramChannel);
  const [accounts, setAccounts] = useState([]);
  const [tags, setTags] = useState([]);
  const [filterTag, setFilterTag] = useState('');
  const [newTagInput, setNewTagInput] = useState('');
  const [splittingExpense, setSplittingExpense] = useState(null);
  const [loans, setLoans] = useState([]);
  const [movingToLoanExpense, setMovingToLoanExpense] = useState(null);
  const [moveLoanId, setMoveLoanId] = useState('');
  const [moveLoanKind, setMoveLoanKind] = useState('EMI');
  const [movingLoan, setMovingLoan] = useState(false);
  const [view, setView] = useState(paramView === 'insights' ? 'insights' : 'transactions');
  const [filterYear, setFilterYear] = useState('');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [inspectedExpense, setInspectedExpense] = useState(null);

  if (paramNew !== '1' && paramMerchant !== prevParamMerchant) {
    setPrevParamMerchant(paramMerchant);
    if (paramMerchant) setFilterMerchant(paramMerchant);
  }

  if (paramCategory !== prevParamCategory) {
    setPrevParamCategory(paramCategory);
    if (paramCategory) setFilterCategory(paramCategory);
  }

  if (paramChannel !== prevParamChannel) {
    setPrevParamChannel(paramChannel);
    if (paramChannel) setFilterChannel(paramChannel);
  }

  if (paramAccount !== prevParamAccount) {
    setPrevParamAccount(paramAccount);
    if (paramAccount) setFilterAccount(paramAccount);
  }

  if (paramSearch !== prevParamSearch) {
    setPrevParamSearch(paramSearch);
    setSearch(paramSearch);
  }

  if (paramHighlight !== prevParamHighlight) {
    setPrevParamHighlight(paramHighlight);
    if (paramHighlight) setView('transactions');
  }

  const highlightedIds = useMemo(() => parseHighlightIds(paramHighlight), [paramHighlight]);

  if (paramView !== prevParamView) {
    setPrevParamView(paramView);
    if (paramView === 'insights' || paramView === 'transactions') {
      setView(paramView);
    }
  }

  const newSignature =
    paramNew === '1' ? `${paramAmount}|${paramNote}|${paramMerchant}|${paramType}` : null;

  if (newSignature !== prevNewSignature) {
    setPrevNewSignature(newSignature);
    if (newSignature !== null) {
      const hasPrefill = Boolean(paramAmount || paramNote || paramMerchant || paramType);
      setEditingExpense(
        hasPrefill
          ? {
              amount: paramAmount,
              note: paramNote,
              merchant: paramMerchant,
              type: paramType === 'SAVINGS' ? 'SAVINGS' : 'EXPENSE',
            }
          : null
      );
      setShowForm(true);
    }
  }

  useEffect(() => {
    if (paramNew === '1') {
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      next.delete('amount');
      next.delete('note');
      next.delete('type');
      next.delete('merchant');
      setSearchParams(next, { replace: true });
    }
  }, [paramNew, searchParams, setSearchParams]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [expRes, catRes, merRes, accRes, tagRes, loansRes] = await Promise.all([
          api.get('/expenses'),
          api.get('/categories'),
          api.get('/merchants'),
          api.get('/accounts').catch(() => ({ data: [] })),
          api.get('/tags').catch(() => ({ data: [] })),
          api.get('/loans?active=true').catch(() => ({ data: [] })),
        ]);
        if (cancelled) return;
        setExpenses(expRes.data);
        setCategories(catRes.data);
        setMerchantList(merRes.data || []);
        setAccounts(accRes.data || []);
        setTags(tagRes.data || []);
        setLoans(loansRes.data || []);
      } catch {
        if (!cancelled) toast.error('Failed to load data');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const handleDelete = async (id) => {
    const ok = await confirm({
      title: 'Delete entry?',
      message: 'This transaction will be permanently removed from your ledger.',
      confirmLabel: 'Delete',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await api.delete(`/expenses/${id}`);
      toast.success('Deleted');
      setExpenses((prev) => prev.filter((e) => e.id !== id));
      setInspectedExpense((prev) => (prev?.id === id ? null : prev));
    } catch {
      toast.error('Delete failed');
    }
  };

  const handleSubmit = async (data) => {
    setSubmitting(true);
    try {
      if (editingExpense?.id) {
        const res = await api.put(`/expenses/${editingExpense.id}`, data);
        setExpenses((prev) => prev.map((e) => (e.id === res.data.id ? res.data : e)));
        toast.success('Updated');
      } else {
        const res = await api.post('/expenses', data);
        setExpenses((prev) => [res.data, ...prev]);
        toast.success(data.type === 'SAVINGS' ? 'Savings added!' : 'Expense added!');
      }
      // Refresh merchant & tag lists
      api.get('/merchants').then((r) => setMerchantList(r.data || []));
      api.get('/tags').then((r) => setTags(r.data || [])).catch(() => {});
      setShowForm(false);
      setEditingExpense(null);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed');
    } finally {
      setSubmitting(false);
    }
  };

  const openMoveToLoan = (expense) => {
    const match = suggestLoanForTransaction({
      amount: expense.amount,
      merchant: expense.merchant,
      note: expense.note,
      accountId: expense.accountId,
      loans,
    });
    setMoveLoanId(match?.loanId || loans[0]?.id || '');
    setMoveLoanKind('EMI');
    setMovingToLoanExpense(expense);
  };

  const handleConfirmMoveToLoan = async (event) => {
    event.preventDefault();
    if (!movingToLoanExpense || !moveLoanId) return;
    setMovingLoan(true);
    try {
      await api.post(`/expenses/${movingToLoanExpense.id}/move-to-loan`, {
        loanId: moveLoanId,
        kind: moveLoanKind,
      });
      setExpenses((prev) => prev.filter((item) => item.id !== movingToLoanExpense.id));
      toast.success('Moved to Loans!');
      setMovingToLoanExpense(null);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to move to loan');
    } finally {
      setMovingLoan(false);
    }
  };

  const handleExportCSV = async () => {
    try {
      const res = await api.get('/export/csv', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'expenses_export.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success('CSV downloaded');
      window.URL.revokeObjectURL(url);
    } catch {
      toast.error('Export failed');
    }
  };

  // Every active filter, combined with AND. Defaults are All Months / All Years,
  // so nothing that was previously visible is hidden on first load.
  const activeFilters = {
    typeTab,
    search,
    categoryId: filterCategory,
    merchant: filterMerchant,
    month: filterMonth,
    year: filterYear,
    accountId: filterAccount,
    channel: filterChannel,
    tagId: filterTag,
  };

  // Memoised on the primitive filters so the derived arrays keep a stable
  // identity: the table and the trend chart then only recompute when something
  // actually changes, not on every unrelated re-render.
  const filtered = useMemo(
    () => filterExpenses(expenses, activeFilters),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [expenses, typeTab, search, filterCategory, filterMerchant, filterMonth, filterYear, filterAccount, filterChannel, filterTag]
  );
  const sorted = useMemo(
    () => sortExpenses(filtered, { sortBy, sortOrder }),
    [filtered, sortBy, sortOrder]
  );

  const matchedHighlightCount = useMemo(
    () => (highlightedIds.size === 0 ? 0 : sorted.filter((row) => highlightedIds.has(row.id)).length),
    [highlightedIds, sorted]
  );

  useEffect(() => {
    if (loading || !paramHighlight || highlightedIds.size === 0) return;
    if (scrolledHighlightRef.current === paramHighlight) return;
    const firstMatch = sorted.find((row) => highlightedIds.has(row.id));
    if (!firstMatch) return;
    scrolledHighlightRef.current = paramHighlight;
    const frame = window.requestAnimationFrame(() => {
      const el = document.querySelector(`tr[data-expense-id="${firstMatch.id}"]`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [loading, paramHighlight, highlightedIds, sorted]);

  const clearHighlight = () => {
    scrolledHighlightRef.current = '';
    const next = new URLSearchParams(searchParams);
    next.delete('highlight');
    setSearchParams(next, { replace: true });
  };

  const inspectedPairKey = useMemo(
    () => buildDuplicateChargeKeyFromIds(Array.from(highlightedIds)),
    [highlightedIds]
  );

  const handleDismissInspectedDuplicate = () => {
    if (!inspectedPairKey) {
      clearHighlight();
      return;
    }
    const previousHighlight = paramHighlight;
    const nextKeys = loadDismissedDuplicateKeys(user?.id);
    nextKeys.add(inspectedPairKey);
    saveDismissedDuplicateKeys(user?.id, nextKeys);
    clearHighlight();

    toast(
      (t) => (
        <span className="flex items-center gap-3 text-sm">
          <span>Marked as genuine — dismissed duplicate alert</span>
          <button
            type="button"
            onClick={() => {
              const restored = loadDismissedDuplicateKeys(user?.id);
              restored.delete(inspectedPairKey);
              saveDismissedDuplicateKeys(user?.id, restored);
              if (previousHighlight) {
                const next = new URLSearchParams(searchParams);
                next.set('highlight', previousHighlight);
                setSearchParams(next, { replace: true });
              }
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

  // Years come from the transactions themselves, newest first.
  const transactionYears = availableYears(expenses);
  const selectedYear = filterYear === '' ? null : Number(filterYear);
  const yearOptions =
    selectedYear !== null && !transactionYears.includes(selectedYear)
      ? [...transactionYears, selectedYear].sort((a, b) => b - a)
      : transactionYears;

  const clearFilters = () => {
    setFilterMonth('');
    setFilterYear('');
    setFilterCategory('');
    setFilterMerchant('');
    setSearch('');
    setFilterAccount('');
    setFilterChannel('');
    setFilterTag('');
    if (searchParams.has('search') || searchParams.has('highlight')) {
      scrolledHighlightRef.current = '';
      const next = new URLSearchParams(searchParams);
      next.delete('search');
      next.delete('highlight');
      setSearchParams(next, { replace: true });
    }
  };

  const handleQuickCreateTag = async (e) => {
    e.preventDefault();
    const clean = newTagInput.trim().replace(/^#+/, '');
    if (!clean) return;
    try {
      const res = await api.post('/tags', { name: clean });
      setTags((prev) => [...prev, res.data].sort((a, b) => a.name.localeCompare(b.name)));
      setNewTagInput('');
      toast.success(`#${res.data.name} created`);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to create tag');
    }
  };

  const handleSplitsSaved = (expenseId, updatedSplits) => {
    setExpenses((prev) =>
      prev.map((item) => (item.id === expenseId ? { ...item, splits: updatedSplits } : item))
    );
    setInspectedExpense((prev) =>
      prev?.id === expenseId ? { ...prev, splits: updatedSplits } : prev
    );
  };

  const categoryFilterOptions = useMemo(
    () =>
      categories.map((c) => ({
        value: c.id,
        label: c.name,
        prefix: c.icon,
        group: c.type === 'SAVINGS' ? 'Savings' : 'Expenses',
      })),
    [categories]
  );

  const merchantFilterOptions = useMemo(
    () =>
      merchantList.map((m) => ({
        value: m.name,
        label: m.name,
      })),
    [merchantList]
  );

  const activeFilterChips = useMemo(
    () =>
      buildActiveExpenseFilterChips({
        search,
        categoryId: filterCategory,
        merchant: filterMerchant,
        month: filterMonth,
        year: filterYear,
        accountId: filterAccount,
        channel: filterChannel,
        tagId: filterTag,
        categories,
        accounts,
        tags,
        monthOptions: MONTH_OPTIONS,
        getModeDisplay,
      }),
    [
      search,
      filterCategory,
      filterMerchant,
      filterMonth,
      filterYear,
      filterAccount,
      filterChannel,
      filterTag,
      categories,
      accounts,
      tags,
      getModeDisplay,
    ]
  );

  const removeSingleFilter = (key) => {
    if (key === 'search') {
      setSearch('');
      if (searchParams.has('search')) {
        const next = new URLSearchParams(searchParams);
        next.delete('search');
        setSearchParams(next, { replace: true });
      }
    } else if (key === 'categoryId') setFilterCategory('');
    else if (key === 'merchant') setFilterMerchant('');
    else if (key === 'month') setFilterMonth('');
    else if (key === 'year') setFilterYear('');
    else if (key === 'accountId') setFilterAccount('');
    else if (key === 'channel') setFilterChannel('');
    else if (key === 'tagId') setFilterTag('');
  };

  const deepLinkBreadcrumbLabel = useMemo(() => {
    if (paramHighlight) return 'Duplicate review';
    if (paramMerchant) return paramMerchant;
    if (paramCategory) {
      const cat = categories.find((c) => c.id === paramCategory);
      return cat ? cat.name : 'Category';
    }
    if (paramAccount) {
      const acc = accounts.find((a) => a.id === paramAccount);
      return acc ? acc.name : 'Account';
    }
    if (paramChannel) return getModeDisplay(paramChannel)?.label || paramChannel;
    return '';
  }, [paramHighlight, paramMerchant, paramCategory, paramAccount, paramChannel, categories, accounts, getModeDisplay]);

  if (loading) {
    return <LedgerTableSkeleton rows={8} />;
  }

  // The summary cards follow the combined filters automatically.
  const { total: totalShown, savings: savingsShown } = summarizeTransactions(sorted);
  const filtersActive = hasActiveFilters(activeFilters);
  const nonSearchFilterCount = activeFilterChips.filter((c) => c.key !== 'search').length;

  const renderFilterSelectors = (inSheet = false) => (
    <div className={inSheet ? 'space-y-4' : 'space-y-3'}>
      <div className={inSheet ? 'space-y-3' : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3'}>
        {!inSheet && (
          <div className="sm:col-span-2 relative">
            <MagnifyingGlassIcon
              className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              placeholder="Search notes, merchant, or category..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm glass-input"
            />
          </div>
        )}
        <div>
          {inSheet && (
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Category
            </label>
          )}
          <SearchableCombobox
            ariaLabel="Filter by category"
            options={categoryFilterOptions}
            value={filterCategory}
            onChange={setFilterCategory}
            placeholder="All Categories"
            emptyOptionLabel="All Categories"
          />
        </div>
        <div>
          {inSheet && (
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Merchant
            </label>
          )}
          <SearchableCombobox
            ariaLabel="Filter by merchant"
            options={merchantFilterOptions}
            value={filterMerchant}
            onChange={setFilterMerchant}
            placeholder="All Merchants"
            emptyOptionLabel="All Merchants"
          />
        </div>
      </div>

      <div
        className={
          inSheet
            ? 'grid grid-cols-2 gap-3'
            : 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 items-center'
        }
      >
        <div>
          {inSheet && (
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Month
            </label>
          )}
          <select
            value={filterMonth}
            onChange={(e) => setFilterMonth(e.target.value)}
            aria-label="Filter by month"
            className="w-full px-3 py-2 text-sm glass-input"
          >
            {MONTH_OPTIONS.map((m) => (
              <option key={m.value || 'all'} value={m.value}>{m.label}</option>
            ))}
          </select>
        </div>
        <div>
          {inSheet && (
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Year
            </label>
          )}
          <select
            value={filterYear}
            onChange={(e) => setFilterYear(e.target.value)}
            aria-label="Filter by year"
            className="w-full px-3 py-2 text-sm glass-input"
          >
            <option value="">All Years</option>
            {yearOptions.map((y) => (
              <option key={y} value={String(y)}>{y}</option>
            ))}
          </select>
        </div>
        <div>
          {inSheet && (
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Account
            </label>
          )}
          <select
            value={filterAccount}
            onChange={(e) => setFilterAccount(e.target.value)}
            aria-label="Filter by funding account"
            className="w-full px-3 py-2 text-sm glass-input"
          >
            <option value="">All Accounts</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </div>
        <div>
          {inSheet && (
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Payment Mode
            </label>
          )}
          <select
            value={filterChannel}
            onChange={(e) => setFilterChannel(e.target.value)}
            aria-label="Filter by payment mode"
            className="w-full px-3 py-2 text-sm glass-input"
          >
            <option value="">All Modes</option>
            {paymentModes.map((mode) => (
              <option key={mode.code} value={mode.code}>
                {mode.icon ? `${mode.icon} ` : ''}{mode.label}
              </option>
            ))}
            {filterChannel &&
              !paymentModes.some(
                (m) => m.code.toUpperCase() === filterChannel.toUpperCase()
              ) && (
                <option value={filterChannel}>
                  {getModeDisplay(filterChannel).label}
                </option>
              )}
          </select>
        </div>
        <div className={inSheet ? 'col-span-2' : ''}>
          {inSheet && (
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Sort By
            </label>
          )}
          <div className="flex items-center gap-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort entries"
              className="flex-1 min-w-0 px-3 py-2 text-sm glass-input"
            >
              <option value="date">Date</option>
              <option value="amount">Amount</option>
              <option value="category">Category</option>
              <option value="merchant">Merchant</option>
            </select>
            <button
              type="button"
              onClick={() => setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
              aria-label="Toggle sort direction"
              className="px-3 py-2 text-sm glass-btn-ghost shrink-0"
            >
              {sortOrder === 'asc' ? '↑' : '↓'}
            </button>
          </div>
        </div>
        {!inSheet && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={clearFilters}
              disabled={!filtersActive}
              className="flex-1 px-3 py-2 text-xs sm:text-sm glass-btn-ghost disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              className="flex-1 px-3 py-2 text-xs sm:text-sm glass-btn-ghost whitespace-nowrap"
            >
              CSV
            </button>
          </div>
        )}
      </div>

      {/* Custom Tags filter chips */}
      <div
        className={`w-full pt-3 border-t border-slate-200/80 dark:border-slate-700 glass:border-white/10 ${
          inSheet ? 'space-y-3' : 'flex flex-wrap items-start gap-2'
        }`}
      >
        <span
          className={`text-xs font-medium text-slate-500 dark:text-slate-400 glass:text-slate-400 ${
            inSheet ? 'block' : 'pt-1 shrink-0'
          }`}
        >
          Tags:
        </span>
        <div
          className={
            inSheet
              ? 'flex flex-wrap gap-1.5'
              : 'snap-chip-rail flex-1 min-w-0 items-center'
          }
        >
          <FilterChip
            label="All"
            active={!filterTag}
            onClick={() => setFilterTag('')}
          />
          {tags.map((t) => (
            <FilterChip
              key={t.id}
              label={`#${t.name}`}
              active={filterTag === t.id}
              showCheck
              onClick={() => setFilterTag((prev) => (prev === t.id ? '' : t.id))}
            />
          ))}
        </div>
        <form
          onSubmit={handleQuickCreateTag}
          className={`flex items-center gap-2 ${inSheet ? 'w-full' : 'inline-flex ml-auto shrink-0'}`}
        >
          <input
            type="text"
            placeholder="+ New #tag"
            value={newTagInput}
            onChange={(e) => setNewTagInput(e.target.value)}
            className={`px-2 py-1 text-xs glass-input ${inSheet ? 'flex-1' : 'w-28'}`}
          />
          {newTagInput.trim() && (
            <button type="submit" className="px-2 py-1 text-xs glass-btn-ghost shrink-0">
              Add
            </button>
          )}
        </form>
      </div>
    </div>
  );

  return (
    <div>
      {deepLinkBreadcrumbLabel && (
        <Breadcrumbs
          items={[
            { label: 'Dashboard', to: '/' },
            {
              label: 'Expenses',
              onClick: () => {
                clearFilters();
                setSearchParams({}, { replace: true });
              },
            },
            { label: deepLinkBreadcrumbLabel },
          ]}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1 className="page-title text-slate-900 dark:text-white glass:text-white">
          Expenses &amp; Savings
        </h1>
        <SplitButton
          label="Add Expense"
          icon={PlusIcon}
          onClick={() => {
            setEditingExpense({ type: 'EXPENSE' });
            setShowForm(true);
          }}
          menuAriaLabel="More transaction actions"
          items={[
            {
              id: 'log-savings',
              label: 'Log Savings',
              icon: BanknotesIcon,
              onClick: () => {
                setEditingExpense({ type: 'SAVINGS' });
                setShowForm(true);
              },
            },
            {
              id: 'open-palette',
              label: 'Quick Command',
              icon: MagnifyingGlassIcon,
              shortcut: '⌘K',
              onClick: () => openCommandPalette(),
            },
            {
              id: 'export-csv',
              label: 'Export CSV',
              icon: ArrowDownTrayIcon,
              dividerBefore: true,
              onClick: handleExportCSV,
            },
          ]}
        />
      </div>

      <QuickEntryBar
        className="mb-6"
        onCreated={(created) => setExpenses((prev) => [created, ...prev])}
        onPrefillEdit={(parsed) => {
          setEditingExpense(parsed);
          setShowForm(true);
        }}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <SegmentedControl
          ariaLabel="Filter by entry type"
          value={typeTab}
          onChange={(nextKey) => runViewTransition(() => flushSync(() => setTypeTab(nextKey)))}
          options={[
            { value: 'ALL', label: 'All' },
            { value: 'EXPENSE', label: 'Expenses' },
            { value: 'SAVINGS', label: 'Savings', tone: 'emerald' },
          ]}
        />

        <SegmentedControl
          ariaLabel="Ledger view mode"
          value={view}
          onChange={(nextView) => runViewTransition(() => flushSync(() => setView(nextView)))}
          options={[
            { value: 'transactions', label: 'Transactions' },
            { value: 'insights', label: 'Payment Insights' },
          ]}
        />
      </div>

      {/* Mobile compact search + Filter Bottom Sheet trigger */}
      <div className="md:hidden mb-4 glass-surface p-3 flex items-center gap-2">
        <div className="flex-1 relative min-w-0">
          <MagnifyingGlassIcon
            className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            placeholder="Search notes, merchant..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm glass-input"
          />
        </div>
        <button
          type="button"
          onClick={() => setMobileFiltersOpen(true)}
          className={`touch-target inline-flex items-center gap-1.5 px-3 py-2 text-sm rounded-lg border font-medium shrink-0 transition-colors ${
            nonSearchFilterCount > 0
              ? 'bg-teal-50 text-teal-800 border-teal-200 dark:bg-sky-500/15 dark:text-sky-200 dark:border-sky-400/35 glass:bg-sky-400/15 glass:text-sky-100 glass:border-sky-300/35'
              : 'glass-btn-ghost'
          }`}
        >
          <AdjustmentsHorizontalIcon className="h-4 w-4" aria-hidden="true" />
          <span>Filters</span>
          {nonSearchFilterCount > 0 && (
            <span className="px-1.5 py-0.5 text-[11px] font-semibold rounded-md bg-teal-600 text-white dark:bg-sky-400 dark:text-slate-950 tabular-nums">
              {nonSearchFilterCount}
            </span>
          )}
        </button>
      </div>

      {/* Desktop full filter grid */}
      <div className="hidden md:block mb-4 glass-surface p-4">
        {renderFilterSelectors(false)}
      </div>

      {/* Active filter removable chips bar */}
      {activeFilterChips.length > 0 && (
        <div className="mb-4 flex items-center gap-2">
          <div className="snap-chip-rail flex-1 min-w-0 items-center">
            {activeFilterChips.map((chip) => (
              <FilterChip
                key={chip.key}
                label={chip.label}
                onRemove={() => removeSingleFilter(chip.key)}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={clearFilters}
            className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white glass:text-slate-300 glass:hover:text-white whitespace-nowrap shrink-0 px-2 py-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Clear all
          </button>
        </div>
      )}

      {/* Responsive summary strip — zero overflow at 768px tablet or 390px phone */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <div className="glass-surface col-span-2 px-4 py-3 flex items-baseline justify-between gap-4">
          <span className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 glass:text-slate-400">Filtered Total</span>
          <span className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white glass:text-white tabular-nums">{formatIndianCurrency(totalShown)}</span>
        </div>
        <div className="glass-surface px-4 py-3 flex flex-col justify-between gap-1">
          <span className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 glass:text-slate-400">Entries</span>
          <span className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white glass:text-white tabular-nums">{sorted.length}</span>
        </div>
        <div className="glass-surface px-4 py-3 flex flex-col justify-between gap-1">
          <span className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 glass:text-slate-400">Savings</span>
          <span className="text-base sm:text-lg font-semibold text-emerald-700 dark:text-emerald-400 glass:text-emerald-300 tabular-nums">{formatIndianCurrency(savingsShown)}</span>
        </div>
      </div>

      {view === 'insights' ? (
        <PaymentInsights
          expenses={sorted}
          accounts={accounts}
          onEdit={(row) => { setEditingExpense(row); setShowForm(true); }}
        />
      ) : (
        <>
      {/* Same filtered rows as the table below; only EXPENSE rows are plotted. */}
      <ExpenseTrendChart
        expenses={sorted}
        month={filterMonth}
        year={filterYear}
        typeTab={typeTab}
      />

      {highlightedIds.size > 0 && (
        <div className="mb-4 px-4 py-2.5 rounded-xl border border-amber-300/80 bg-amber-50/90 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-100 glass:border-amber-300/40 glass:bg-amber-400/15 glass:text-amber-100 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span>
            {matchedHighlightCount > 0
              ? `Highlighting ${matchedHighlightCount} inspected duplicate ${
                  matchedHighlightCount === 1 ? 'entry' : 'entries'
                } in amber below.`
              : 'Inspected entries are hidden by current filters.'}
          </span>
          <div className="flex items-center gap-3">
            {matchedHighlightCount === 0 && (
              <button
                type="button"
                onClick={() => {
                  setFilterMonth('');
                  setFilterYear('');
                  setFilterCategory('');
                  setFilterMerchant('');
                  setSearch('');
                  setFilterAccount('');
                  setFilterChannel('');
                  setFilterTag('');
                }}
                className="font-semibold underline hover:opacity-80"
              >
                Show all entries
              </button>
            )}
            {inspectedPairKey && (
              <button
                type="button"
                onClick={handleDismissInspectedDuplicate}
                className="px-2.5 py-1 rounded-lg bg-amber-600 text-white hover:bg-amber-700 dark:bg-amber-400 dark:text-amber-950 dark:hover:bg-amber-300 glass:bg-amber-400/25 glass:text-amber-100 glass:border glass:border-amber-300/40 glass:hover:bg-amber-400/35 font-semibold transition"
              >
                Dismiss duplicate
              </button>
            )}
            <button
              type="button"
              onClick={clearHighlight}
              className="font-semibold underline hover:opacity-80"
            >
              Clear highlight
            </button>
          </div>
        </div>
      )}

      <div className="glass-surface-dense cv-auto overflow-hidden">
        <div className="overflow-auto max-h-[70vh]">
          <table className="w-full">
            <thead className="glass-table-head sticky-table-head">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 glass:text-slate-400">Date</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 glass:text-slate-400">Type</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 glass:text-slate-400">Category</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 glass:text-slate-400">Merchant</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 glass:text-slate-400">Paid with</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 glass:text-slate-400">Note</th>
                <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 glass:text-slate-400">Amount</th>
                <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 glass:text-slate-400">Actions</th>
              </tr>
            </thead>
            <tbody className="glass-table-body">
              {sorted.length === 0 ? (
                <tr>
                  <td colSpan="8" className="px-4 py-10 text-center text-sm text-slate-500 dark:text-slate-400 glass:text-glass-on-surface-variant">
                    No entries match the current filters.
                  </td>
                </tr>
              ) : (
                sorted.map((e) => {
                  const amount = parseFloat(e.amount || 0);
                  const isSav = (e.type || 'EXPENSE') === 'SAVINGS';
                  const isHighlighted = highlightedIds.has(e.id);
                  return (
                    <tr
                      key={e.id}
                      data-expense-id={e.id}
                      onClick={() => setInspectedExpense(e)}
                      className={
                        isHighlighted
                          ? 'expense-row-highlighted cursor-pointer transition'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-700/50 cursor-pointer transition'
                      }
                    >
                      <td className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300 glass:text-glass-on-surface tabular-nums whitespace-nowrap">
                        <div>{new Date(e.date).toLocaleDateString()}</div>
                        {isHighlighted && (
                          <span className="inline-flex items-center mt-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-200 text-amber-900 dark:bg-amber-400/30 dark:text-amber-100 glass:bg-amber-400/30 glass:text-amber-100">
                            Inspecting
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-sm whitespace-nowrap">
                        {isSav ? (
                          <span className="inline-flex items-center whitespace-nowrap px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800/50 text-xs font-medium bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 glass:bg-emerald-400/15 glass:text-emerald-200 glass:border-emerald-300/30">
                            Savings
                          </span>
                        ) : (
                          <span className="inline-flex items-center whitespace-nowrap px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 glass:bg-white/10 glass:text-slate-200 glass:border-white/15">
                            Expense
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300 glass:text-glass-on-surface whitespace-nowrap">
                        <div>{e.category?.icon} {e.category?.name}</div>
                        {!isSav && loans.length > 0 && isLikelyEmiText({ merchant: e.merchant, note: e.note, categoryName: e.category?.name }) && (
                          <div className="mt-1">
                            <button
                              type="button"
                              onClick={() => openMoveToLoan(e)}
                              className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium bg-emerald-100 text-emerald-800 hover:bg-emerald-200 dark:bg-emerald-900/50 dark:text-emerald-200 glass:bg-emerald-400/20 glass:text-emerald-200 transition"
                            >
                              🏦 EMI? Move to Loan
                            </button>
                          </div>
                        )}
                        {Array.isArray(e.splits) && e.splits.length > 0 && (() => {
                          const owed = e.splits
                            .filter((s) => s.isReimbursable && !s.isSettled)
                            .reduce((sum, s) => sum + Number(s.amount || 0), 0);
                          return (
                            <div className="flex flex-wrap gap-1 mt-1">
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium bg-purple-100 text-purple-700 dark:bg-purple-900/50 dark:text-purple-200 glass:bg-purple-400/20 glass:text-purple-200">
                                ✂️ {e.splits.length} splits
                              </span>
                              {owed > 0 && (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200 glass:bg-amber-400/20 glass:text-amber-200 tabular-nums">
                                  Owed {formatIndianCurrency(owed)}
                                </span>
                              )}
                            </div>
                          );
                        })()}
                        {e.goal && (
                          <div className="mt-1">
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-200 glass:bg-emerald-400/20 glass:text-emerald-200">
                              {e.goal.icon || '🎯'} {e.goal.name}
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-700 dark:text-slate-200 glass:text-slate-200">
                        {e.merchant ? (
                          <span className="font-medium">{e.merchant}</span>
                        ) : (
                          <span className="text-slate-400 glass:text-white/40">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300 glass:text-glass-on-surface whitespace-nowrap">
                        {(() => {
                          const account = accounts.find((a) => a.id === e.accountId);
                          const channelMeta = e.paymentChannel ? getModeDisplay(e.paymentChannel) : null;
                          if (!account && !channelMeta) {
                            return <span className="text-gray-400 glass:text-white/40">—</span>;
                          }
                          if (!account && channelMeta) {
                            return (
                              <span className="inline-flex items-center gap-1 whitespace-nowrap px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 glass:bg-white/10 glass:text-slate-200">
                                <span aria-hidden="true">{channelMeta.icon}</span>
                                <span>{channelMeta.label}</span>
                              </span>
                            );
                          }
                          const isCreditCard = account.type === 'CREDIT_CARD';
                          const showChannelSublabel =
                            channelMeta && !(isCreditCard && e.paymentChannel === 'CARD');
                          return (
                            <div className="inline-flex flex-col gap-0.5">
                              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                                <span className="text-[11px] font-medium px-1.5 py-0.5 rounded-md bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 glass:bg-white/10 glass:text-glass-on-surface glass:border glass:border-white/15">
                                  {isCreditCard ? 'Card' : 'Bank'}
                                </span>
                                <span className="font-medium text-gray-800 dark:text-white glass:text-white">
                                  {account.name}
                                </span>
                              </span>
                              {showChannelSublabel && (
                                <span className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant inline-flex items-center gap-1 whitespace-nowrap">
                                  <span aria-hidden="true">{channelMeta.icon}</span>
                                  <span>{channelMeta.label}</span>
                                </span>
                              )}
                            </div>
                          );
                        })()}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant min-w-[140px]">
                        <div>{e.note || '-'}</div>
                        {(() => {
                          const rowTags = extractExpenseTags(e);
                          if (rowTags.length === 0) return null;
                          return (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {rowTags.map((tag) => (
                                <button
                                  key={tag.id}
                                  type="button"
                                  onClick={() => setFilterTag(tag.id)}
                                  className="px-1.5 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200 glass:bg-white/10 glass:text-slate-200 hover:opacity-80"
                                >
                                  #{tag.name}
                                </button>
                              ))}
                            </div>
                          );
                        })()}
                      </td>
                      <td className={`px-4 py-3 text-sm font-semibold text-right tabular-nums whitespace-nowrap ${
                        isSav ? 'text-green-600 dark:text-green-400 glass:text-emerald-300' : 'text-gray-800 dark:text-white glass:text-white'
                      }`}>
                        {formatIndianCurrency(amount)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap" onClick={(ev) => ev.stopPropagation()}>
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingExpense(e);
                              setShowForm(true);
                            }}
                            aria-label={`Edit ${e.merchant || e.category?.name || 'entry'}`}
                            title="Edit entry"
                            className="touch-target inline-flex items-center justify-center rounded-lg p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-700/70 glass:text-slate-300 glass:hover:text-white glass:hover:bg-white/10 transition-colors"
                          >
                            <PencilSquareIcon className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <KebabMenu
                            ariaLabel={`Actions for ${e.merchant || e.category?.name || 'entry'}`}
                            items={[
                              {
                                id: 'dismiss-dup',
                                label: 'Dismiss Duplicate',
                                icon: CheckCircleIcon,
                                hidden: !(isHighlighted && inspectedPairKey),
                                onClick: () => handleDismissInspectedDuplicate(),
                              },
                              {
                                id: 'split',
                                label:
                                  Array.isArray(e.splits) && e.splits.length > 0
                                    ? 'Manage Splits'
                                    : 'Split Expense',
                                icon: ScissorsIcon,
                                hidden: isSav,
                                onClick: () => setSplittingExpense(e),
                              },
                              {
                                id: 'move-to-loan',
                                label: 'Move To Loan',
                                icon: BuildingLibraryIcon,
                                hidden: isSav || loans.length === 0,
                                onClick: () => openMoveToLoan(e),
                              },
                              {
                                id: 'delete',
                                label: 'Delete',
                                icon: TrashIcon,
                                variant: 'danger',
                                dividerBefore: true,
                                onClick: () => handleDelete(e.id),
                              },
                            ]}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

        </>
      )}

      <ExpenseForm
        isOpen={showForm}
        onClose={() => { setShowForm(false); setEditingExpense(null); }}
        onSubmit={handleSubmit}
        initialData={editingExpense}
        categories={categories}
        accounts={accounts}
        isLoading={submitting}
      />

      {/* Mobile Filter Bottom Sheet */}
      <ResponsiveSheet
        isOpen={mobileFiltersOpen}
        onClose={() => setMobileFiltersOpen(false)}
        title="Filter Ledger"
        subtitle={`${sorted.length} matching ${sorted.length === 1 ? 'entry' : 'entries'}`}
        footer={
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={clearFilters}
              disabled={!filtersActive}
              className="px-4 py-2 text-sm glass-btn-ghost disabled:opacity-40"
            >
              Reset all
            </button>
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(false)}
              className="px-5 py-2 text-sm glass-btn-primary"
            >
              Show {sorted.length} {sorted.length === 1 ? 'entry' : 'entries'}
            </button>
          </div>
        }
      >
        {renderFilterSelectors(true)}
      </ResponsiveSheet>

      {/* Transaction Quick-Detail Slide-Over Drawer */}
      {(() => {
        const exp = inspectedExpense;
        if (!exp) return null;
        const expAmount = parseFloat(exp.amount || 0);
        const expIsSav = (exp.type || 'EXPENSE') === 'SAVINGS';
        const expAccount = accounts.find((a) => a.id === exp.accountId);
        const expChannel = exp.paymentChannel ? getModeDisplay(exp.paymentChannel) : null;
        const expTags = extractExpenseTags(exp);
        return (
          <SlideOverDrawer
            isOpen={Boolean(exp)}
            onClose={() => setInspectedExpense(null)}
            title={exp.merchant || exp.category?.name || (expIsSav ? 'Savings Entry' : 'Expense Entry')}
            subtitle={new Date(exp.date).toLocaleDateString('en-IN', {
              weekday: 'short',
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            })}
            ariaLabel="Transaction details"
          >
            <div className="p-4 sm:p-5 space-y-5">
              <div className="glass-subcard p-4 flex items-baseline justify-between gap-3">
                <span className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {expIsSav ? 'Savings Logged' : 'Amount Spent'}
                </span>
                <span
                  className={`kpi-hero ${
                    expIsSav
                      ? 'text-emerald-700 dark:text-emerald-400 glass:text-emerald-300'
                      : 'text-slate-900 dark:text-white glass:text-white'
                  }`}
                >
                  {formatIndianCurrency(expAmount)}
                </span>
              </div>

              <dl className="divide-y divide-slate-200/80 dark:divide-slate-700/80 glass:divide-white/10 text-sm">
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">Category</dt>
                  <dd className="font-medium text-slate-900 dark:text-white text-right">
                    {exp.category?.icon} {exp.category?.name || 'Uncategorized'}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">Merchant</dt>
                  <dd className="font-medium text-slate-900 dark:text-white text-right">
                    {exp.merchant || '—'}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">Payment Mode</dt>
                  <dd className="font-medium text-slate-900 dark:text-white text-right">
                    {expChannel ? `${expChannel.icon ? `${expChannel.icon} ` : ''}${expChannel.label}` : '—'}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">Account</dt>
                  <dd className="font-medium text-slate-900 dark:text-white text-right">
                    {expAccount ? expAccount.name : '—'}
                  </dd>
                </div>
                {exp.note && (
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-slate-500 dark:text-slate-400 shrink-0">Note</dt>
                    <dd className="text-slate-800 dark:text-slate-200 text-right">{exp.note}</dd>
                  </div>
                )}
                {exp.goal && (
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-slate-500 dark:text-slate-400">Linked Goal</dt>
                    <dd className="font-medium text-emerald-700 dark:text-emerald-300 text-right">
                      {exp.goal.icon || '🎯'} {exp.goal.name}
                    </dd>
                  </div>
                )}
              </dl>

              {expTags.length > 0 && (
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                    Tags
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {expTags.map((tag) => (
                      <FilterChip
                        key={tag.id}
                        label={`#${tag.name}`}
                        active={filterTag === tag.id}
                        onClick={() => {
                          setFilterTag(tag.id);
                          setInspectedExpense(null);
                        }}
                      />
                    ))}
                  </div>
                </div>
              )}

              {Array.isArray(exp.splits) && exp.splits.length > 0 && (
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                    Splits ({exp.splits.length})
                  </p>
                  <div className="space-y-1.5">
                    {exp.splits.map((s) => (
                      <div
                        key={s.id}
                        className="glass-subcard px-3 py-2 flex items-center justify-between text-xs"
                      >
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {s.label || s.category?.name || 'Split'}
                          {s.isReimbursable ? (s.isSettled ? ' · Settled' : ' · Owed') : ''}
                        </span>
                        <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
                          {formatIndianCurrency(s.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-slate-200/80 dark:border-slate-700 glass:border-white/10 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setInspectedExpense(null);
                    setEditingExpense(exp);
                    setShowForm(true);
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 text-sm glass-btn-primary"
                >
                  <PencilSquareIcon className="h-4 w-4" aria-hidden="true" />
                  <span>Edit</span>
                </button>
                {!expIsSav && (
                  <button
                    type="button"
                    onClick={() => {
                      setInspectedExpense(null);
                      setSplittingExpense(exp);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-sm glass-btn-ghost"
                  >
                    <ScissorsIcon className="h-4 w-4" aria-hidden="true" />
                    <span>Split</span>
                  </button>
                )}
                {!expIsSav && loans.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setInspectedExpense(null);
                      openMoveToLoan(exp);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-sm glass-btn-ghost"
                  >
                    <BuildingLibraryIcon className="h-4 w-4" aria-hidden="true" />
                    <span>To Loan</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDelete(exp.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-sm rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-800/60 dark:text-rose-400 dark:hover:bg-rose-950/40 glass:border-rose-400/30 glass:text-rose-300 glass:hover:bg-rose-500/15 font-medium"
                >
                  <TrashIcon className="h-4 w-4" aria-hidden="true" />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          </SlideOverDrawer>
        );
      })()}

      <SplitExpenseModal
        expense={splittingExpense}
        categories={categories}
        onClose={() => setSplittingExpense(null)}
        onSaved={handleSplitsSaved}
      />

      <ResponsiveSheet
        isOpen={Boolean(movingToLoanExpense)}
        onClose={() => !movingLoan && setMovingToLoanExpense(null)}
        title="Move EMI to Loans"
        subtitle={
          movingToLoanExpense
            ? `${formatIndianCurrency(movingToLoanExpense.amount)}${
                movingToLoanExpense.merchant ? ` · ${movingToLoanExpense.merchant}` : ''
              }`
            : undefined
        }
        footer={
          <div className="flex justify-end gap-3">
            <button
              type="button"
              disabled={movingLoan}
              onClick={() => setMovingToLoanExpense(null)}
              className="px-4 py-2 glass-btn-ghost text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="move-to-loan-form"
              disabled={movingLoan || !moveLoanId}
              className="px-4 py-2 glass-btn-primary text-sm disabled:opacity-50"
            >
              {movingLoan ? 'Moving...' : 'Move to Loans'}
            </button>
          </div>
        }
      >
        {movingToLoanExpense && (
          <form id="move-to-loan-form" onSubmit={handleConfirmMoveToLoan} className="space-y-4">
            <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-glass-on-surface-variant">
              Records{' '}
              <span className="font-semibold text-slate-800 dark:text-white glass:text-white tabular-nums">
                {formatIndianCurrency(movingToLoanExpense.amount)}
              </span>{' '}
              as a confirmed payment on the selected Loan and removes this Expense entry so it is
              never double-counted.
            </p>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 glass:text-glass-on-surface mb-1">
                Loan
              </label>
              <select
                value={moveLoanId}
                onChange={(e) => setMoveLoanId(e.target.value)}
                className="w-full px-3 py-2 text-sm glass-input"
                required
              >
                <option value="">Select Loan</option>
                {loans.map((loan) => (
                  <option key={loan.id} value={loan.id}>
                    {loan.name}
                    {loan.emiAmount ? ` (EMI ₹${Number(loan.emiAmount).toLocaleString('en-IN')})` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 glass:text-glass-on-surface mb-1">
                Payment Type
              </label>
              <select
                value={moveLoanKind}
                onChange={(e) => setMoveLoanKind(e.target.value)}
                className="w-full px-3 py-2 text-sm glass-input"
              >
                <option value="EMI">Scheduled EMI</option>
                <option value="PREPAYMENT">Prepayment</option>
                <option value="PART_PAYMENT">Part Payment</option>
              </select>
            </div>
          </form>
        )}
      </ResponsiveSheet>
    </div>
  );
};

export default ExpenseList;