import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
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

  // ⭐ Saved merchant list (loaded independently of tags and goals)
  const [managedMerchants, setManagedMerchants] = useState([]);
  const [inactiveMerchants, setInactiveMerchants] = useState([]);
  const [merchantSource, setMerchantSource] = useState('managed');
  const [merchantsLoading, setMerchantsLoading] = useState(true);
  const [merchantsError, setMerchantsError] = useState(null);
  const [usedMerchantFallback, setUsedMerchantFallback] = useState(false);
  const merchantReqIdRef = useRef(0);
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [newMerchantName, setNewMerchantName] = useState('');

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

  const activeMerchantText = (isAddingNew ? newMerchantName : formData.merchant).trim();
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

  const handleCategoryChange = (e) => {
    const newCategoryId = e.target.value;
    const cat = categories.find((c) => c.id === newCategoryId);
    setUserTouchedCategory(true);
    setFormData((prev) => ({
      ...prev,
      categoryId: newCategoryId,
      type: cat?.type || 'EXPENSE',
    }));
  };

  // Merchant select handler
  const handleMerchantSelect = (e) => {
    const value = e.target.value;
    if (value === '__NEW__') {
      setIsAddingNew(true);
      setNewMerchantName('');
      setFormData((prev) => ({ ...prev, merchant: '' }));
    } else {
      setIsAddingNew(false);
      setFormData((prev) => ({ ...prev, merchant: value }));
    }
  };

  const handleConfirmNewMerchant = () => {
    const name = newMerchantName.trim();
    if (!name) {
      toast.error('Enter a merchant name');
      return;
    }
    setFormData((prev) => ({ ...prev, merchant: name }));
    setIsAddingNew(false);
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

    // If a new merchant is being typed but not confirmed, use it anyway
    let finalMerchant = formData.merchant;
    if (isAddingNew && newMerchantName.trim()) {
      finalMerchant = newMerchantName.trim();
    }

    if (!formData.amount || parseFloat(formData.amount) <= 0) {
      toast.error('Please enter a valid amount.');
      return;
    }
    // New expenses must state how they were paid. Editing a historical record may
    // keep it Unspecified rather than forcing a backfill.
    if (!initialData && !formData.paymentChannel) {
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

  const modal = (
    <div className="fixed inset-0 glass-scrim fade-scrim flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="glass-surface-elevated spring-pop max-w-md w-full p-6 my-8">
        <h2 className="text-2xl font-bold text-gray-800 dark:text-white glass:text-white mb-4">
          {initialData?.id ? 'Edit Entry' : isSavings ? 'Add Savings' : 'Add Expense'}
        </h2>

        {/* Type Toggle */}
        <div className="flex rounded-lg glass:rounded-xl overflow-hidden border dark:border-gray-600 glass:border-white/20 mb-2">
          <button
            type="button"
            onClick={() => setFormData((p) => ({ ...p, type: 'EXPENSE' }))}
            className={`flex-1 py-2 text-sm font-medium transition ${
              !isSavings
                ? 'bg-blue-600 text-white glass:bg-white glass:text-[#2f3131]'
                : 'bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600 glass:bg-white/5 glass:text-white/80 glass:hover:bg-white/10'
            }`}
          >
            💰 Expense
          </button>
          <button
            type="button"
            onClick={() => setFormData((p) => ({ ...p, type: 'SAVINGS' }))}
            className={`flex-1 py-2 text-sm font-medium transition ${
              isSavings
                ? 'bg-green-600 text-white glass:bg-emerald-400/90 glass:text-[#06281c]'
                : 'bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600 glass:bg-white/5 glass:text-white/80 glass:hover:bg-white/10'
            }`}
          >
            🏦 Savings
          </button>
        </div>

        {selectedCategory && (
          <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mb-3">
            Category type:{' '}
            <span className={categoryType === 'SAVINGS' ? 'text-green-600 dark:text-green-400 glass:text-emerald-300 font-medium' : 'text-blue-600 dark:text-blue-400 glass:text-glass-secondary font-medium'}>
              {categoryType === 'SAVINGS' ? '🏦 Savings' : '💰 Expense'}
            </span>
            {typeOverridden && <span className="ml-2 text-amber-600 dark:text-amber-400 glass:text-amber-300">(overridden)</span>}
          </p>
        )}

        {showEmiHint && (
          <div className="mb-3 rounded-xl border border-emerald-300/70 bg-emerald-50/90 dark:bg-emerald-900/25 dark:border-emerald-700/60 glass:bg-emerald-400/15 glass:border-emerald-300/35 px-3 py-2 text-xs text-emerald-900 dark:text-emerald-200 glass:text-emerald-100">
            🏦 Looks like a Bank EMI — loan repayments belong in{' '}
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

        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 glass:text-glass-on-surface mb-2">
              Amount (₹) {isSavings && <span className="text-green-600 glass:text-emerald-300 text-xs">(savings)</span>}
            </label>
            <input
              type="number"
              name="amount"
              value={formData.amount}
              onChange={handleChange}
              step="0.01"
              min="0"
              className="w-full px-4 py-2 glass-input tabular-nums"
              required
            />
          </div>

          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 glass:text-glass-on-surface mb-2">Date</label>
            <input
              type="date"
              name="date"
              value={formData.date}
              onChange={handleChange}
              className="w-full px-4 py-2 glass-input"
              required
            />
          </div>

          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 glass:text-glass-on-surface mb-2">Category</label>
            <select
              name="categoryId"
              value={formData.categoryId}
              onChange={handleCategoryChange}
              className="w-full px-4 py-2 glass-input"
              required
            >
              <optgroup label="💰 Expense Categories">
                {categories.filter((c) => (c.type || 'EXPENSE') === 'EXPENSE').map((cat) => (
                  <option key={cat.id} value={cat.id}>{cat.icon} {cat.name}</option>
                ))}
              </optgroup>
              <optgroup label="🏦 Savings Categories">
                {categories.filter((c) => c.type === 'SAVINGS').map((cat) => (
                  <option key={cat.id} value={cat.id}>{cat.icon} {cat.name}</option>
                ))}
              </optgroup>
            </select>
          </div>

          {/* ⭐ Merchant: managed dropdown + inline add-new */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 glass:text-glass-on-surface mb-2">
              Merchant / Shop / Website <span className="text-xs text-gray-500 glass:text-glass-on-surface-variant">(optional)</span>
            </label>

            {!isAddingNew ? (
              <div className="space-y-2">
                <select
                  value={formData.merchant}
                  onChange={handleMerchantSelect}
                  aria-busy={merchantsLoading}
                  className="w-full px-4 py-2 glass-input"
                >
                  <option value="">
                    {merchantsLoading ? '— Loading saved merchants… —' : '— No merchant —'}
                  </option>
                  {managedMerchants.map((m) => (
                    <option key={m.id} value={m.name}>{m.name}</option>
                  ))}
                  {/* Preserve existing merchant when editing if inactive or not in list */}
                  {!merchantStatus.inList && formData.merchant && (
                    <option value={formData.merchant}>
                      {merchantsLoading
                        ? formData.merchant
                        : `${formData.merchant} (${merchantStatus.isInactive ? 'inactive' : 'not in list'})`}
                    </option>
                  )}
                  <option value="__NEW__">+ Add new merchant…</option>
                </select>
              </div>
            ) : (
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="e.g., Amazon, Swiggy"
                  value={newMerchantName}
                  onChange={(e) => setNewMerchantName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleConfirmNewMerchant();
                    }
                  }}
                  className="flex-1 px-4 py-2 glass-input"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={handleConfirmNewMerchant}
                  className="px-3 py-2 glass-btn-primary text-sm"
                >
                  Use
                </button>
                <button
                  type="button"
                  onClick={() => { setIsAddingNew(false); setNewMerchantName(''); }}
                  className="px-3 py-2 glass-btn-ghost text-sm"
                >
                  Cancel
                </button>
              </div>
            )}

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
                    className="font-medium text-blue-600 dark:text-blue-400 glass:text-glass-secondary hover:underline"
                  >
                    Retry
                  </button>
                </>
              )}
              <span aria-hidden="true" className="text-slate-400 dark:text-slate-500 glass:text-white/40">·</span>
              <Link
                to="/merchants"
                onClick={onClose}
                className="font-medium text-blue-600 dark:text-blue-400 glass:text-glass-secondary hover:underline"
              >
                Manage
              </Link>
            </div>

            {!isEditing && suggestion?.matched && !suggestionDismissed && (
              <div className="mt-2 glass-subcard px-3 py-2 flex items-center justify-between gap-2 text-xs">
                <span className="text-gray-700 dark:text-gray-200 glass:text-white truncate">
                  ✨ Auto-matched via{' '}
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
                      className="font-semibold text-blue-600 dark:text-blue-400 glass:text-glass-secondary hover:underline"
                    >
                      Apply
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSuggestionDismissed(true)}
                    aria-label="Dismiss suggestion"
                    className="text-gray-400 hover:text-gray-700 dark:hover:text-white glass:text-white/60 glass:hover:text-white"
                  >
                    ✕
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 glass:text-glass-on-surface mb-2">Note (optional)</label>
            <input
              type="text"
              name="note"
              value={formData.note}
              onChange={handleChange}
              placeholder={isSavings ? 'SIP, Emergency fund, etc.' : 'Lunch, Uber, etc.'}
              className="w-full px-4 py-2 glass-input"
            />
          </div>

          <div className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 glass:text-glass-on-surface">
                Payment Mode {initialData ? '' : <span className="text-red-500 glass:text-glass-error">*</span>}
              </label>
              <Link
                to="/accounts?tab=modes"
                onClick={onClose}
                className="text-xs font-medium text-blue-600 dark:text-blue-400 glass:text-glass-secondary hover:underline"
              >
                Manage modes
              </Link>
            </div>
            <select
              name="paymentChannel"
              value={formData.paymentChannel}
              onChange={handleChange}
              required={!initialData}
              className="w-full px-4 py-2 glass-input"
            >
              <option value="">{initialData ? 'Unspecified' : 'Choose a payment mode'}</option>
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
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 glass:text-glass-on-surface mb-2">Paid from (optional)</label>
              <select
                name="accountId"
                value={formData.accountId}
                onChange={handleChange}
                className="w-full px-4 py-2 glass-input"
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

          {isSavings && goals.length > 0 && (
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 glass:text-glass-on-surface mb-2">
                Link to Sinking Fund / Goal (optional)
              </label>
              <select
                name="goalId"
                value={formData.goalId}
                onChange={handleChange}
                className="w-full px-4 py-2 glass-input"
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

          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 glass:text-glass-on-surface mb-2">
              Tags <span className="text-xs text-gray-500 glass:text-glass-on-surface-variant">(optional)</span>
            </label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {availableTags.map((tag) => {
                const active = formData.tagIds.includes(tag.id);
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => handleToggleTag(tag.id)}
                    className={`px-2.5 py-1 rounded-full text-xs font-medium transition ${
                      active
                        ? 'bg-indigo-600 text-white glass:bg-indigo-400/80 glass:text-[#0b1026]'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-200 glass:bg-white/10 glass:text-white/80 glass:border glass:border-white/15'
                    }`}
                  >
                    #{tag.name}
                  </button>
                );
              })}
            </div>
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

          <div className="flex justify-end space-x-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 glass-btn-ghost text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className={`px-5 py-2 text-sm font-semibold rounded-lg transition disabled:opacity-50 ${
                isSavings
                  ? 'bg-green-600 hover:bg-green-700 text-white glass:bg-emerald-400 glass:text-[#06281c] glass:hover:bg-emerald-300 glass:rounded-[0.875rem]'
                  : 'glass-btn-primary'
              }`}
            >
              {isLoading ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
};

const ExpenseForm = (props) => {
  if (!props.isOpen) return null;
  const formKey = `${props.initialData?.id || 'new'}-${props.categories?.length || 0}`;
  return <ExpenseFormBody key={formKey} {...props} />;
};

export default ExpenseForm;