import { useState, useEffect, useMemo } from 'react';
import {
  ArrowPathIcon,
  PencilSquareIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';
import api from '../../api/client';
import toast from 'react-hot-toast';
import { formatIndianCurrency } from '../../utils/helpers';
import { useConfirm } from '../../context/ConfirmContext';
import KebabMenu from '../Common/KebabMenu';
import ResponsiveSheet from '../Common/ResponsiveSheet';
import SearchableCombobox from '../Common/SearchableCombobox';
import { CardGridSkeleton } from '../Common/Skeleton';

const BudgetManager = () => {
  const confirm = useConfirm();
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

  const handleDelete = async (b) => {
    const ok = await confirm({
      title: `Delete ${b.category?.name || 'this'} budget?`,
      message: 'Your logged expenses remain unchanged; only the spending cap will be removed.',
      confirmLabel: 'Delete Budget',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await api.delete(`/budgets/${b.id}`);
      setBudgets((prev) => prev.filter((item) => item.id !== b.id));
      toast.success('Budget deleted');
    } catch {
      toast.error('Delete failed');
    }
  };

  const handleToggleRollover = async (b) => {
    const prevValue = Boolean(b.rolloverEnabled);
    const nextValue = !prevValue;
    try {
      await api.put(`/budgets/${b.id}`, {
        rolloverEnabled: nextValue,
      });
      setReloadNonce((n) => n + 1);
      toast(
        (t) => (
          <span className="flex items-center gap-3 text-sm">
            <span>{nextValue ? 'Rollover enabled' : 'Rollover disabled'}</span>
            <button
              type="button"
              onClick={async () => {
                toast.dismiss(t.id);
                try {
                  await api.put(`/budgets/${b.id}`, { rolloverEnabled: prevValue });
                  setReloadNonce((n) => n + 1);
                } catch {
                  toast.error('Could not undo');
                }
              }}
              className="font-semibold text-teal-700 dark:text-sky-400 hover:underline"
            >
              Undo
            </button>
          </span>
        ),
        { duration: 4500 }
      );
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

  const categoryOptions = useMemo(
    () =>
      categories.map((c) => ({
        value: c.id,
        label: c.name,
        prefix: c.icon,
        group: c.type === 'SAVINGS' ? 'Savings' : 'Expenses',
      })),
    [categories]
  );

  if (loading) {
    return <CardGridSkeleton cards={6} titleWidth="w-48" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="page-title text-slate-900 dark:text-white glass:text-white glass-text-shadow">
            Budgets &amp; Rollover
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-glass-on-surface-variant mt-0.5">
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
      <div className="glass-surface p-5 sm:p-6">
        <h2 className="section-title text-slate-900 dark:text-white glass:text-white mb-4">Set New Budget</h2>
        <form onSubmit={handleCreate} className="flex flex-wrap items-center gap-3">
          <SearchableCombobox
            ariaLabel="Budget category"
            options={categoryOptions}
            value={newBudget.categoryId}
            onChange={(val) => setNewBudget({ ...newBudget, categoryId: val })}
            placeholder="Search category…"
            clearable={false}
            className="flex-1 min-w-[200px]"
          />
          <input
            type="number"
            placeholder="Amount (₹)"
            value={newBudget.amount}
            onChange={(e) => setNewBudget({ ...newBudget, amount: e.target.value })}
            className="px-3 py-2 text-sm glass-input tabular-nums flex-1 min-w-[130px]"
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
            <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 glass:text-glass-on-surface cursor-pointer">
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
            className="px-5 py-2 text-sm glass-btn-primary"
          >
            Set Budget
          </button>
        </form>
      </div>

      {/* Budgets CSS Masonry list */}
      {budgets.length === 0 ? (
        <div className="glass-surface p-10 text-center text-sm text-slate-500 dark:text-slate-400 glass:text-glass-on-surface-variant">
          No budgets set yet. Choose a category above to set your first monthly or weekly cap.
        </div>
      ) : (
        <div className="columns-1 md:columns-2 xl:columns-3 gap-4 space-y-4 stagger-children">
          {budgets.map((b) => {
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
            const statusLabel =
              b.status === 'EXCEEDED'
                ? 'Over budget'
                : b.status === 'WARNING'
                  ? 'Near cap'
                  : 'On track';

            return (
              <div
                key={b.id}
                className="break-inside-avoid glass-surface p-4 sm:p-5 space-y-3"
              >
                <div className="flex justify-between items-start gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 dark:text-white glass:text-white flex flex-wrap items-center gap-2">
                      <span className="truncate">{b.category?.icon} {b.category?.name}</span>
                      {b.rolloverEnabled && b.period === 'MONTHLY' && (
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-800/50 glass:bg-emerald-400/15 glass:text-emerald-200 glass:border-emerald-300/30">
                          Rollover
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-glass-on-surface-variant tabular-nums mt-0.5">
                      Base {formatIndianCurrency(baseAmount)} / {b.period.toLowerCase()}
                    </p>
                    {carryIn > 0 && (
                      <p className="text-xs text-emerald-700 dark:text-emerald-300 glass:text-emerald-300 font-medium tabular-nums mt-1">
                        +{formatIndianCurrency(carryIn)} carried in · Limit {formatIndianCurrency(effectiveLimit)}
                      </p>
                    )}
                  </div>
                  <KebabMenu
                    ariaLabel={`Actions for ${b.category?.name || 'budget'}`}
                    items={[
                      {
                        id: 'edit',
                        label: 'Edit Budget',
                        icon: PencilSquareIcon,
                        onClick: () => handleOpenEdit(b),
                      },
                      {
                        id: 'rollover',
                        label: b.rolloverEnabled ? 'Disable Rollover' : 'Enable Rollover',
                        icon: ArrowPathIcon,
                        hidden: b.period !== 'MONTHLY',
                        onClick: () => handleToggleRollover(b),
                      },
                      {
                        id: 'delete',
                        label: 'Delete Budget',
                        icon: TrashIcon,
                        variant: 'danger',
                        dividerBefore: true,
                        onClick: () => handleDelete(b),
                      },
                    ]}
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="font-semibold text-slate-800 dark:text-slate-100 glass:text-white">
                      {Math.round(pct)}% used
                    </span>
                    <span
                      className={`font-medium ${
                        b.status === 'EXCEEDED'
                          ? 'text-rose-600 dark:text-rose-300'
                          : b.status === 'WARNING'
                            ? 'text-amber-700 dark:text-amber-300'
                            : 'text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      {statusLabel}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200/80 dark:bg-slate-700 glass:bg-white/10 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-xs tabular-nums">
                    <span className="text-slate-700 dark:text-slate-200 glass:text-white font-medium">
                      Spent {formatIndianCurrency(spent)}
                    </span>
                    <span
                      className={
                        Number(b.overBy || 0) > 0
                          ? 'text-rose-600 dark:text-rose-300 glass:text-rose-300 font-semibold'
                          : 'text-slate-500 dark:text-slate-400 glass:text-glass-on-surface-variant'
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
          })}
        </div>
      )}

      {/* Edit Budget Responsive Sheet */}
      <ResponsiveSheet
        isOpen={Boolean(editingBudget)}
        onClose={() => setEditingBudget(null)}
        title="Edit Budget"
        subtitle={
          editingBudget
            ? `${editingBudget.category?.icon || ''} ${editingBudget.category?.name || ''}`.trim()
            : undefined
        }
        footer={
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setEditingBudget(null)}
              className="px-4 py-2 glass-btn-ghost text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="edit-budget-form"
              disabled={saving}
              className="px-4 py-2 glass-btn-primary text-sm disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        }
      >
        <form
          id="edit-budget-form"
          onSubmit={(e) => {
            e.preventDefault();
            handleSaveEdit();
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-sm text-slate-600 dark:text-slate-400 glass:text-glass-on-surface-variant mb-1">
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

          <div>
            <label className="block text-sm text-slate-600 dark:text-slate-400 glass:text-glass-on-surface-variant mb-1">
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
            <div className="space-y-3 glass-subcard p-3">
              <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 glass:text-glass-on-surface cursor-pointer">
                <input
                  type="checkbox"
                  checked={editData.rolloverEnabled}
                  onChange={(e) => setEditData({ ...editData, rolloverEnabled: e.target.checked })}
                />
                <span>Enable unused balance rollover</span>
              </label>
              {editData.rolloverEnabled && (
                <div>
                  <label className="block text-xs text-slate-500 dark:text-slate-400 glass:text-glass-on-surface-variant mb-1">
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
        </form>
      </ResponsiveSheet>
    </div>
  );
};

export default BudgetManager;
