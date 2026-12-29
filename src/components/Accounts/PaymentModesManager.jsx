import { useEffect, useState } from 'react';
import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react';
import toast from 'react-hot-toast';
import { usePaymentModes } from '../../context/PaymentModesContext';
import { useTheme } from '../../context/ThemeContext';
import { useViewNavigate } from '../../hooks/useViewNavigate';
import {
  PAYMENT_MODE_COLORS,
  PAYMENT_MODE_ICONS,
  getClassicColorForHex,
} from '../../utils/paymentModes';
import ConfirmDialog from '../Common/ConfirmDialog';

const EMPTY_FORM = {
  label: '',
  icon: '💳',
  color: '#38bdf8',
  isDigital: true,
};

const ModeFormFields = ({ value, onChange, disabled, idPrefix }) => (
  <div className="space-y-4">
    <div>
      <label
        htmlFor={`${idPrefix}-label`}
        className="block text-xs font-medium text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant mb-1.5"
      >
        Mode name
      </label>
      <input
        id={`${idPrefix}-label`}
        type="text"
        value={value.label}
        onChange={(e) => onChange({ ...value, label: e.target.value })}
        placeholder="e.g. Pluxee Meal Card, AutoPay, RuPay UPI"
        maxLength={50}
        required
        disabled={disabled}
        className="w-full px-3 py-2 text-sm glass-input"
      />
    </div>

    <div>
      <span className="block text-xs font-medium text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant mb-1.5">
        Icon
      </span>
      <div className="grid grid-cols-8 gap-1.5">
        {PAYMENT_MODE_ICONS.map((emoji) => {
          const active = value.icon === emoji;
          return (
            <button
              key={emoji}
              type="button"
              disabled={disabled}
              onClick={() => onChange({ ...value, icon: emoji })}
              aria-label={`Select icon ${emoji}`}
              aria-pressed={active}
              className={`h-9 rounded-lg flex items-center justify-center text-base transition-colors border ${
                active
                  ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/40 dark:border-blue-400 glass:bg-white/20 glass:border-white/50 shadow-sm'
                  : 'border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 glass:border-white/10 glass:bg-white/5 glass:hover:bg-white/15'
              }`}
            >
              {emoji}
            </button>
          );
        })}
      </div>
    </div>

    <div>
      <span className="block text-xs font-medium text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant mb-1.5">
        Accent colour
      </span>
      <div className="flex flex-wrap gap-2">
        {PAYMENT_MODE_COLORS.map((swatch) => {
          const active = value.color.toLowerCase() === swatch.hex.toLowerCase();
          return (
            <button
              key={swatch.hex}
              type="button"
              disabled={disabled}
              onClick={() => onChange({ ...value, color: swatch.hex })}
              aria-label={`Select ${swatch.name} colour`}
              aria-pressed={active}
              className={`h-7 w-7 rounded-full transition-transform flex items-center justify-center ${
                active
                  ? 'ring-2 ring-offset-2 ring-blue-500 dark:ring-offset-gray-900 glass:ring-white glass:ring-offset-transparent scale-110'
                  : 'hover:scale-105 opacity-85 hover:opacity-100'
              }`}
              style={{ backgroundColor: swatch.hex }}
            />
          );
        })}
      </div>
    </div>

    <div>
      <span className="block text-xs font-medium text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant mb-1.5">
        Settlement type
      </span>
      <div
        role="group"
        aria-label="Settlement type"
        className="inline-flex rounded-lg p-1 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 glass:bg-white/[0.06] glass:border-white/15"
      >
        {[
          { isDigital: true, label: 'Digital' },
          { isDigital: false, label: 'Cash / Physical' },
        ].map((opt) => {
          const active = Boolean(value.isDigital) === opt.isDigital;
          return (
            <button
              key={opt.label}
              type="button"
              disabled={disabled}
              onClick={() => onChange({ ...value, isDigital: opt.isDigital })}
              aria-pressed={active}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                active
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white glass:bg-white glass:text-slate-900'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white glass:text-slate-300 glass:hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
      <p className="text-[11px] text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mt-1">
        Used for the Digital share % metric on your Dashboard.
      </p>
    </div>
  </div>
);

const PaymentModesManager = () => {
  const {
    paymentModes,
    loading,
    isFallback,
    refreshPaymentModes,
    createPaymentMode,
    updatePaymentMode,
    deletePaymentMode,
  } = usePaymentModes();
  const { isGlass } = useTheme();
  const navigate = useViewNavigate();

  const [newForm, setNewForm] = useState(EMPTY_FORM);
  const [editingMode, setEditingMode] = useState(null);
  const [editForm, setEditForm] = useState(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  // Refresh usage counts whenever the user visits the manager tab
  useEffect(() => {
    refreshPaymentModes();
  }, [refreshPaymentModes]);

  const handleCreate = async (event) => {
    event.preventDefault();
    const label = newForm.label.trim();
    if (!label) {
      toast.error('Please enter a payment mode name.');
      return;
    }
    setBusy(true);
    try {
      await createPaymentMode({
        label,
        icon: newForm.icon,
        color: newForm.color,
        isDigital: newForm.isDigital,
      });
      toast.success(`Added "${label}"`);
      setNewForm(EMPTY_FORM);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Could not add payment mode');
    } finally {
      setBusy(false);
    }
  };

  const openEdit = (mode) => {
    setEditingMode(mode);
    setEditForm({
      label: mode.label || '',
      icon: mode.icon || '💳',
      color: mode.color || '#38bdf8',
      isDigital: mode.isDigital !== false,
    });
  };

  const handleSaveEdit = async (event) => {
    event.preventDefault();
    if (!editingMode) return;
    const label = editForm.label.trim();
    if (!label) {
      toast.error('Please enter a payment mode name.');
      return;
    }
    setBusy(true);
    try {
      await updatePaymentMode(editingMode.id, {
        label,
        icon: editForm.icon,
        color: editForm.color,
        isDigital: editForm.isDigital,
      });
      toast.success(`Updated "${label}"`);
      setEditingMode(null);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Could not update payment mode');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await deletePaymentMode(deleteTarget.id);
      toast.success(`Deleted "${deleteTarget.label}"`);
      setDeleteTarget(null);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Could not delete payment mode');
    } finally {
      setBusy(false);
    }
  };

  const previewColor = isGlass ? newForm.color : getClassicColorForHex(newForm.color);
  const canDelete = paymentModes.length > 1 && !isFallback;

  return (
    <div className="space-y-6">
      {isFallback && (
        <div
          role="status"
          className="rounded-xl border border-amber-300/70 bg-amber-50/90 dark:bg-amber-900/25 dark:border-amber-700/60 glass:bg-amber-400/15 glass:border-amber-300/35 px-4 py-3 text-xs text-amber-900 dark:text-amber-200 glass:text-amber-100"
        >
          Showing built-in payment modes. Deploy or connect to the latest backend API to save custom additions, edits, and deletions.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Add new mode */}
        <section className="glass-surface p-5 space-y-4">
          <div>
            <h2 className="font-semibold text-gray-800 dark:text-white glass:text-white">
              Add payment mode
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mt-0.5">
              Appears in Expense Form, filters, Pending imports, and Dashboard analytics.
            </p>
          </div>

          {/* Live badge preview */}
          <div className="glass-subcard p-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="h-2.5 w-2.5 rounded-full shrink-0"
                style={{ backgroundColor: previewColor }}
                aria-hidden="true"
              />
              <span className="text-base leading-none shrink-0" aria-hidden="true">
                {newForm.icon}
              </span>
              <span className="text-sm font-medium text-gray-800 dark:text-white glass:text-white truncate">
                {newForm.label.trim() || 'Mode preview'}
              </span>
            </div>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full shrink-0 bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 glass:bg-white/10 glass:text-glass-on-surface-variant">
              {newForm.isDigital ? 'Digital' : 'Cash'}
            </span>
          </div>

          <form onSubmit={handleCreate} className="space-y-4">
            <ModeFormFields
              value={newForm}
              onChange={setNewForm}
              disabled={busy || isFallback}
              idPrefix="new-mode"
            />
            <button
              type="submit"
              disabled={busy || isFallback || !newForm.label.trim()}
              className="w-full py-2.5 px-4 text-sm font-semibold glass-btn-primary disabled:opacity-50"
            >
              {busy ? 'Adding...' : '+ Add payment mode'}
            </button>
          </form>
        </section>

        {/* Saved modes grid */}
        <section className="lg:col-span-2 glass-surface p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-semibold text-gray-800 dark:text-white glass:text-white">
                Saved payment modes
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mt-0.5">
                Rename or restyle any mode anytime — historical expenses update automatically. Deleting removes it from dropdowns while keeping past records intact.
              </p>
            </div>
            <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 glass:bg-white/10 glass:text-glass-on-surface tabular-nums">
              {paymentModes.length} {paymentModes.length === 1 ? 'mode' : 'modes'}
            </span>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 animate-pulse">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-24 rounded-xl bg-gray-100 dark:bg-gray-800 glass:bg-white/5"
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {paymentModes.map((mode) => {
                const dotColor = isGlass
                  ? mode.color || '#38bdf8'
                  : getClassicColorForHex(mode.color || '#38bdf8');
                const count = Number(mode.expenseCount || 0);
                const editable = Boolean(mode.id) && !isFallback;

                return (
                  <div
                    key={mode.id || mode.code}
                    className="glass-subcard p-3.5 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="h-9 w-9 rounded-xl flex items-center justify-center text-lg shrink-0 border border-gray-200/70 dark:border-gray-700 glass:border-white/15"
                          style={{
                            backgroundColor: `${dotColor}22`,
                          }}
                          aria-hidden="true"
                        >
                          {mode.icon || '💳'}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="h-2 w-2 rounded-full shrink-0"
                              style={{ backgroundColor: dotColor }}
                              aria-hidden="true"
                            />
                            <p className="text-sm font-semibold text-gray-800 dark:text-white glass:text-white truncate">
                              {mode.label}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                            <span>{mode.isDigital === false ? 'Cash / Physical' : 'Digital'}</span>
                            <span>·</span>
                            {count > 0 ? (
                              <button
                                type="button"
                                onClick={() =>
                                  navigate(`/expenses?channel=${encodeURIComponent(mode.code)}`)
                                }
                                className="text-blue-600 dark:text-blue-400 glass:text-sky-300 hover:underline tabular-nums"
                              >
                                {count} {count === 1 ? 'expense' : 'expenses'}
                              </button>
                            ) : (
                              <span className="tabular-nums">0 expenses</span>
                            )}
                          </div>
                        </div>
                      </div>

                      {mode.isDefault && (
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full shrink-0 bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-300 glass:bg-white/10 glass:text-glass-on-surface-variant">
                          Built-in
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-2 border-t border-gray-100 dark:border-gray-700/70 glass:border-white/10">
                      <button
                        type="button"
                        disabled={!editable || busy}
                        onClick={() => openEdit(mode)}
                        className="text-xs font-medium text-blue-600 dark:text-blue-400 glass:text-glass-secondary hover:underline disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={!editable || !canDelete || busy}
                        title={
                          paymentModes.length <= 1
                            ? 'Keep at least one payment mode'
                            : `Delete ${mode.label}`
                        }
                        onClick={() => setDeleteTarget(mode)}
                        className="text-xs font-medium text-red-600 dark:text-red-400 glass:text-glass-error hover:underline disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Edit Payment Mode Modal */}
      <Dialog
        open={Boolean(editingMode)}
        onClose={() => {
          if (!busy) setEditingMode(null);
        }}
        className="relative z-50"
      >
        <div className="fixed inset-0 glass-scrim fade-scrim" aria-hidden="true" />
        <div className="fixed inset-0 flex items-center justify-center p-4 overflow-y-auto">
          <DialogPanel className="max-w-md w-full glass-surface-elevated spring-pop p-6 space-y-4">
            <DialogTitle className="text-lg font-bold text-gray-800 dark:text-white glass:text-white">
              Edit payment mode
            </DialogTitle>
            <form onSubmit={handleSaveEdit} className="space-y-4">
              <ModeFormFields
                value={editForm}
                onChange={setEditForm}
                disabled={busy}
                idPrefix="edit-mode"
              />
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setEditingMode(null)}
                  className="px-4 py-2 text-sm font-medium glass-btn-ghost disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy || !editForm.label.trim()}
                  className="px-4 py-2 text-sm font-semibold glass-btn-primary disabled:opacity-50"
                >
                  {busy ? 'Saving...' : 'Save changes'}
                </button>
              </div>
            </form>
          </DialogPanel>
        </div>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title={deleteTarget ? `Delete "${deleteTarget.label}"?` : 'Delete payment mode?'}
        message={
          deleteTarget && Number(deleteTarget.expenseCount || 0) > 0
            ? `Used by ${deleteTarget.expenseCount} existing ${
                deleteTarget.expenseCount === 1 ? 'expense' : 'expenses'
              }. Deleting removes it from your dropdowns, while past expenses keep their recorded payment mode.`
            : 'This removes the payment mode from your dropdowns. Existing expenses remain untouched.'
        }
        confirmLabel="Delete"
        variant="danger"
        busy={busy}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default PaymentModesManager;
