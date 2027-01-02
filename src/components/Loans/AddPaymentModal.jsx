import { useEffect, useState } from 'react';
import api from '../../api/client';
import toast from 'react-hot-toast';
import { formatIndianCurrency } from '../../utils/helpers';
import { BUTTON, INPUT, LABEL, formatDate, formatMonths } from '../../utils/loans';
import ResponsiveSheet from '../Common/ResponsiveSheet';
import SegmentedControl from '../Common/SegmentedControl';

const todayInput = () => {
  const date = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

const MODES = [
  { value: 'EMI', label: 'Regular EMI' },
  { value: 'PREPAYMENT', label: 'Prepayment' },
  { value: 'ADJUSTMENT', label: 'Balance adjustment' },
];

/**
 * Record an EMI, a prepayment or a labelled balance adjustment.
 *
 * The prepayment impact is fetched from the server rather than calculated here,
 * so the number the user sees before saving is the same number the API reports
 * afterwards.
 */
const AddPaymentModal = ({ loan, summary, initialMode, initialAmount, onClose, onRecorded }) => {
  const [mode, setMode] = useState(initialMode || 'EMI');
  const [amount, setAmount] = useState(() => {
    if (initialAmount !== undefined && initialAmount !== null && String(initialAmount).trim() !== '') {
      return String(initialAmount);
    }
    return loan?.emiAmount ? String(loan.emiAmount) : '';
  });
  const [date, setDate] = useState(todayInput());
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState(null);
  const [previewing, setPreviewing] = useState(false);

  const previewAmount = parseFloat(amount);
  const canPreview =
    mode === 'PREPAYMENT' && Number.isFinite(previewAmount) && previewAmount > 0;

  // Live prepayment impact: interest saved, tenure reduced, revised payoff date.
  // The preview is only shown when it is meaningful, so nothing has to be reset
  // synchronously when the amount is cleared.
  useEffect(() => {
    if (!canPreview) return undefined;

    let cancelled = false;
    const timer = setTimeout(async () => {
      setPreviewing(true);
      try {
        const res = await api.post(`/loans/${loan.id}/simulate`, {
          extraAmount: previewAmount,
        });
        if (!cancelled) setPreview(res.data.prepayment);
      } catch {
        if (!cancelled) setPreview(null);
      } finally {
        if (!cancelled) setPreviewing(false);
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [canPreview, previewAmount, loan.id]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const value = parseFloat(amount);
    if (!Number.isFinite(value) || value <= 0) {
      toast.error('Enter an amount greater than zero');
      return;
    }

    setSaving(true);
    try {
      if (mode === 'ADJUSTMENT') {
        await api.post(`/loans/${loan.id}/adjust`, {
          amount: value,
          date: date || undefined,
          note: note || 'Manual balance adjustment',
        });
      } else {
        await api.post(`/loans/${loan.id}/payments`, {
          amount: value,
          kind: mode,
          date: date || undefined,
          note: note || undefined,
        });
      }
      toast.success(mode === 'PREPAYMENT' ? 'Prepayment recorded' : 'Payment recorded');
      onRecorded?.();
      onClose?.();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to record payment');
    } finally {
      setSaving(false);
    }
  };

  const outstanding = summary?.outstandingPrincipal;
  const formId = 'record-loan-payment-form';

  return (
    <ResponsiveSheet
      isOpen
      onClose={onClose}
      title="Record payment"
      subtitle={`${loan.name} · outstanding ${formatIndianCurrency(outstanding)}`}
      maxWidthClass="sm:max-w-lg"
      footer={
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className={BUTTON.secondary}>
            Cancel
          </button>
          <button type="submit" form={formId} disabled={saving} className={BUTTON.primary}>
            {saving ? 'Recording...' : 'Record payment'}
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        <SegmentedControl
          size="sm"
          fullWidth
          ariaLabel="Payment type"
          value={mode}
          onChange={setMode}
          options={MODES}
        />

        <form id={formId} onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className={LABEL} htmlFor="modal-amount">
              Amount (₹)
            </label>
            <input
              id="modal-amount"
              type="number"
              step="0.01"
              min="0.01"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              className={INPUT}
              autoFocus
              required
            />
            {mode === 'EMI' && loan.emiAmount ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                The scheduled EMI is {formatIndianCurrency(loan.emiAmount)}. The
                interest and principal split is calculated by the server.
              </p>
            ) : null}
            {mode === 'PREPAYMENT' ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                A prepayment goes entirely to principal and leaves your EMI
                unchanged — it shortens the loan instead.
              </p>
            ) : null}
            {mode === 'ADJUSTMENT' ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Use this to correct the balance. It is recorded as a labelled
                principal adjustment, never as interest.
              </p>
            ) : null}
          </div>

          <div>
            <label className={LABEL} htmlFor="modal-date">
              Date
            </label>
            <input
              id="modal-date"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className={INPUT}
            />
          </div>

          <div>
            <label className={LABEL} htmlFor="modal-note">
              Note
            </label>
            <input
              id="modal-note"
              type="text"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              className={INPUT}
              placeholder={mode === 'PREPAYMENT' ? 'e.g. Annual bonus' : 'e.g. February EMI'}
            />
          </div>

          {canPreview && (
            <div className="rounded-lg bg-teal-50/80 dark:bg-sky-950/30 glass:bg-emerald-400/15 border border-teal-200/80 dark:border-sky-800/40 glass:border-emerald-300/25 p-4">
              <p className="text-sm font-semibold text-teal-900 dark:text-sky-200 glass:text-emerald-200 mb-2">
                Impact of this prepayment
              </p>
              {previewing ? (
                <p className="text-sm text-teal-800 dark:text-sky-300 glass:text-glass-on-surface-variant">Calculating...</p>
              ) : preview ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm tabular-nums">
                  <div>
                    <p className="text-xs text-teal-800 dark:text-sky-300 glass:text-glass-on-surface-variant">Interest saved</p>
                    <p className="font-bold text-teal-900 dark:text-white glass:text-emerald-300">
                      {formatIndianCurrency(preview.interestSaved)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-teal-800 dark:text-sky-300 glass:text-glass-on-surface-variant">Tenure reduced</p>
                    <p className="font-bold text-teal-900 dark:text-white glass:text-white">
                      {formatMonths(preview.monthsSaved)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-teal-800 dark:text-sky-300 glass:text-glass-on-surface-variant">New payoff</p>
                    <p className="font-bold text-teal-900 dark:text-white glass:text-white">
                      {formatDate(preview.newPayoffDate)}
                    </p>
                  </div>
                  <div className="sm:col-span-3">
                    <p className="text-xs text-teal-800 dark:text-sky-300 glass:text-glass-on-surface-variant">EMI after prepayment</p>
                    <p className="font-semibold text-teal-900 dark:text-white glass:text-white">
                      {formatIndianCurrency(preview.emiAfter)} (unchanged)
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-teal-800 dark:text-sky-300 glass:text-glass-on-surface-variant">
                  Enter an amount to see the interest and time you would save.
                </p>
              )}
            </div>
          )}
        </form>
      </div>
    </ResponsiveSheet>
  );
};

export default AddPaymentModal;
