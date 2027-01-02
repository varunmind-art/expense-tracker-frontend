import { useState } from 'react';
import api from '../../api/client';
import toast from 'react-hot-toast';
import { formatIndianCurrency } from '../../utils/helpers';
import { computeSplitRemainderPaise } from '../../utils/phase2';
import ResponsiveSheet from '../Common/ResponsiveSheet';

const buildInitialRows = (expense, categories) => {
  if (Array.isArray(expense?.splits) && expense.splits.length > 0) {
    return expense.splits.map((s) => ({
      id: s.id,
      categoryId: s.categoryId || categories[0]?.id || '',
      amount: Number(s.amount || 0).toString(),
      note: s.note || '',
      isReimbursable: Boolean(s.isReimbursable),
      owedBy: s.owedBy || '',
      isSettled: Boolean(s.isSettled),
    }));
  }
  const full = Number(expense?.amount || 0);
  const firstHalf = Math.round((full / 2) * 100) / 100;
  const secondHalf = Number((full - firstHalf).toFixed(2));
  return [
    {
      categoryId: expense?.categoryId || categories[0]?.id || '',
      amount: firstHalf > 0 ? firstHalf.toString() : '',
      note: 'Personal share',
      isReimbursable: false,
      owedBy: '',
      isSettled: false,
    },
    {
      categoryId: categories[1]?.id || expense?.categoryId || categories[0]?.id || '',
      amount: secondHalf > 0 ? secondHalf.toString() : '',
      note: '',
      isReimbursable: false,
      owedBy: '',
      isSettled: false,
    },
  ];
};

