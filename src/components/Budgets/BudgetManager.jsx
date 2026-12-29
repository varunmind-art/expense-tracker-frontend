import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import api from '../../api/client';
import toast from 'react-hot-toast';
import { formatIndianCurrency } from '../../utils/helpers';

const BudgetManager = () => {
  const [budgets, setBudgets] = useState([]);
  const [reimbursablePending, setReimbursablePending] = useState(0);
  const [summaryMonth, setSummaryMonth] = useState('');
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reloadNonce, setReloadNonce] = useState(0);

  // Create form
  const [newBudget, setNewBudget] = useState({
    categoryId: '',
    amount: '',
    period: 'MONTHLY',
    rolloverEnabled: false,
  });

  // Edit modal
  const [editingBudget, setEditingBudget] = useState(null);
  const [editData, setEditData] = useState({
    amount: '',
    period: 'MONTHLY',
    rolloverEnabled: false,
    rolloverBalance: '0',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [sumRes, catRes] = await Promise.all([
          api.get('/budgets/summary').catch(async () => {
            const raw = await api.get('/budgets');
            return { data: { budgets: raw.data, reimbursablePending: 0, month: '' } };
          }),
          api.get('/categories'),
        ]);
        if (!cancelled) {
          setBudgets(sumRes.data?.budgets || []);
          setReimbursablePending(Number(sumRes.data?.reimbursablePending || 0));
          setSummaryMonth(sumRes.data?.month || '');
          setCategories(catRes.data || []);
        }
      } catch {
        if (!cancelled) toast.error('Failed to load budgets');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [reloadNonce]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newBudget.categoryId || !newBudget.amount) {
      toast.error('Please fill all fields');
      return;
    }
    try {
      await api.post('/budgets', {
        ...newBudget,
        amount: parseFloat(newBudget.amount),
      });
      setNewBudget({ categoryId: '', amount: '', period: 'MONTHLY', rolloverEnabled: false });
      toast.success('Budget set!');
      setReloadNonce((n) => n + 1);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this budget?')) return;
    try {
      await api.delete(`/budgets/${id}`);
      setBudgets((prev) => prev.filter((b) => b.id !== id));
      toast.success('Deleted');
    } catch {
      toast.error('Delete failed');
    }
  };

  const handleToggleRollover = async (b) => {
    try {
      await api.put(`/budgets/${b.id}`, {
        rolloverEnabled: !b.rolloverEnabled,
      });
      toast.success(!b.rolloverEnabled ? 'Rollover enabled' : 'Rollover disabled');
      setReloadNonce((n) => n + 1);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to toggle rollover');
    }
  };

  // ---- Edit flow ----
  const handleOpenEdit = (b) => {
    setEditingBudget(b);
    setEditData({
      amount: parseFloat(b.amount || 0).toString(),
      period: b.period || 'MONTHLY',
      rolloverEnabled: Boolean(b.rolloverEnabled),
      rolloverBalance: parseFloat(b.rolloverBalance || 0).toString(),
    });
  };

  const handleSaveEdit = async () => {
    if (!editData.amount || parseFloat(editData.amount) <= 0) {
      toast.error('Enter a valid amount');
      return;
    }
    setSaving(true);
    try {
      await api.put(`/budgets/${editingBudget.id}`, {
        amount: parseFloat(editData.amount),
        period: editData.period,
        rolloverEnabled: Boolean(editData.rolloverEnabled),
        rolloverBalance: editData.rolloverEnabled
          ? Math.max(0, parseFloat(editData.rolloverBalance || 0) || 0)
          : 0,
      });
      toast.success('Budget updated');
      setEditingBudget(null);
      setReloadNonce((n) => n + 1);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Update failed');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="text-center py-10 text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant">
        Loading...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="page-title text-gray-800 dark:text-white glass:text-white glass-text-shadow">
            Budgets & Rollover
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mt-0.5">
            Split-aware personal spend tracking{summaryMonth ? ` for ${summaryMonth}` : ''}. Unused monthly rollover carries forward automatically.
          </p>
        </div>
        {reimbursablePending > 0 && (
          <div className="glass-subcard px-4 py-2 text-xs text-amber-800 dark:text-amber-200 glass:text-amber-200 tabular-nums">
            {formatIndianCurrency(reimbursablePending)} owed to you excluded from budget spend
          </div>
        )}
      </div>

      {/* Set New Budget */}
      <div className="glass-surface p-6">
        <h2 className="text-lg font-semibold text-gray-800 dark:text-white glass:text-white mb-4">Set New Budget</h2>
        <form onSubmit={handleCreate} className="flex flex-wrap items-center gap-4">
          <select
            value={newBudget.categoryId}
            onChange={(e) => setNewBudget({ ...newBudget, categoryId: e.target.value })}
            className="px-3 py-2 text-sm glass-input flex-1 min-w-[150px]"
            required
          >
            <option value="">Select Category</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.icon} {c.name}
              </option>
            ))}
          </select>
          <input
            type="number"
            placeholder="Amount (₹)"
            value={newBudget.amount}
            onChange={(e) => setNewBudget({ ...newBudget, amount: e.target.value })}
            className="px-3 py-2 text-sm glass-input tabular-nums flex-1 min-w-[120px]"
            required
          />
          <select
            value={newBudget.period}
            onChange={(e) => setNewBudget({ ...newBudget, period: e.target.value })}
            className="px-3 py-2 text-sm glass-input"
          >
            <option value="MONTHLY">Monthly</option>
            <option value="WEEKLY">Weekly</option>
          </select>
          {newBudget.period === 'MONTHLY' && (
            <label className="inline-flex items-center gap-2 text-sm text-gray-700 dark:text-gray-200 glass:text-glass-on-surface cursor-pointer">
              <input
                type="checkbox"
                checked={newBudget.rolloverEnabled}
                onChange={(e) => setNewBudget({ ...newBudget, rolloverEnabled: e.target.checked })}
                className="rounded"
              />
              <span>Rollover unused</span>
            </label>
          )}
          <button
            type="submit"
            className="px-6 py-2 text-sm glass-btn-primary"
          >
            Set Budget
          </button>
        </form>
      </div>

      {/* Budgets list */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {budgets.length === 0 ? (
          <p className="text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant col-span-2 text-center py-10">
            No budgets set
          </p>
        ) : (
          budgets.map((b) => {
            const baseAmount = Number(b.amount || 0);
            const carryIn = Number(b.carryInAmount || 0);
            const effectiveLimit = Number(b.effectiveLimit ?? baseAmount);
            const spent = Number(b.spent || 0);
            const pct = effectiveLimit > 0 ? Math.min(100, (spent / effectiveLimit) * 100) : 0;
            const barColor =
              b.status === 'EXCEEDED'
                ? 'bg-rose-500'
                : b.status === 'WARNING'
                  ? 'bg-amber-500'
                  : 'bg-emerald-500';

            return (
              <div
                key={b.id}
                className="glass-surface p-4 sm:p-6 space-y-3"
              >
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white glass:text-white flex flex-wrap items-center gap-2">
                      <span>{b.category?.icon} {b.category?.name}</span>
                      {b.rolloverEnabled && b.period === 'MONTHLY' && (
                        <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-800/50 glass:bg-emerald-400/15 glass:text-emerald-200 glass:border-emerald-300/30">
                          Rollover
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-gray-600 dark:text-gray-400 glass:text-glass-on-surface-variant tabular-nums mt-0.5">
                      Base {formatIndianCurrency(baseAmount)} / {b.period.toLowerCase()}
                      {carryIn > 0 && (
                        <span className="text-emerald-600 dark:text-emerald-300 glass:text-emerald-300 font-medium">
                          {' '}· +{formatIndianCurrency(carryIn)} carried in (Limit {formatIndianCurrency(effectiveLimit)})
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {b.period === 'MONTHLY' && (
                      <button
                        type="button"
                        onClick={() => handleToggleRollover(b)}
                        className="px-2 py-1 text-[11px] font-medium rounded glass-btn-ghost"
                        title="Toggle rollover"
                      >
                        {b.rolloverEnabled ? 'Disable Rollover' : 'Enable Rollover'}
                      </button>
                    )}
                    <button
                      onClick={() => handleOpenEdit(b)}
                      className="px-2.5 py-1 text-xs font-medium rounded bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-200 hover:bg-blue-200 dark:hover:bg-blue-800 glass:bg-white/10 glass:text-glass-secondary glass:border glass:border-white/20 glass:hover:bg-white/20 glass:rounded-lg transition"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(b.id)}
                      className="px-2.5 py-1 text-xs font-medium rounded bg-red-100 dark:bg-red-900 text-red-700 dark:text-red-200 hover:bg-red-200 dark:hover:bg-red-800 glass:bg-rose-500/20 glass:text-rose-200 glass:border glass:border-rose-400/30 glass:hover:bg-rose-500/30 glass:rounded-lg transition"
                    >
                      Delete
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="h-2 rounded-full bg-gray-200/80 dark:bg-gray-700 glass:bg-white/10 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-xs tabular-nums">
                    <span className="text-gray-700 dark:text-gray-200 glass:text-white font-medium">
                      Spent {formatIndianCurrency(spent)}
                    </span>
                    <span
                      className={
                        Number(b.overBy || 0) > 0
                          ? 'text-rose-600 dark:text-rose-300 glass:text-rose-300 font-semibold'
                          : 'text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant'
                      }
                    >
                      {Number(b.overBy || 0) > 0
                        ? `Over by ${formatIndianCurrency(b.overBy)}`
                        : `${formatIndianCurrency(b.remaining ?? Math.max(0, effectiveLimit - spent))} left`}
                    </span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Edit Modal */}
      {editingBudget &&
        createPortal(
          <div className="fixed inset-0 glass-scrim fade-scrim flex items-center justify-center z-50 p-4">
            <div className="glass-surface-elevated spring-pop max-w-md w-full p-6">
              <h2 className="text-2xl font-bold text-gray-800 dark:text-white glass:text-white mb-1">
                Edit Budget
              </h2>
              <p className="text-sm text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mb-4">
                {editingBudget.category?.icon} {editingBudget.category?.name}
              </p>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSaveEdit();
                }}
              >
                <div className="mb-4">
                  <label className="block text-sm text-gray-600 dark:text-gray-400 glass:text-glass-on-surface-variant mb-1">
                    Amount (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={editData.amount}
                    onChange={(e) => setEditData({ ...editData, amount: e.target.value })}
                    className="w-full px-3 py-2 text-sm glass-input tabular-nums"
                    autoFocus
                    required
                  />
                </div>

                <div className="mb-4">
                  <label className="block text-sm text-gray-600 dark:text-gray-400 glass:text-glass-on-surface-variant mb-1">
                    Period
                  </label>
                  <select
                    value={editData.period}
                    onChange={(e) => setEditData({ ...editData, period: e.target.value })}
                    className="w-full px-3 py-2 text-sm glass-input"
                  >
                    <option value="MONTHLY">Monthly</option>
                    <option value="WEEKLY">Weekly</option>
                  </select>
                </div>

                {editData.period === 'MONTHLY' && (
                  <div className="mb-4 space-y-3 glass-subcard p-3">
                    <label className="inline-flex items-center gap-2 text-sm text-gray-700 dark:text-gray-200 glass:text-glass-on-surface cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editData.rolloverEnabled}
                        onChange={(e) => setEditData({ ...editData, rolloverEnabled: e.target.checked })}
                      />
                      <span>Enable unused balance rollover</span>
                    </label>
                    {editData.rolloverEnabled && (
                      <div>
                        <label className="block text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mb-1">
                          Carry-in Override Balance (₹, 0 = auto from last month)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={editData.rolloverBalance}
                          onChange={(e) => setEditData({ ...editData, rolloverBalance: e.target.value })}
                          className="w-full px-3 py-1.5 text-sm glass-input tabular-nums"
                        />
                      </div>
                    )}
                  </div>
                )}

                <div className="flex justify-end space-x-3">
                  <button
                    type="button"
                    onClick={() => setEditingBudget(null)}
                    className="px-4 py-2 glass-btn-ghost text-sm font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 glass-btn-primary text-sm disabled:opacity-50"
                  >
                    {saving ? 'Saving...' : 'Save Changes'}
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

export default BudgetManager;
