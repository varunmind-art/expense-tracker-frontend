import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import api from '../../api/client';
import toast from 'react-hot-toast';
import { formatIndianCurrency } from '../../utils/helpers';

const BudgetManager = () => {
  const [budgets, setBudgets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  // Create form
  const [newBudget, setNewBudget] = useState({ categoryId: '', amount: '', period: 'MONTHLY' });

  // Edit modal
  const [editingBudget, setEditingBudget] = useState(null);
  const [editData, setEditData] = useState({ amount: '', period: 'MONTHLY' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [budRes, catRes] = await Promise.all([
          api.get('/budgets'),
          api.get('/categories'),
        ]);
        if (!cancelled) {
          setBudgets(budRes.data);
          setCategories(catRes.data);
        }
      } catch {
        if (!cancelled) toast.error('Failed to load budgets');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newBudget.categoryId || !newBudget.amount) {
      toast.error('Please fill all fields');
      return;
    }
    try {
      const res = await api.post('/budgets', {
        ...newBudget,
        amount: parseFloat(newBudget.amount),
      });
      setBudgets([res.data, ...budgets]);
      setNewBudget({ categoryId: '', amount: '', period: 'MONTHLY' });
      toast.success('Budget set!');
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

  // ---- Edit flow ----
  const handleOpenEdit = (b) => {
    setEditingBudget(b);
    setEditData({
      amount: parseFloat(b.amount || 0).toString(),
      period: b.period || 'MONTHLY',
    });
  };

  const handleSaveEdit = async () => {
    if (!editData.amount || parseFloat(editData.amount) <= 0) {
      toast.error('Enter a valid amount');
      return;
    }
    setSaving(true);
    try {
      const res = await api.put(`/budgets/${editingBudget.id}`, {
        amount: parseFloat(editData.amount),
        period: editData.period,
      });
      setBudgets(budgets.map((b) => (b.id === editingBudget.id ? res.data : b)));
      toast.success('Budget updated');
      setEditingBudget(null);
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
    <div>
      <h1 className="text-3xl font-bold text-gray-800 dark:text-white glass:text-white glass:tracking-tight glass-text-shadow mb-6">
        Budgets
      </h1>

      {/* Set New Budget */}
      <div className="glass-surface p-6 mb-6">
        <h2 className="text-lg font-semibold text-gray-800 dark:text-white glass:text-white mb-4">Set New Budget</h2>
        <form onSubmit={handleCreate} className="flex flex-wrap gap-4">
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
            const amount = parseFloat(b.amount || 0);
            return (
              <div
                key={b.id}
                className="glass-surface p-4 glass:p-5 flex justify-between items-center"
              >
                <div>
                  <p className="font-semibold text-gray-800 dark:text-white glass:text-white">
                    {b.category?.icon} {b.category?.name}
                  </p>
                  <p className="text-sm text-gray-600 dark:text-gray-400 glass:text-glass-on-surface-variant tabular-nums">
                    {formatIndianCurrency(amount)} / {b.period.toLowerCase()}
                  </p>
                </div>
                <div className="flex items-center gap-2">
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
            );
          })
        )}
      </div>

      {/* Edit Modal */}
      {editingBudget &&
        createPortal(
          <div className="fixed inset-0 glass-scrim flex items-center justify-center z-50 p-4">
            <div className="glass-surface-elevated max-w-md w-full p-6">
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