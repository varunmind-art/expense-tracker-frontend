import { useState, useEffect } from 'react';
import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react';
import api from '../../api/client';
import toast from 'react-hot-toast';
import { formatIndianCurrency } from '../../utils/helpers';
import { appLocalMonthLabel } from '../../utils/dateWindow';
import ConfirmDialog from '../Common/ConfirmDialog';
import { SkeletonBlock } from '../Common/Skeleton';

const SOURCE_OPTIONS = [
  { value: 'SALARY', label: '💼 Salary' },
  { value: 'FREELANCE', label: '🧑‍💻 Freelance' },
  { value: 'DIVIDEND', label: '📈 Dividend' },
  { value: 'RENT', label: '🏠 Rental' },
  { value: 'BONUS', label: '🎁 Bonus' },
  { value: 'OTHER', label: '📌 Other' },
];

const Income = () => {
  const [incomes, setIncomes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({
    amount: '',
    date: new Date().toISOString().split('T')[0],
    source: 'SALARY',
    note: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [monthFilter, setMonthFilter] = useState(
    `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`
  );

  // Edit modal
  const [editingIncome, setEditingIncome] = useState(null);
  const [editForm, setEditForm] = useState({ amount: '', source: 'SALARY', date: '', note: '' });
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await api.get('/incomes', { params: { month: monthFilter } });
        if (!cancelled) setIncomes(res.data);
      } catch {
        if (!cancelled) toast.error('Failed to load incomes');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [monthFilter]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.amount || parseFloat(form.amount) <= 0) {
      toast.error('Enter a valid amount');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post('/incomes', {
        ...form,
        amount: parseFloat(form.amount),
      });
      const entryMonth = appLocalMonthLabel(res.data.date);
      if (entryMonth === monthFilter) {
        setIncomes((prev) => [res.data, ...prev]);
        toast.success('Income added!');
      } else {
        toast.success(`Income added for ${entryMonth} (switch month filter to view).`);
      }
      setForm({
        amount: '',
        date: new Date().toISOString().split('T')[0],
        source: 'SALARY',
        note: '',
      });
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed');
    } finally {
      setSubmitting(false);
    }
  };

  const openEdit = (item) => {
    setEditingIncome(item);
    setEditForm({
      amount: String(parseFloat(item.amount || 0)),
      source: item.source || 'SALARY',
      date: item.date ? new Date(item.date).toISOString().split('T')[0] : '',
      note: item.note || '',
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingIncome) return;
    if (!editForm.amount || parseFloat(editForm.amount) <= 0) {
      toast.error('Enter a valid amount');
      return;
    }
    setSavingEdit(true);
    try {
      const res = await api.put(`/incomes/${editingIncome.id}`, {
        amount: parseFloat(editForm.amount),
        source: editForm.source,
        date: editForm.date,
        note: editForm.note,
      });
      const updatedMonth = appLocalMonthLabel(res.data.date);
      if (updatedMonth === monthFilter) {
        setIncomes((prev) => prev.map((i) => (i.id === res.data.id ? res.data : i)));
      } else {
        setIncomes((prev) => prev.filter((i) => i.id !== res.data.id));
      }
      setEditingIncome(null);
      toast.success('Income updated');
    } catch (error) {
      toast.error(error.response?.data?.error || 'Update failed');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/incomes/${deleteTarget.id}`);
      setIncomes((prev) => prev.filter((i) => i.id !== deleteTarget.id));
      setDeleteTarget(null);
      toast.success('Deleted');
    } catch {
      toast.error('Delete failed');
    } finally {
      setDeleting(false);
    }
  };

  const total = incomes.reduce((s, i) => s + parseFloat(i.amount || 0), 0);
  const inputClass = 'w-full px-3 py-2 text-sm glass-input';

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1 className="page-title text-gray-800 dark:text-white glass:text-white glass-text-shadow">
          Income
        </h1>
        <input
          type="month"
          value={monthFilter}
          onChange={(e) => setMonthFilter(e.target.value)}
          className="px-3 py-2 text-sm glass-input"
        />
      </div>

      {/* Add form */}
      <div className="glass-surface p-6 mb-6">
        <h2 className="text-lg font-semibold text-gray-800 dark:text-white glass:text-white mb-4">Add Income</h2>
        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label htmlFor="inc-amount" className="block text-sm text-gray-600 dark:text-gray-400 glass:text-glass-on-surface-variant mb-1">
              Amount (₹)
            </label>
            <input
              id="inc-amount"
              type="number"
              step="0.01"
              min="0"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              className={`${inputClass} tabular-nums`}
              required
            />
          </div>
          <div>
            <label htmlFor="inc-source" className="block text-sm text-gray-600 dark:text-gray-400 glass:text-glass-on-surface-variant mb-1">
              Source
            </label>
            <select
              id="inc-source"
              value={form.source}
              onChange={(e) => setForm({ ...form, source: e.target.value })}
              className={inputClass}
            >
              {SOURCE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="inc-date" className="block text-sm text-gray-600 dark:text-gray-400 glass:text-glass-on-surface-variant mb-1">
              Date
            </label>
            <input
              id="inc-date"
              type="date"
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              className={inputClass}
              required
            />
          </div>
          <div>
            <label htmlFor="inc-note" className="block text-sm text-gray-600 dark:text-gray-400 glass:text-glass-on-surface-variant mb-1">
              Note (optional)
            </label>
            <div className="flex gap-2">
              <input
                id="inc-note"
                type="text"
                value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
                placeholder="Sept salary"
                className="flex-1 px-3 py-2 text-sm glass-input"
              />
              <button
                type="submit"
                disabled={submitting}
                className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 text-sm font-semibold rounded-lg transition glass:bg-emerald-400 glass:hover:bg-emerald-300 glass:text-[#06281c] glass:rounded-[0.875rem] disabled:opacity-50"
              >
                {submitting ? '...' : 'Add'}
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Summary */}
      <div className="glass-surface p-4 glass:p-5 mb-6 flex items-center justify-between">
        <span className="text-gray-600 dark:text-gray-400 glass:text-glass-on-surface-variant">
          Total income for {monthFilter}
        </span>
        <span className="text-xl glass:text-2xl font-bold text-indigo-600 dark:text-indigo-400 glass:text-emerald-300 tabular-nums glass-text-shadow">
          {formatIndianCurrency(total)}
        </span>
      </div>

      {/* List */}
      {loading ? (
        <div className="glass-surface-dense p-4 space-y-3" role="status" aria-label="Loading income">
          <SkeletonBlock className="h-10 w-full" />
          <SkeletonBlock className="h-10 w-full" />
          <SkeletonBlock className="h-10 w-full" />
          <SkeletonBlock className="h-10 w-full" />
        </div>
      ) : incomes.length === 0 ? (
        <p className="text-slate-500 dark:text-slate-400 glass:text-glass-on-surface-variant text-center py-10">
          No income logged for this month.
        </p>
      ) : (
        <div className="glass-surface-dense overflow-hidden">
          <div className="overflow-auto max-h-[65vh]">
            <table className="w-full">
              <thead className="glass-table-head sticky-table-head">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">Date</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">Source</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">Note</th>
                  <th className="px-4 py-3 text-right text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">Amount</th>
                  <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">Actions</th>
                </tr>
              </thead>
              <tbody className="glass-table-body">
                {incomes.map((i) => (
                  <tr key={i.id} className="hover:bg-gray-50 dark:hover:bg-gray-700 transition">
                    <td className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300 glass:text-glass-on-surface tabular-nums">
                      {new Date(i.date).toLocaleDateString('en-IN')}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300 glass:text-glass-on-surface">
                      {SOURCE_OPTIONS.find((o) => o.value === i.source)?.label || i.source}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">{i.note || '-'}</td>
                    <td className="px-4 py-3 text-sm font-semibold text-right text-indigo-600 dark:text-indigo-400 glass:text-emerald-300 tabular-nums">
                      {formatIndianCurrency(i.amount)}
                    </td>
                    <td className="px-4 py-3 text-center space-x-3">
                      <button
                        type="button"
                        onClick={() => openEdit(i)}
                        className="text-blue-600 dark:text-blue-400 glass:text-glass-secondary hover:underline text-sm"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(i)}
                        className="text-red-600 dark:text-red-400 glass:text-glass-error hover:underline text-sm"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Edit Income Dialog */}
      <Dialog
        open={Boolean(editingIncome)}
        onClose={savingEdit ? () => {} : () => setEditingIncome(null)}
        className="relative z-50"
      >
        <div className="fixed inset-0 glass-scrim fade-scrim" aria-hidden="true" />
        <div className="fixed inset-0 flex items-center justify-center p-4">
          <DialogPanel className="max-w-md w-full glass-surface-elevated spring-pop p-6">
            <DialogTitle className="text-xl font-bold text-gray-800 dark:text-white glass:text-white mb-4">
              Edit Income
            </DialogTitle>
            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label htmlFor="edit-inc-amount" className="block text-sm text-gray-600 dark:text-gray-400 glass:text-glass-on-surface-variant mb-1">
                  Amount (₹)
                </label>
                <input
                  id="edit-inc-amount"
                  type="number"
                  step="0.01"
                  min="0"
                  value={editForm.amount}
                  onChange={(e) => setEditForm({ ...editForm, amount: e.target.value })}
                  className={`${inputClass} tabular-nums`}
                  required
                />
              </div>
              <div>
                <label htmlFor="edit-inc-source" className="block text-sm text-gray-600 dark:text-gray-400 glass:text-glass-on-surface-variant mb-1">
                  Source
                </label>
                <select
                  id="edit-inc-source"
                  value={editForm.source}
                  onChange={(e) => setEditForm({ ...editForm, source: e.target.value })}
                  className={inputClass}
                >
                  {SOURCE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="edit-inc-date" className="block text-sm text-gray-600 dark:text-gray-400 glass:text-glass-on-surface-variant mb-1">
                  Date
                </label>
                <input
                  id="edit-inc-date"
                  type="date"
                  value={editForm.date}
                  onChange={(e) => setEditForm({ ...editForm, date: e.target.value })}
                  className={inputClass}
                  required
                />
              </div>
              <div>
                <label htmlFor="edit-inc-note" className="block text-sm text-gray-600 dark:text-gray-400 glass:text-glass-on-surface-variant mb-1">
                  Note
                </label>
                <input
                  id="edit-inc-note"
                  type="text"
                  value={editForm.note}
                  onChange={(e) => setEditForm({ ...editForm, note: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={savingEdit}
                  onClick={() => setEditingIncome(null)}
                  className="px-4 py-2 glass-btn-ghost text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-4 py-2 glass-btn-primary text-sm disabled:opacity-50"
                >
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </DialogPanel>
        </div>
      </Dialog>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Delete income entry?"
        message={
          deleteTarget
            ? `Remove ${formatIndianCurrency(deleteTarget.amount)} logged on ${new Date(deleteTarget.date).toLocaleDateString('en-IN')}?`
            : ''
        }
        confirmLabel="Delete"
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default Income;
