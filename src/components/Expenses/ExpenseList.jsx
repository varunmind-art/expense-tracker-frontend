import { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import api from '../../api/client';
import toast from 'react-hot-toast';
import ExpenseForm from './ExpenseForm';
import ExpenseTrendChart from './ExpenseTrendChart';
import PaymentInsights from './PaymentInsights';
import SplitExpenseModal from './SplitExpenseModal';
import QuickEntryBar from './QuickEntryBar';
import { formatIndianCurrency } from '../../utils/helpers';
import { extractExpenseTags } from '../../utils/phase2';
import { usePaymentModes } from '../../context/PaymentModesContext';
import { useAuth } from '../../context/AuthContext';
import { runViewTransition } from '../../utils/viewTransitions';
import { isLikelyEmiText, suggestLoanForTransaction } from '../../utils/emiDetection';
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
    if (!window.confirm('Delete this entry?')) return;
    try {
      await api.delete(`/expenses/${id}`);
      toast.success('Deleted');
      setExpenses((prev) => prev.filter((e) => e.id !== id));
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
  };

  if (loading) {
    return (
      <div className="text-center py-10 text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant">
        Loading...
      </div>
    );
  }

  // The summary cards follow the combined filters automatically.
  const { total: totalShown, savings: savingsShown } = summarizeTransactions(sorted);
  const filtersActive = hasActiveFilters(activeFilters);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1 className="page-title text-slate-900 dark:text-white glass:text-white">
          Expenses &amp; Savings
        </h1>
        <button
          onClick={() => { setEditingExpense(null); setShowForm(true); }}
          className="px-4 py-2 text-sm glass-btn-primary touch-target"
        >
          + Add Entry
        </button>
      </div>

      <QuickEntryBar
        className="mb-6"
        onCreated={(created) => setExpenses((prev) => [created, ...prev])}
        onPrefillEdit={(parsed) => {
          setEditingExpense(parsed);
          setShowForm(true);
        }}
      />

      <div className="inline-flex glass-tabs mb-4 w-fit gap-1">
        {[
          { key: 'ALL', label: 'All', activeCls: 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white glass:bg-white glass:text-slate-900' },
          { key: 'EXPENSE', label: 'Expenses', activeCls: 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white glass:bg-white glass:text-slate-900' },
          { key: 'SAVINGS', label: 'Savings', activeCls: 'bg-emerald-600 text-white shadow-sm dark:bg-emerald-600 glass:bg-emerald-400 glass:text-slate-950' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => runViewTransition(() => flushSync(() => setTypeTab(tab.key)))}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              typeTab === tab.key
                ? tab.activeCls
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white glass:text-slate-300 glass:hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Filters — strictly aligned responsive grid */}
      <div className="mb-6 glass-surface p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            placeholder="Search notes, merchant, or category..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full px-3 py-2 text-sm glass-input sm:col-span-2"
          />
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            aria-label="Filter by category"
            className="w-full px-3 py-2 text-sm glass-input"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.icon} {c.name}</option>
            ))}
          </select>
          <select
            value={filterMerchant}
            onChange={(e) => setFilterMerchant(e.target.value)}
            aria-label="Filter by merchant"
            className="w-full px-3 py-2 text-sm glass-input"
          >
            <option value="">All Merchants</option>
            {merchantList.map((m) => (
              <option key={m.name} value={m.name}>{m.name}</option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 items-center">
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
        </div>

        {/* Custom Tags filter chips */}
        <div className="w-full flex flex-wrap items-center gap-2 pt-3 border-t border-slate-200/80 dark:border-slate-700 glass:border-white/10">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 glass:text-slate-400">
            Tags:
          </span>
          <button
            type="button"
            onClick={() => setFilterTag('')}
            className={`px-2 py-1 rounded-md text-xs font-medium transition-colors ${
              !filterTag
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 glass:bg-white glass:text-slate-900'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-300 glass:bg-white/10 glass:text-slate-300'
            }`}
          >
            All
          </button>
          {tags.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilterTag((prev) => (prev === t.id ? '' : t.id))}
              className={`px-2 py-1 rounded-md text-xs font-medium transition-colors ${
                filterTag === t.id
                  ? 'bg-teal-700 text-white dark:bg-sky-500 dark:text-slate-950 glass:bg-sky-400 glass:text-slate-950'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-700/80 dark:text-slate-200 glass:bg-white/10 glass:text-slate-200 glass:hover:bg-white/15'
              }`}
            >
              #{t.name}
            </button>
          ))}
          <form onSubmit={handleQuickCreateTag} className="inline-flex items-center gap-2 ml-auto">
            <input
              type="text"
              placeholder="+ New #tag"
              value={newTagInput}
              onChange={(e) => setNewTagInput(e.target.value)}
              className="px-2 py-1 text-xs glass-input w-28"
            />
            {newTagInput.trim() && (
              <button type="submit" className="px-2 py-1 text-xs glass-btn-ghost">
                Add
              </button>
            )}
          </form>
        </div>
      </div>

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

      <div className="inline-flex glass-tabs mb-6 gap-1">
        {[
          ['transactions', 'Transactions'],
          ['insights', 'Payment Insights'],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => runViewTransition(() => flushSync(() => setView(key)))}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              view === key
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white glass:bg-white glass:text-slate-900'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white glass:text-slate-300 glass:hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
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
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="glass-table-head">
              <tr>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">Date</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">Type</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">Category</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">Merchant</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">Paid with</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">Note</th>
                <th className="px-4 py-3 text-right text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">Amount</th>
                <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">Actions</th>
              </tr>
            </thead>
            <tbody className="glass-table-body">
              {sorted.length === 0 ? (
                <tr>
                  <td colSpan="8" className="px-4 py-8 text-center text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                    No entries found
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
                      className={
                        isHighlighted
                          ? 'expense-row-highlighted transition'
                          : 'hover:bg-gray-50 dark:hover:bg-gray-700 transition'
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
                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-3">
                          {isHighlighted && inspectedPairKey && (
                            <button
                              type="button"
                              onClick={handleDismissInspectedDuplicate}
                              title="Mark pair as genuine and dismiss duplicate alert"
                              className="text-amber-700 dark:text-amber-300 glass:text-amber-200 font-medium hover:underline text-sm"
                            >
                              Dismiss
                            </button>
                          )}
                          {!isSav && loans.length > 0 && (
                            <button
                              type="button"
                              onClick={() => openMoveToLoan(e)}
                              className="text-teal-700 dark:text-teal-300 glass:text-emerald-300 hover:underline text-xs font-medium"
                            >
                              To Loan
                            </button>
                          )}
                          {!isSav && (
                            <button
                              onClick={() => setSplittingExpense(e)}
                              className="text-slate-600 dark:text-slate-300 glass:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:underline text-xs font-medium"
                            >
                              {Array.isArray(e.splits) && e.splits.length > 0 ? 'Splits' : 'Split'}
                            </button>
                          )}
                          <button
                            onClick={() => { setEditingExpense(e); setShowForm(true); }}
                            className="text-slate-700 dark:text-sky-300 glass:text-sky-300 hover:text-slate-900 hover:underline text-xs font-medium"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDelete(e.id)}
                            className="text-rose-600 dark:text-rose-400 glass:text-rose-300 hover:underline text-xs font-medium"
                          >
                            Delete
                          </button>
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

      <SplitExpenseModal
        expense={splittingExpense}
        categories={categories}
        onClose={() => setSplittingExpense(null)}
        onSaved={handleSplitsSaved}
      />

      {movingToLoanExpense &&
        createPortal(
          <div className="fixed inset-0 glass-scrim fade-scrim flex items-center justify-center z-50 p-4">
            <div className="glass-surface-elevated spring-pop max-w-md w-full p-6">
              <h2 className="text-xl font-bold text-gray-800 dark:text-white glass:text-white mb-2">
                Move EMI to Loans
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mb-4">
                Records{' '}
                <span className="font-semibold text-gray-800 dark:text-white glass:text-white tabular-nums">
                  {formatIndianCurrency(movingToLoanExpense.amount)}
                </span>{' '}
                {movingToLoanExpense.merchant ? `(${movingToLoanExpense.merchant}) ` : ''}
                as a confirmed payment on the selected Loan and removes this Expense entry so it is never double-counted.
              </p>
              <form onSubmit={handleConfirmMoveToLoan} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 glass:text-glass-on-surface mb-1">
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
                        🏦 {loan.name}
                        {loan.emiAmount ? ` (EMI ₹${Number(loan.emiAmount).toLocaleString('en-IN')})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 glass:text-glass-on-surface mb-1">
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
                <div className="flex justify-end gap-3 pt-1">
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
                    disabled={movingLoan || !moveLoanId}
                    className="px-4 py-2 glass-btn-primary text-sm disabled:opacity-50"
                  >
                    {movingLoan ? 'Moving...' : 'Move to Loans'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default ExpenseList;