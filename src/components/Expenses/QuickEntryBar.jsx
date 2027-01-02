import { useState, useEffect } from 'react';
import { BoltIcon } from '@heroicons/react/24/outline';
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
    <div className={`glass-surface p-4 space-y-3 ${className}`}>
      <form onSubmit={handleQuickLog} className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex-1 min-w-0 relative">
          <BoltIcon
            className="h-4 w-4 text-slate-400 dark:text-slate-400 glass:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            placeholder='Quick log: "450 lunch swiggy hdfc" or "save 15000 sip sbi"'
            value={text}
            onChange={handleTextChange}
            className="w-full pl-9 pr-3 py-2 text-sm glass-input"
            aria-label="Quick natural language expense entry"
            maxLength={240}
          />
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {p && onPrefillEdit && (
            <button
              type="button"
              onClick={() => {
                onPrefillEdit(p);
                setText('');
                setPreview(null);
              }}
              className="flex-1 sm:flex-none px-3 py-2 text-xs sm:text-sm glass-btn-ghost"
            >
              Edit Details
            </button>
          )}
          <button
            type="submit"
            disabled={saving || parsing || !text.trim()}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm glass-btn-primary disabled:opacity-40"
          >
            <BoltIcon className="h-4 w-4" aria-hidden="true" />
            <span>{saving ? 'Logging...' : parsing ? 'Parsing...' : 'Quick Log'}</span>
          </button>
        </div>
      </form>

      {p && (
        <div className="spring-pop flex flex-wrap items-center gap-2 text-xs">
          <span className="px-2 py-1 rounded-md font-medium tabular-nums bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-900/35 dark:text-emerald-200 dark:border-emerald-700/50 glass:bg-emerald-400/15 glass:text-emerald-200 glass:border-emerald-300/30">
            {p.type === 'SAVINGS' ? 'Savings · ' : 'Expense · '}
            {formatIndianCurrency(p.amount)}
          </span>
          {preview.matchedCategory && (
            <span className="px-2 py-1 rounded-md glass-subcard text-slate-700 dark:text-slate-200 glass:text-slate-200">
              {preview.matchedCategory.name}
            </span>
          )}
          {p.merchant && (
            <span className="px-2 py-1 rounded-md glass-subcard text-slate-700 dark:text-slate-200 glass:text-slate-200">
              Merchant: {p.merchant}
            </span>
          )}
          {preview.matchedAccount && (
            <span className="px-2 py-1 rounded-md glass-subcard text-slate-700 dark:text-slate-200 glass:text-slate-200">
              Account: {preview.matchedAccount.name}
            </span>
          )}
          {p.paymentChannel && (
            <span className="px-2 py-1 rounded-md glass-subcard text-slate-600 dark:text-slate-300 glass:text-slate-300">
              {p.paymentChannel}
            </span>
          )}
          {p.note && (
            <span className="px-2 py-1 rounded-md glass-subcard text-slate-500 dark:text-slate-400 glass:text-slate-400">
              &quot;{p.note}&quot;
            </span>
          )}
          <span className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400 ml-auto tabular-nums">
            {p.date}
          </span>
        </div>
      )}
    </div>
  );
};

export default QuickEntryBar;
