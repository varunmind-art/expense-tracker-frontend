import { useState, useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client';
import toast from 'react-hot-toast';
import { usePaymentModes } from '../../context/PaymentModesContext';
import { extractExpenseTags } from '../../utils/phase2';
import { isLikelyEmiText } from '../../utils/emiDetection';
import {
  fetchExpenseFormMerchants,
  getSelectedMerchantStatus,
  getMerchantHelperState,
} from '../../utils/merchantOptions';
import ResponsiveSheet from '../Common/ResponsiveSheet';
import SegmentedControl from '../Common/SegmentedControl';
import SearchableCombobox from '../Common/SearchableCombobox';
import FilterChip from '../Common/FilterChip';

const buildInitialFormData = (initialData, categories) => {
  if (initialData) {
    const requestedType = initialData.type || 'EXPENSE';
    const matchingCat = categories.find((c) => (c.type || 'EXPENSE') === requestedType) || categories[0];
    return {
      amount: initialData.amount || '',
      date: initialData.date
        ? new Date(initialData.date).toISOString().split('T')[0]
        : new Date().toISOString().split('T')[0],
      note: initialData.note || '',
      merchant: initialData.merchant || '',
      categoryId: initialData.categoryId || (matchingCat ? matchingCat.id : ''),
      receiptUrl: initialData.receiptUrl || '',
      type: requestedType,
      accountId: initialData.accountId || '',
      paymentChannel: initialData.paymentChannel || '',
      goalId: initialData.goalId || '',
      tagIds: extractExpenseTags(initialData).map((t) => t.id),
    };
  }
  const firstCat = categories[0];
  return {
    amount: '',
    date: new Date().toISOString().split('T')[0],
    note: '',
    merchant: '',
    categoryId: firstCat ? firstCat.id : '',
    receiptUrl: '',
    type: firstCat?.type || 'EXPENSE',
    accountId: '',
    paymentChannel: '',
    goalId: '',
    tagIds: [],
  };
};

const ExpenseFormBody = ({ onClose, onSubmit, initialData, categories, accounts = [], isLoading }) => {
  const { paymentModes, getModeDisplay } = usePaymentModes();
  const [formData, setFormData] = useState(() => buildInitialFormData(initialData, categories));
  const isEditing = Boolean(initialData?.id);

  const [managedMerchants, setManagedMerchants] = useState([]);
  const [inactiveMerchants, setInactiveMerchants] = useState([]);
  const [merchantSource, setMerchantSource] = useState('managed');
  const [merchantsLoading, setMerchantsLoading] = useState(true);
  const [merchantsError, setMerchantsError] = useState(null);
  const [usedMerchantFallback, setUsedMerchantFallback] = useState(false);
  const merchantReqIdRef = useRef(0);

  const [userTouchedCategory, setUserTouchedCategory] = useState(false);
  const [userTouchedChannel, setUserTouchedChannel] = useState(false);
  const [suggestion, setSuggestion] = useState(null);
  const [suggestionDismissed, setSuggestionDismissed] = useState(false);

  const [availableTags, setAvailableTags] = useState([]);
  const [newTagInput, setNewTagInput] = useState('');
  const [creatingTag, setCreatingTag] = useState(false);
  const [goals, setGoals] = useState([]);

  const selectedCategory = categories.find((c) => c.id === formData.categoryId);

  const applyMerchantResult = (result) => {
    setManagedMerchants(result.merchants);
    setInactiveMerchants(result.inactiveMerchants);
    setMerchantSource(result.source);
    setMerchantsError(result.error);
    setUsedMerchantFallback(result.usedFallback);
    setMerchantsLoading(false);
  };

  // Load saved merchants independently so slow/failing tags or goals never block the dropdown
  useEffect(() => {
    const reqId = ++merchantReqIdRef.current;
    fetchExpenseFormMerchants(api).then((result) => {
      if (merchantReqIdRef.current !== reqId) return;
      applyMerchantResult(result);
    });
    return () => {
      merchantReqIdRef.current += 1;
    };
  }, []);

  const handleRetryMerchants = async () => {
    const reqId = ++merchantReqIdRef.current;
    setMerchantsLoading(true);
    setMerchantsError(null);
    const result = await fetchExpenseFormMerchants(api, { skipCache: true });
    if (merchantReqIdRef.current !== reqId) return;
    applyMerchantResult(result);
  };

  // Load tags independently
  useEffect(() => {
    let cancelled = false;
    api
      .get('/tags')
      .then((res) => {
        if (!cancelled) setAvailableTags(res.data || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Load goals independently
  useEffect(() => {
    let cancelled = false;
    api
      .get('/goals')
      .then((res) => {
        if (!cancelled) {
          setGoals((res.data?.goals || []).filter((g) => g.status !== 'PAUSED'));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const activeMerchantText = formData.merchant.trim();
  const activeNoteText = formData.note.trim();

  // Live auto-categorization suggestion when creating a new entry
  useEffect(() => {
    if (isEditing) return undefined;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      if (!activeMerchantText && !activeNoteText) {
        if (!cancelled) setSuggestion(null);
        return;
      }
      try {
        const res = await api.post('/categorization-rules/suggest', {
          merchant: activeMerchantText || undefined,
          note: activeNoteText || undefined,
          amount: formData.amount ? parseFloat(formData.amount) : undefined,
        });
        if (cancelled) return;
        const data = res.data;
        if (!data?.matched) {
          setSuggestion(null);
          return;
        }
        setSuggestion(data);
        setSuggestionDismissed(false);

        setFormData((prev) => {
          let next = prev;
          if (!userTouchedCategory && data.categoryId) {
            const matchedCat = categories.find((c) => c.id === data.categoryId);
            if (matchedCat) {
              next = {
                ...next,
                categoryId: matchedCat.id,
                type:
                  data.entryType === 'SAVINGS'
                    ? 'SAVINGS'
                    : matchedCat.type || 'EXPENSE',
              };
            }
          }
          if (!userTouchedChannel && data.paymentChannel) {
            next = {
              ...next,
              paymentChannel: data.paymentChannel,
            };
          }
          return next;
        });
      } catch {
        // Ignore non-blocking suggestion errors
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    isEditing,
    activeMerchantText,
    activeNoteText,
    formData.amount,
    categories,
    userTouchedCategory,
    userTouchedChannel,
  ]);

  const handleApplySuggestion = () => {
    if (!suggestion?.matched) return;
    setFormData((prev) => {
      let next = prev;
      if (suggestion.categoryId) {
        const matchedCat = categories.find((c) => c.id === suggestion.categoryId);
        if (matchedCat) {
          next = {
            ...next,
            categoryId: matchedCat.id,
            type:
              suggestion.entryType === 'SAVINGS'
                ? 'SAVINGS'
                : matchedCat.type || 'EXPENSE',
          };
        }
      }
      if (suggestion.paymentChannel) {
        next = {
          ...next,
          paymentChannel: suggestion.paymentChannel,
        };
      }
      return next;
    });
    setUserTouchedCategory(false);
    setUserTouchedChannel(false);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === 'paymentChannel') {
      setUserTouchedChannel(true);
    }
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleCategoryChange = (newCategoryId) => {
    const cat = categories.find((c) => c.id === newCategoryId);
    setUserTouchedCategory(true);
    setFormData((prev) => ({
      ...prev,
      categoryId: newCategoryId,
      type: cat?.type || 'EXPENSE',
    }));
  };

  const handleMerchantChange = (nextMerchant) => {
    setFormData((prev) => ({ ...prev, merchant: nextMerchant || '' }));
  };

  const handleToggleTag = (tagId) => {
    setFormData((prev) => ({
      ...prev,
      tagIds: prev.tagIds.includes(tagId)
        ? prev.tagIds.filter((id) => id !== tagId)
        : [...prev.tagIds, tagId],
    }));
  };

  const handleQuickCreateTag = async () => {
    const clean = newTagInput.trim().replace(/^#+/, '');
    if (!clean) return;
    setCreatingTag(true);
    try {
      const res = await api.post('/tags', { name: clean });
      const created = res.data;
      setAvailableTags((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
      setFormData((prev) => ({
        ...prev,
        tagIds: prev.tagIds.includes(created.id) ? prev.tagIds : [...prev.tagIds, created.id],
      }));
      setNewTagInput('');
    } catch (error) {
      toast.error(error.response?.data?.error || 'Could not create tag');
    } finally {
      setCreatingTag(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    const finalMerchant = formData.merchant.trim();

    if (!formData.amount || parseFloat(formData.amount) <= 0) {
      toast.error('Please enter a valid amount.');
      return;
    }
    // New expenses must state how they were paid. Editing a historical record may
    // keep it Unspecified rather than forcing a backfill.
    if (!initialData?.id && !formData.paymentChannel) {
      toast.error('Choose a payment mode');
      return;
    }

    if (!formData.categoryId) {
      toast.error('Please select a category.');
      return;
    }
    onSubmit({
      ...formData,
      merchant: finalMerchant,
      amount: parseFloat(formData.amount),
      goalId: formData.type === 'SAVINGS' && formData.goalId ? formData.goalId : null,
      tagIds: formData.tagIds || [],
    });
  };

  const isSavings = formData.type === 'SAVINGS';
  const categoryType = selectedCategory?.type || 'EXPENSE';
  const typeOverridden = categoryType !== formData.type;

  // Is current merchant missing from the active dropdown list?
  const merchantStatus = getSelectedMerchantStatus(
    formData.merchant,
    managedMerchants,
    inactiveMerchants
  );
  const merchantHelper = getMerchantHelperState({
    loading: merchantsLoading,
    error: merchantsError,
    merchants: managedMerchants,
    inactiveMerchants,
    source: merchantSource,
    usedFallback: usedMerchantFallback,
  });
  const showEmiHint =
    !initialData?.id &&
    !isSavings &&
    isLikelyEmiText({ merchant: formData.merchant, note: formData.note });

  const categoryOptions = useMemo(() => {
    const expCats = categories
      .filter((c) => (c.type || 'EXPENSE') === 'EXPENSE')
      .map((cat) => ({
        value: cat.id,
        label: cat.name,
        prefix: cat.icon,
        group: 'Expense Categories',
        keywords: `expense ${cat.name}`,
      }));
    const savCats = categories
      .filter((c) => c.type === 'SAVINGS')
      .map((cat) => ({
        value: cat.id,
        label: cat.name,
        prefix: cat.icon,
        group: 'Savings Categories',
        keywords: `savings ${cat.name}`,
      }));
    return [...expCats, ...savCats];
  }, [categories]);

  const merchantOptions = useMemo(() => {
    const base = managedMerchants.map((m) => ({
      value: m.name,
      label: m.name,
    }));
    if (!merchantStatus.inList && formData.merchant) {
      base.unshift({
        value: formData.merchant,
        label: formData.merchant,
        badge: merchantsLoading
          ? undefined
          : merchantStatus.isInactive
            ? 'inactive'
            : 'custom',
      });
    }
    return base;
  }, [managedMerchants, merchantStatus, formData.merchant, merchantsLoading]);

  const formId = 'expense-entry-form';

  return (
    <ResponsiveSheet
      isOpen
      onClose={onClose}
      title={initialData?.id ? 'Edit Entry' : isSavings ? 'Log Savings' : 'Add Expense'}
      subtitle={
        selectedCategory
          ? `Category type: ${categoryType === 'SAVINGS' ? 'Savings' : 'Expense'}${
              typeOverridden ? ' (overridden)' : ''
            }`
          : undefined
      }
      maxWidthClass="sm:max-w-lg"
      footer={
        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 glass-btn-ghost text-sm font-medium"
          >
            Cancel
          </button>
          <button
            type="submit"
            form={formId}
            disabled={isLoading}
            className={`px-5 py-2 text-sm font-semibold rounded-lg transition disabled:opacity-50 ${
              isSavings
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white glass:bg-emerald-400 glass:text-slate-950 glass:hover:bg-emerald-300'
                : 'glass-btn-primary'
            }`}
          >
            {isLoading ? 'Saving...' : 'Save'}
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        <SegmentedControl
          fullWidth
          ariaLabel="Entry type"
          value={formData.type}
          onChange={(nextType) => setFormData((p) => ({ ...p, type: nextType }))}
          options={[
            { value: 'EXPENSE', label: 'Expense' },
            { value: 'SAVINGS', label: 'Savings', tone: 'emerald' },
          ]}
        />

        {showEmiHint && (
          <div className="rounded-lg border border-emerald-300/70 bg-emerald-50/90 dark:bg-emerald-900/25 dark:border-emerald-700/60 glass:bg-emerald-400/15 glass:border-emerald-300/35 px-3 py-2 text-xs text-emerald-900 dark:text-emerald-200 glass:text-emerald-100">
            Looks like a Bank EMI — loan repayments belong in{' '}
            <Link
              to="/loans"
              onClick={onClose}
              className="font-semibold underline hover:opacity-80"
            >
              Loans
            </Link>{' '}
            so your principal balance stays accurate.
          </div>
        )}

        <form id={formId} onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 glass:text-glass-on-surface mb-1.5">
                Amount (₹){' '}
                {isSavings && (
                  <span className="text-emerald-600 dark:text-emerald-400 glass:text-emerald-300 text-xs">
                    (savings)
                  </span>
                )}
              </label>
              <input
                type="number"
                name="amount"
                value={formData.amount}
                onChange={handleChange}
                step="0.01"
                min="0"
                className="w-full px-3 py-2 text-sm glass-input tabular-nums"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 glass:text-glass-on-surface mb-1.5">
                Date
              </label>
              <input
                type="date"
                name="date"
                value={formData.date}
                onChange={handleChange}
                className="w-full px-3 py-2 text-sm glass-input tabular-nums"
                required
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="expense-category-combobox"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 glass:text-glass-on-surface mb-1.5"
            >
              Category
            </label>
            <SearchableCombobox
              id="expense-category-combobox"
              ariaLabel="Category"
              options={categoryOptions}
              value={formData.categoryId}
              onChange={handleCategoryChange}
              placeholder="Type to search categories…"
              clearable={false}
            />
          </div>

          <div>
            <label
              htmlFor="expense-merchant-combobox"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 glass:text-glass-on-surface mb-1.5"
            >
              Merchant / Shop / Website{' '}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400 glass:text-glass-on-surface-variant">
                (optional — type to search or add new)
              </span>
            </label>
            <SearchableCombobox
              id="expense-merchant-combobox"
              ariaLabel="Merchant"
              options={merchantOptions}
              value={formData.merchant}
              onChange={handleMerchantChange}
              placeholder={
                merchantsLoading ? 'Loading saved merchants…' : 'Search or type a new merchant…'
              }
              emptyOptionLabel="No merchant"
              allowCreate
              createPrefix="Use new merchant"
            />

            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs tabular-nums">
              <span
                role={merchantHelper.tone === 'error' ? 'alert' : undefined}
                className={
                  merchantHelper.tone === 'error'
                    ? 'text-rose-600 dark:text-rose-400 glass:text-rose-300 font-medium'
                    : merchantHelper.tone === 'warning'
                      ? 'text-amber-700 dark:text-amber-300 glass:text-amber-300'
                      : 'text-slate-600 dark:text-slate-400 glass:text-glass-on-surface-variant'
                }
              >
                {merchantHelper.text}
              </span>
              {merchantHelper.showRetry && (
                <>
                  <span aria-hidden="true" className="text-slate-400 dark:text-slate-500 glass:text-white/40">·</span>
                  <button
                    type="button"
                    onClick={handleRetryMerchants}
                    className="font-medium text-teal-700 dark:text-sky-400 glass:text-sky-300 hover:underline"
                  >
                    Retry
                  </button>
                </>
              )}
              <span aria-hidden="true" className="text-slate-400 dark:text-slate-500 glass:text-white/40">·</span>
              <Link
                to="/merchants"
                onClick={onClose}
                className="font-medium text-teal-700 dark:text-sky-400 glass:text-sky-300 hover:underline"
              >
                Manage
              </Link>
            </div>

            {!isEditing && suggestion?.matched && !suggestionDismissed && (
              <div className="mt-2 glass-subcard px-3 py-2 flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-700 dark:text-slate-200 glass:text-white truncate">
                  Auto-matched via{' '}
                  <strong>
                    {suggestion.matchedBy === 'USER_RULE'
                      ? 'Rule'
                      : suggestion.matchedBy === 'MERCHANT_DEFAULT'
                        ? 'Learned Merchant'
                        : 'Learned Rule'}
                  </strong>
                  :{' '}
                  {suggestion.category
                    ? `${suggestion.category.icon || ''} ${suggestion.category.name}`.trim()
                    : 'Mode'}
                  {suggestion.paymentChannel
                    ? ` · ${getModeDisplay(suggestion.paymentChannel).label}`
                    : ''}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  {(userTouchedCategory || userTouchedChannel) && (
                    <button
                      type="button"
                      onClick={handleApplySuggestion}
                      className="font-semibold text-teal-700 dark:text-sky-400 glass:text-sky-300 hover:underline"
                    >
                      Apply
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSuggestionDismissed(true)}
                    aria-label="Dismiss suggestion"
                    className="text-slate-400 hover:text-slate-700 dark:hover:text-white glass:text-white/60 glass:hover:text-white"
                  >
                    ✕
                  </button>
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 glass:text-glass-on-surface mb-1.5">
              Note (optional)
            </label>
            <input
              type="text"
              name="note"
              value={formData.note}
              onChange={handleChange}
              placeholder={isSavings ? 'SIP, Emergency fund, etc.' : 'Lunch, Uber, etc.'}
              className="w-full px-3 py-2 text-sm glass-input"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 glass:text-glass-on-surface">
                  Payment Mode {initialData?.id ? '' : <span className="text-rose-500 glass:text-glass-error">*</span>}
                </label>
                <Link
                  to="/accounts?tab=modes"
                  onClick={onClose}
                  className="text-xs font-medium text-teal-700 dark:text-sky-400 glass:text-sky-300 hover:underline"
                >
                  Manage
                </Link>
              </div>
              <select
                name="paymentChannel"
                value={formData.paymentChannel}
                onChange={handleChange}
                required={!initialData?.id}
                className="w-full px-3 py-2 text-sm glass-input"
              >
                <option value="">{initialData?.id ? 'Unspecified' : 'Choose a mode'}</option>
                {paymentModes.map((mode) => (
                  <option key={mode.code} value={mode.code}>
                    {mode.icon ? `${mode.icon} ` : ''}{mode.label}
                  </option>
                ))}
                {formData.paymentChannel &&
                  !paymentModes.some(
                    (m) => m.code.toUpperCase() === formData.paymentChannel.toUpperCase()
                  ) && (
                    <option value={formData.paymentChannel}>
                      {getModeDisplay(formData.paymentChannel).label} (archived)
                    </option>
                  )}
              </select>
            </div>

            {accounts.length > 0 && (
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 glass:text-glass-on-surface mb-1.5">
                  Paid from (optional)
                </label>
                <select
                  name="accountId"
                  value={formData.accountId}
                  onChange={handleChange}
                  className="w-full px-3 py-2 text-sm glass-input"
                >
                  <option value="">Not specified</option>
                  {accounts.map((account) => (
                    <option key={account.id} value={account.id}>
                      {account.type === 'CREDIT_CARD' ? 'Card' : 'Bank'} — {account.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {isSavings && goals.length > 0 && (
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 glass:text-glass-on-surface mb-1.5">
                Link to Sinking Fund / Goal (optional)
              </label>
              <select
                name="goalId"
                value={formData.goalId}
                onChange={handleChange}
                className="w-full px-3 py-2 text-sm glass-input"
              >
                <option value="">Not linked to a goal</option>
                {goals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.icon} {g.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 glass:text-glass-on-surface mb-1.5">
              Tags{' '}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400 glass:text-glass-on-surface-variant">
                (optional)
              </span>
            </label>
            {availableTags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-2">
                {availableTags.map((tag) => (
                  <FilterChip
                    key={tag.id}
                    label={`#${tag.name}`}
                    active={formData.tagIds.includes(tag.id)}
                    showCheck
                    onClick={() => handleToggleTag(tag.id)}
                  />
                ))}
              </div>
            )}
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="New #tag (e.g. GoaTrip, Tax80C)"
                value={newTagInput}
                onChange={(e) => setNewTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleQuickCreateTag();
                  }
                }}
                className="flex-1 px-3 py-1.5 text-xs glass-input"
              />
              <button
                type="button"
                disabled={creatingTag || !newTagInput.trim()}
                onClick={handleQuickCreateTag}
                className="px-3 py-1.5 text-xs glass-btn-ghost disabled:opacity-40"
              >
                {creatingTag ? '...' : '+ Tag'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </ResponsiveSheet>
  );
};

const ExpenseForm = (props) => {
  if (!props.isOpen) return null;
  const formKey = `${props.initialData?.id || 'new'}-${props.categories?.length || 0}`;
  return <ExpenseFormBody key={formKey} {...props} />;
};

export default ExpenseForm;