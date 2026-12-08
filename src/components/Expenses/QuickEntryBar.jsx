import { useState, useEffect } from 'react';
import api from '../../api/client';
import toast from 'react-hot-toast';
import { formatIndianCurrency } from '../../utils/helpers';

const QuickEntryBar = ({ onCreated, onPrefillEdit, className = '' }) => {
  const [text, setText] = useState('');
  const [preview, setPreview] = useState(null);
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const trimmed = text.trim();
    if (!trimmed || !/\d/.test(trimmed)) {
      return undefined;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setParsing(true);
      try {
        const res = await api.post('/expenses/quick-parse', { text: trimmed });
        if (!cancelled) {
          setPreview(res.data);
        }
      } catch {
        if (!cancelled) {
          setPreview(null);
        }
      } finally {
        if (!cancelled) setParsing(false);
      }
    }, 280);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [text]);

  const handleTextChange = (e) => {
    const next = e.target.value;
    setText(next);
    if (!next.trim() || !/\d/.test(next)) {
      setPreview(null);
    }
  };

  const handleQuickLog = async (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;

    setSaving(true);
    try {
      let data = preview;
      if (!data?.parsed) {
        const parseRes = await api.post('/expenses/quick-parse', { text: trimmed });
        data = parseRes.data;
      }

      const p = data?.parsed;
      if (!p || !p.amount) {
        toast.error('Include an amount, e.g. "450 lunch swiggy hdfc"');
        return;
      }

      if (!p.categoryId) {
        if (onPrefillEdit) {
          onPrefillEdit(p);
          toast('Pick a category to finish saving');
          setText('');
          setPreview(null);
          return;
        }
        toast.error('Could not infer category — please open the full form.');
        return;
      }

      const created = await api.post('/expenses', {
        amount: p.amount,
        date: p.date,
        type: p.type || 'EXPENSE',
        merchant: p.merchant || undefined,
        note: p.note || undefined,
        categoryId: p.categoryId,
        accountId: p.accountId || undefined,
        paymentChannel: p.paymentChannel || undefined,
        source: 'QUICK_NL',
      });

      toast.success(
        p.type === 'SAVINGS'
          ? `Saved ${formatIndianCurrency(p.amount)} savings!`
          : `Logged ${formatIndianCurrency(p.amount)}${p.merchant ? ` at ${p.merchant}` : ''}`
      );
      setText('');
      setPreview(null);
      if (onCreated) onCreated(created.data);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Quick log failed');
    } finally {
      setSaving(false);
    }
  };

  const p = preview?.parsed;

  return (
    <div className={`glass-surface p-3.5 sm:p-4 space-y-2.5 ${className}`}>
      <form onSubmit={handleQuickLog} className="flex flex-wrap items-center gap-2.5">
        <div className="flex-1 min-w-[220px] relative">
          <input
            type="text"
            placeholder='⚡ Quick log: "450 lunch swiggy hdfc" or "save 15000 sip sbi"'
            value={text}
            onChange={handleTextChange}
            className="w-full px-3.5 py-2 text-sm glass-input"
            aria-label="Quick natural language expense entry"
            maxLength={240}
          />
        </div>
        {p && onPrefillEdit && (
          <button
            type="button"
            onClick={() => {
              onPrefillEdit(p);
              setText('');
              setPreview(null);
            }}
            className="px-3 py-2 text-xs font-medium glass-btn-ghost"
          >
            Edit Details
          </button>
        )}
        <button
          type="submit"
          disabled={saving || parsing || !text.trim()}
          className="px-4 py-2 text-xs sm:text-sm font-semibold glass-btn-primary disabled:opacity-40"
        >
          {saving ? 'Logging...' : parsing ? 'Parsing...' : '⚡ Quick Log'}
        </button>
      </form>

      {p && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="px-2 py-0.5 rounded-full font-semibold tabular-nums bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200 glass:bg-emerald-400/20 glass:text-emerald-200">
            {p.type === 'SAVINGS' ? '🏦 Save ' : '💸 '}
            {formatIndianCurrency(p.amount)}
          </span>
          {preview.matchedCategory && (
            <span className="px-2 py-0.5 rounded-full glass-subcard text-gray-700 dark:text-gray-200 glass:text-glass-on-surface">
              {preview.matchedCategory.icon} {preview.matchedCategory.name}
            </span>
          )}
          {p.merchant && (
            <span className="px-2 py-0.5 rounded-full glass-subcard text-gray-700 dark:text-gray-200 glass:text-glass-on-surface">
              🏪 {p.merchant}
            </span>
          )}
          {preview.matchedAccount && (
            <span className="px-2 py-0.5 rounded-full glass-subcard text-gray-700 dark:text-gray-200 glass:text-glass-on-surface">
              🏦 {preview.matchedAccount.name}
            </span>
          )}
          {p.paymentChannel && (
            <span className="px-2 py-0.5 rounded-full glass-subcard text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant">
              {p.paymentChannel}
            </span>
          )}
          {p.note && (
            <span className="px-2 py-0.5 rounded-full glass-subcard text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
              &quot;{p.note}&quot;
            </span>
          )}
          <span className="text-[11px] text-gray-400 glass:text-white/50 ml-auto">
            {p.date}
          </span>
        </div>
      )}
    </div>
  );
};

export default QuickEntryBar;