const SplitModalBody = ({ expense, categories, onClose, onSaved }) => {
  const [rows, setRows] = useState(() => buildInitialRows(expense, categories));
  const [saving, setSaving] = useState(false);

  const expenseCategories = categories.filter((c) => (c.type || 'EXPENSE') === 'EXPENSE');
  const selectableCats = expenseCategories.length > 0 ? expenseCategories : categories;

  const balance = computeSplitRemainderPaise(expense.amount, rows);

  const updateRow = (idx, patch) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const handleAddRow = () => {
    const remaining = balance.remainingPaise > 0 ? (balance.remainingPaise / 100).toFixed(2) : '';
    setRows((prev) => [
      ...prev,
      {
        categoryId: expense.categoryId || selectableCats[0]?.id || '',
        amount: remaining,
        note: '',
        isReimbursable: false,
        owedBy: '',
        isSettled: false,
      },
    ]);
  };

  const handleRemoveRow = (idx) => {
    setRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleHalfWithFriend = () => {
    const full = Number(expense.amount || 0);
    const mine = Math.round((full / 2) * 100) / 100;
    const theirs = Number((full - mine).toFixed(2));
    setRows([
      {
        categoryId: expense.categoryId || selectableCats[0]?.id || '',
        amount: mine.toFixed(2),
        note: 'My share',
        isReimbursable: false,
        owedBy: '',
        isSettled: false,
      },
      {
        categoryId: expense.categoryId || selectableCats[0]?.id || '',
        amount: theirs.toFixed(2),
        note: 'Friend share',
        isReimbursable: true,
        owedBy: '',
        isSettled: false,
      },
    ]);
  };

  const handleFillRemainder = (idx) => {
    const otherPaise = rows.reduce((sum, r, i) => {
      if (i === idx) return sum;
      const n = Number(r.amount || 0);
      return sum + (Number.isFinite(n) && n > 0 ? Math.round(n * 100) : 0);
    }, 0);
    const leftPaise = balance.totalPaise - otherPaise;
    if (leftPaise > 0) {
      updateRow(idx, { amount: (leftPaise / 100).toFixed(2) });
    }
  };

  const rowsValid =
    rows.length === 0 ||
    (balance.isBalanced &&
      rows.every((r) => r.categoryId && Number(r.amount) > 0));

  const persistSplits = async (payloadSplits) => {
    setSaving(true);
    try {
      const res = await api.put(`/expenses/${expense.id}/splits`, { splits: payloadSplits });
      toast.success(payloadSplits.length === 0 ? 'Splits cleared' : 'Splits saved');
      onSaved(expense.id, res.data.splits || []);
      onClose();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to save splits');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ResponsiveSheet
      isOpen
      onClose={onClose}
      title="Split Transaction"
      subtitle={`${expense.merchant || expense.category?.name || 'Expense'} · ${formatIndianCurrency(Number(expense.amount || 0))}`}
      maxWidthClass="sm:max-w-2xl"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAddRow}
              className="px-3 py-1.5 text-xs font-medium glass-btn-ghost"
            >
              + Add Split Row
            </button>
            {Array.isArray(expense.splits) && expense.splits.length > 0 && (
              <button
                type="button"
                disabled={saving}
                onClick={() => persistSplits([])}
                className="px-3 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-300 glass:text-rose-300 hover:underline disabled:opacity-50"
              >
                Clear All Splits
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm glass-btn-ghost"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving || !rowsValid}
              onClick={() =>
                persistSplits(
                  rows.map((r) => ({
                    categoryId: r.categoryId,
                    amount: Number(r.amount),
                    note: r.note || null,
                    isReimbursable: Boolean(r.isReimbursable),
                    owedBy: r.isReimbursable ? r.owedBy || null : null,
                    isSettled: Boolean(r.isSettled),
                  }))
                )
              }
              className="px-4 py-2 text-sm font-semibold glass-btn-primary disabled:opacity-40"
            >
              {saving ? 'Saving...' : rows.length === 0 ? 'Clear Splits' : 'Save Splits'}
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleHalfWithFriend}
            className="px-2.5 py-1.5 text-xs font-medium glass-btn-ghost"
          >
            50/50 Friend Split
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 text-xs">
          <div className="glass-subcard p-2.5">
            <p className="text-slate-500 dark:text-slate-400 glass:text-glass-on-surface-variant">Your Share</p>
            <p className="font-semibold text-slate-900 dark:text-white glass:text-white tabular-nums mt-0.5">
              {formatIndianCurrency(balance.personalAmount)}
            </p>
          </div>
          <div className="glass-subcard p-2.5">
            <p className="text-slate-500 dark:text-slate-400 glass:text-glass-on-surface-variant">Owed to Me</p>
            <p className="font-semibold text-amber-600 dark:text-amber-300 glass:text-amber-200 tabular-nums mt-0.5">
              {formatIndianCurrency(balance.reimbursableAmount)}
            </p>
          </div>
          <div className="glass-subcard p-2.5">
            <p className="text-slate-500 dark:text-slate-400 glass:text-glass-on-surface-variant">Remainder</p>
            <p
              className={`font-semibold tabular-nums mt-0.5 ${
                balance.isBalanced
                  ? 'text-emerald-600 dark:text-emerald-300 glass:text-emerald-300'
                  : 'text-rose-600 dark:text-rose-300 glass:text-rose-300'
              }`}
            >
              {balance.isBalanced ? 'Balanced' : formatIndianCurrency(balance.remainingAmount)}
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {rows.map((row, idx) => (
            <div key={row.id || idx} className="glass-subcard p-3 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={row.categoryId}
                  onChange={(e) => updateRow(idx, { categoryId: e.target.value })}
                  className="px-3 py-1.5 text-sm glass-input flex-1 min-w-[160px]"
                  aria-label={`Split ${idx + 1} category`}
                >
                  {selectableCats.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.icon} {c.name}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="Amount ₹"
                  value={row.amount}
                  onChange={(e) => updateRow(idx, { amount: e.target.value })}
                  className="px-3 py-1.5 text-sm glass-input tabular-nums w-32"
                  aria-label={`Split ${idx + 1} amount`}
                />
                {!balance.isBalanced && (
                  <button
                    type="button"
                    onClick={() => handleFillRemainder(idx)}
                    className="px-2 py-1 text-xs glass-btn-ghost"
                  >
                    Fill
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleRemoveRow(idx)}
                  aria-label={`Remove split ${idx + 1}`}
                  className="px-2 py-1 text-xs text-rose-600 dark:text-rose-300 glass:text-rose-300 hover:underline"
                >
                  Remove
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs">
                <input
                  type="text"
                  placeholder="Item / split note (optional)"
                  value={row.note}
                  onChange={(e) => updateRow(idx, { note: e.target.value })}
                  className="px-2.5 py-1 text-xs glass-input flex-1 min-w-[160px]"
                />
                <label className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 glass:text-glass-on-surface cursor-pointer">
                  <input
                    type="checkbox"
                    checked={row.isReimbursable}
                    onChange={(e) =>
                      updateRow(idx, {
                        isReimbursable: e.target.checked,
                        isSettled: e.target.checked ? row.isSettled : false,
                      })
                    }
                    className="rounded border-slate-300"
                  />
                  <span>Owed to me</span>
                </label>
                {row.isReimbursable && (
                  <>
                    <input
                      type="text"
                      placeholder="Who owes? (e.g. Rahul)"
                      value={row.owedBy}
                      onChange={(e) => updateRow(idx, { owedBy: e.target.value })}
                      className="px-2.5 py-1 text-xs glass-input w-36"
                    />
                    <label className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 glass:text-emerald-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={row.isSettled}
                        onChange={(e) => updateRow(idx, { isSettled: e.target.checked })}
                      />
                      <span>Settled</span>
                    </label>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </ResponsiveSheet>
  );
};

const SplitExpenseModal = (props) => {
  if (!props.expense) return null;
  return <SplitModalBody key={props.expense.id} {...props} />;
};

export default SplitExpenseModal;
