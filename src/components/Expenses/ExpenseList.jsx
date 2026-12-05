import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../../api/client';
import toast from 'react-hot-toast';
import ExpenseForm from './ExpenseForm';
import ExpenseTrendChart from './ExpenseTrendChart';
import PaymentInsights from './PaymentInsights';
import { formatIndianCurrency } from '../../utils/helpers';
import {
  MONTH_OPTIONS,
  availableYears,
  filterExpenses,
  hasActiveFilters,
  sortExpenses,
  summarizeTransactions,
} from '../../utils/expenseFilters';

const ExpenseList = () => {
  const [searchParams] = useSearchParams();
  const paramMerchant = searchParams.get('merchant') || '';
  const [prevParamMerchant, setPrevParamMerchant] = useState(paramMerchant);
  const [expenses, setExpenses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [merchantList, setMerchantList] = useState([]); // ⭐
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterMerchant, setFilterMerchant] = useState(paramMerchant); // ⭐
  const [sortBy, setSortBy] = useState('date');
  const [sortOrder, setSortOrder] = useState('desc');
  const [showForm, setShowForm] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [typeTab, setTypeTab] = useState('ALL');
  const [filterMonth, setFilterMonth] = useState('');
  const [filterAccount, setFilterAccount] = useState('');
  const [filterChannel, setFilterChannel] = useState('');
  const [accounts, setAccounts] = useState([]);
  const [view, setView] = useState('transactions');
  const [filterYear, setFilterYear] = useState('');

  if (paramMerchant !== prevParamMerchant) {
    setPrevParamMerchant(paramMerchant);
    if (paramMerchant) setFilterMerchant(paramMerchant);
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [expRes, catRes, merRes, accRes] = await Promise.all([
          api.get('/expenses'),
          api.get('/categories'),
          api.get('/merchants'),
          api.get('/accounts').catch(() => ({ data: [] })),
        ]);
        if (cancelled) return;
        setExpenses(expRes.data);
        setCategories(catRes.data);
        setMerchantList(merRes.data || []);
        setAccounts(accRes.data || []);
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
      if (editingExpense) {
        const res = await api.put(`/expenses/${editingExpense.id}`, data);
        setExpenses((prev) => prev.map((e) => (e.id === res.data.id ? res.data : e)));
        toast.success('Updated');
      } else {
        const res = await api.post('/expenses', data);
        setExpenses((prev) => [res.data, ...prev]);
        toast.success(data.type === 'SAVINGS' ? 'Savings added!' : 'Expense added!');
      }
      // Refresh merchant list
      api.get('/merchants').then((r) => setMerchantList(r.data || []));
      setShowForm(false);
      setEditingExpense(null);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed');
    } finally {
      setSubmitting(false);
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
  };

  // Memoised on the primitive filters so the derived arrays keep a stable
  // identity: the table and the trend chart then only recompute when something
  // actually changes, not on every unrelated re-render.
  const filtered = useMemo(
    () => filterExpenses(expenses, activeFilters),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [expenses, typeTab, search, filterCategory, filterMerchant, filterMonth, filterYear, filterAccount, filterChannel]
  );
  const sorted = useMemo(
    () => sortExpenses(filtered, { sortBy, sortOrder }),
    [filtered, sortBy, sortOrder]
  );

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
  };

  if (loading) return <div className="text-center py-10">Loading...</div>;

  // The summary cards follow the combined filters automatically.
  const { total: totalShown, savings: savingsShown } = summarizeTransactions(sorted);
  const filtersActive = hasActiveFilters(activeFilters);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1 className="text-3xl font-bold text-gray-800 dark:text-white">Expenses & Savings</h1>
        <button
          onClick={() => { setEditingExpense(null); setShowForm(true); }}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition"
        >
          + Add
        </button>
      </div>

      <div className="flex rounded-lg overflow-hidden border dark:border-gray-600 mb-4 w-fit">
        {[
          { key: 'ALL', label: 'All', color: 'bg-gray-700' },
          { key: 'EXPENSE', label: '💰 Expenses', color: 'bg-blue-600' },
          { key: 'SAVINGS', label: '🏦 Savings', color: 'bg-green-600' },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setTypeTab(tab.key)}
            className={`px-4 py-2 text-sm font-medium transition ${
              typeTab === tab.key
                ? `${tab.color} text-white`
                : 'bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-4 mb-6 bg-white dark:bg-gray-800 p-4 rounded-lg shadow">
        <input
          type="text"
          placeholder="Search notes, merchant, or category..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="px-3 py-2 border rounded-lg dark:bg-gray-700 dark:border-gray-600 dark:text-white flex-1 min-w-[200px]"
        />
        <select
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value)}
          className="px-3 py-2 border rounded-lg dark:bg-gray-700 dark:border-gray-600 dark:text-white"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.icon} {c.name}</option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
          <span className="whitespace-nowrap">Month</span>
          <select
            value={filterMonth}
            onChange={(e) => setFilterMonth(e.target.value)}
            aria-label="Filter by month"
            className="px-3 py-2 border rounded-lg dark:bg-gray-700 dark:border-gray-600 dark:text-white"
          >
            {MONTH_OPTIONS.map((m) => (
              <option key={m.value || 'all'} value={m.value}>{m.label}</option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
          <span className="whitespace-nowrap">Year</span>
          <select
            value={filterYear}
            onChange={(e) => setFilterYear(e.target.value)}
            aria-label="Filter by year"
            className="px-3 py-2 border rounded-lg dark:bg-gray-700 dark:border-gray-600 dark:text-white"
          >
            <option value="">All Years</option>
            {yearOptions.map((y) => (
              <option key={y} value={String(y)}>{y}</option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={clearFilters}
          disabled={!filtersActive}
          className="px-3 py-2 border rounded-lg dark:border-gray-600 dark:text-white transition disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-100 dark:hover:bg-gray-700"
        >
          Clear Filters
        </button>
        <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
          <span className="whitespace-nowrap">Account</span>
          <select
            value={filterAccount}
            onChange={(e) => setFilterAccount(e.target.value)}
            aria-label="Filter by funding account"
            className="px-3 py-2 border rounded-lg dark:bg-gray-700 dark:border-gray-600 dark:text-white"
          >
            <option value="">All Accounts</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
          <span className="whitespace-nowrap">Payment mode</span>
          <select
            value={filterChannel}
            onChange={(e) => setFilterChannel(e.target.value)}
            aria-label="Filter by payment mode"
            className="px-3 py-2 border rounded-lg dark:bg-gray-700 dark:border-gray-600 dark:text-white"
          >
            <option value="">All Modes</option>
            <option value="UPI">UPI</option>
            <option value="CARD">Credit Card (direct)</option>
            <option value="DEBIT_CARD">Debit Card</option>
            <option value="BANK_TRANSFER">Bank Transfer</option>
            <option value="CASH">Cash</option>
            <option value="WALLET">Wallet</option>
            <option value="OTHER">Other</option>
          </select>
        </label>
        {/* ⭐ Merchant filter */}
        <select
          value={filterMerchant}
          onChange={(e) => setFilterMerchant(e.target.value)}
          className="px-3 py-2 border rounded-lg dark:bg-gray-700 dark:border-gray-600 dark:text-white"
        >
          <option value="">All Merchants</option>
          {merchantList.map((m) => (
            <option key={m.name} value={m.name}>{m.name}</option>
          ))}
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="px-3 py-2 border rounded-lg dark:bg-gray-700 dark:border-gray-600 dark:text-white"
        >
          <option value="date">Sort by Date</option>
          <option value="amount">Sort by Amount</option>
          <option value="category">Sort by Category</option>
          <option value="merchant">Sort by Merchant</option>
        </select>
        <button
          onClick={() => setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
          className="px-3 py-2 border rounded-lg dark:border-gray-600 dark:text-white"
        >
          {sortOrder === 'asc' ? '↑' : '↓'}
        </button>
        <button
          onClick={handleExportCSV}
          className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition"
        >
          Export CSV
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
        <div className="bg-white dark:bg-gray-800 px-4 py-2 rounded-lg shadow text-sm">
          <span className="text-gray-500 dark:text-gray-400">Entries: </span>
          <span className="font-semibold text-gray-800 dark:text-white">{sorted.length}</span>
        </div>
        <div className="bg-white dark:bg-gray-800 px-4 py-2 rounded-lg shadow text-sm">
          <span className="text-gray-500 dark:text-gray-400">Total: </span>
          <span className="font-semibold text-gray-800 dark:text-white">{formatIndianCurrency(totalShown)}</span>
        </div>
        <div className="bg-white dark:bg-gray-800 px-4 py-2 rounded-lg shadow text-sm">
          <span className="text-gray-500 dark:text-gray-400">Savings: </span>
          <span className="font-semibold text-green-600 dark:text-green-400">{formatIndianCurrency(savingsShown)}</span>
        </div>
      </div>

      <div className="inline-flex rounded-lg border dark:border-gray-700 overflow-hidden mb-6">
        {[
          ['transactions', 'Transactions'],
          ['insights', 'Payment Insights'],
        ].map(([key, label]) => (
          <button
            key={key}
            onClick={() => setView(key)}
            className={`px-4 py-2 text-sm ${
              view === key
                ? 'bg-blue-600 text-white'
                : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300'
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

      <div className="bg-white dark:bg-gray-800 rounded-lg shadow overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700 dark:text-gray-300">Date</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700 dark:text-gray-300">Type</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700 dark:text-gray-300">Category</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700 dark:text-gray-300">Merchant</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700 dark:text-gray-300">Paid with</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700 dark:text-gray-300">Note</th>
                <th className="px-4 py-3 text-right text-sm font-semibold text-gray-700 dark:text-gray-300">Amount</th>
                <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 dark:text-gray-300">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
              {sorted.length === 0 ? (
                <tr>
                  <td colSpan="8" className="px-4 py-8 text-center text-gray-500 dark:text-gray-400">
                    No entries found
                  </td>
                </tr>
              ) : (
                sorted.map((e) => {
                  const amount = parseFloat(e.amount || 0);
                  const isSav = (e.type || 'EXPENSE') === 'SAVINGS';
                  return (
                    <tr key={e.id} className="hover:bg-gray-50 dark:hover:bg-gray-700 transition">
                      <td className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300">
                        {new Date(e.date).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        {isSav ? (
                          <span className="px-2 py-1 rounded text-xs font-medium bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300">
                            🏦 Savings
                          </span>
                        ) : (
                          <span className="px-2 py-1 rounded text-xs font-medium bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300">
                            💰 Expense
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300">
                        {e.category?.icon} {e.category?.name}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300">
                        {e.merchant ? (
                          <span className="inline-flex items-center gap-1">
                            <span className="text-gray-400">🏪</span>
                            <span>{e.merchant}</span>
                          </span>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300">
                        {(() => {
                          const account = accounts.find((a) => a.id === e.accountId);
                          if (!account) return <span className="text-gray-400">—</span>;
                          return (
                            <span className="inline-flex flex-col">
                              <span className="inline-flex items-center gap-1">
                                <span className="text-xs px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200">
                                  {account.type === 'CREDIT_CARD' ? 'Card' : 'Bank'}
                                </span>
                                <span>{account.name}</span>
                              </span>
                              {e.paymentChannel && (
                                <span className="text-xs text-gray-500 dark:text-gray-400">{e.paymentChannel}</span>
                              )}
                            </span>
                          );
                        })()}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300">{e.note || '-'}</td>
                      <td className={`px-4 py-3 text-sm font-semibold text-right ${
                        isSav ? 'text-green-600 dark:text-green-400' : 'text-gray-800 dark:text-white'
                      }`}>
                        {formatIndianCurrency(amount)}
                      </td>
                      <td className="px-4 py-3 text-center space-x-2">
                        <button
                          onClick={() => { setEditingExpense(e); setShowForm(true); }}
                          className="text-blue-600 dark:text-blue-400 hover:underline text-sm"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDelete(e.id)}
                          className="text-red-600 dark:text-red-400 hover:underline text-sm"
                        >
                          Delete
                        </button>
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
    </div>
  );
};

export default ExpenseList;