import { useEffect, useState } from 'react';
import { SparklesIcon, BeakerIcon, AdjustmentsHorizontalIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import api from '../../api/client';
import { usePaymentModes } from '../../context/PaymentModesContext';
import { summarizeRuleCondition } from '../../utils/phase1';
import ConfirmDialog from '../Common/ConfirmDialog';
import { SkeletonBlock } from '../Common/Skeleton';

const EMPTY_FORM = {
  name: '',
  pattern: '',
  matchField: 'MERCHANT',
  matchType: 'CONTAINS',
  minAmount: '',
  maxAmount: '',
  priority: '100',
  categoryId: '',
  defaultPaymentChannel: '',
  entryType: '',
};

const MATCHED_BY_LABELS = Object.freeze({
  USER_RULE: 'User Rule',
  MERCHANT_DEFAULT: 'Learned Merchant Default',
  LEARNED_RULE: 'Learned Rule',
});

const CategorizationRulesPage = () => {
  const { paymentModes, getModeDisplay } = usePaymentModes();
  const [rules, setRules] = useState([]);
  const [categories, setCategories] = useState([]);
  const [merchants, setMerchants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [savingRule, setSavingRule] = useState(false);

  const [deleteTargetId, setDeleteTargetId] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [testInput, setTestInput] = useState({ merchant: '', note: '', amount: '' });
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);

  const [savingMerchantId, setSavingMerchantId] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [rulesRes, catRes, merchRes] = await Promise.all([
          api.get('/categorization-rules'),
          api.get('/categories'),
          api.get('/merchant-list'),
        ]);
        if (cancelled) return;
        setRules(rulesRes.data || []);
        setCategories(catRes.data || []);
        setMerchants(merchRes.data || []);
      } catch {
        if (!cancelled) toast.error('Failed to load categorization rules');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const resetForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
  };

  const handleEditRule = (rule) => {
    setEditingId(rule.id);
    setForm({
      name: rule.name || '',
      pattern: rule.pattern || '',
      matchField: rule.matchField || 'MERCHANT',
      matchType: rule.matchType || 'CONTAINS',
      minAmount: rule.minAmount !== null && rule.minAmount !== undefined ? String(rule.minAmount) : '',
      maxAmount: rule.maxAmount !== null && rule.maxAmount !== undefined ? String(rule.maxAmount) : '',
      priority: rule.priority !== null && rule.priority !== undefined ? String(rule.priority) : '100',
      categoryId: rule.categoryId || '',
      defaultPaymentChannel: rule.defaultPaymentChannel || '',
      entryType: rule.entryType || '',
    });
  };

  const handleSaveRule = async (e) => {
    e.preventDefault();
    if (!form.pattern.trim()) {
      toast.error('Pattern is required.');
      return;
    }
    if (!form.categoryId && !form.defaultPaymentChannel && !form.entryType) {
      toast.error('Choose at least a target category, payment mode, or entry type.');
      return;
    }

    const payload = {
      name: form.name.trim() || null,
      pattern: form.pattern.trim(),
      matchField: form.matchField,
      matchType: form.matchType,
      minAmount: form.minAmount === '' ? null : Number(form.minAmount),
      maxAmount: form.maxAmount === '' ? null : Number(form.maxAmount),
      priority: form.priority === '' ? 100 : Number(form.priority),
      categoryId: form.categoryId || null,
      defaultPaymentChannel: form.defaultPaymentChannel || null,
      entryType: form.entryType || null,
    };

    setSavingRule(true);
    try {
      if (editingId) {
        await api.put(`/categorization-rules/${editingId}`, payload);
        toast.success('Rule updated');
      } else {
        await api.post('/categorization-rules', payload);
        toast.success('Rule created');
      }
      resetForm();
      setRefreshKey((k) => k + 1);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save rule');
    } finally {
      setSavingRule(false);
    }
  };

  const handleToggleRule = async (ruleId) => {
    try {
      const res = await api.patch(`/categorization-rules/${ruleId}/toggle`);
      setRules((prev) => prev.map((r) => (r.id === ruleId ? res.data : r)));
    } catch {
      toast.error('Failed to toggle rule');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTargetId) return;
    setDeleting(true);
    try {
      await api.delete(`/categorization-rules/${deleteTargetId}`);
      toast.success('Rule deleted');
      if (editingId === deleteTargetId) resetForm();
      setDeleteTargetId(null);
      setRefreshKey((k) => k + 1);
    } catch {
      toast.error('Failed to delete rule');
    } finally {
      setDeleting(false);
    }
  };

  const handleRunTest = async (e) => {
    e.preventDefault();
    if (!testInput.merchant.trim() && !testInput.note.trim()) {
      toast.error('Enter a merchant or note to test.');
      return;
    }
    setTesting(true);
    try {
      const res = await api.post('/categorization-rules/suggest', {
        merchant: testInput.merchant.trim() || undefined,
        note: testInput.note.trim() || undefined,
        amount: testInput.amount !== '' ? Number(testInput.amount) : undefined,
      });
      setTestResult(res.data);
    } catch {
      toast.error('Failed to evaluate test input');
    } finally {
      setTesting(false);
    }
  };

  const handleMerchantDefaultChange = async (merchant, patch) => {
    setSavingMerchantId(merchant.id);
    try {
      const res = await api.put(`/merchant-list/${merchant.id}`, patch);
      setMerchants((prev) => prev.map((m) => (m.id === merchant.id ? res.data : m)));
      toast.success(`Updated defaults for ${merchant.name}`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update merchant default');
    } finally {
      setSavingMerchantId(null);
    }
  };

  const inputClass = 'w-full px-3.5 py-2 text-sm glass-input';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title text-gray-800 dark:text-white glass:text-white glass-text-shadow">
          Auto-Categorization &amp; Rules
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mt-0.5">
          Explicit pattern rules and self-learned merchant defaults applied on manual entry and Gmail imports
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Section 1: Rule Builder Form */}
        <form onSubmit={handleSaveRule} className="lg:col-span-2 glass-surface p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="section-title text-gray-800 dark:text-white glass:text-white flex items-center gap-2">
              <AdjustmentsHorizontalIcon className="h-5 w-5 text-indigo-500 glass:text-sky-300" />
              <span>{editingId ? 'Edit Categorization Rule' : 'New Categorization Rule'}</span>
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-medium text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-white glass:text-glass-on-surface-variant"
              >
                Cancel edit
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 glass:text-glass-on-surface mb-1">
                Pattern <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                name="pattern"
                value={form.pattern}
                onChange={handleFormChange}
                placeholder="e.g., ZOMATO or swiggy|zomato"
                className={inputClass}
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 glass:text-glass-on-surface mb-1">
                Rule Name (optional)
              </label>
              <input
                type="text"
                name="name"
                value={form.name}
                onChange={handleFormChange}
                placeholder="e.g., Food delivery apps"
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 glass:text-glass-on-surface mb-1">
                Match Field
              </label>
              <select
                name="matchField"
                value={form.matchField}
                onChange={handleFormChange}
                className={inputClass}
              >
                <option value="MERCHANT">Merchant</option>
                <option value="NOTE">Note / Narration</option>
                <option value="ANY">Merchant or Note</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 glass:text-glass-on-surface mb-1">
                Match Type
              </label>
              <select
                name="matchType"
                value={form.matchType}
                onChange={handleFormChange}
                className={inputClass}
              >
                <option value="CONTAINS">Contains</option>
                <option value="EXACT">Exact</option>
                <option value="REGEX">Regex</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 glass:text-glass-on-surface mb-1">
                Target Category
              </label>
              <select
                name="categoryId"
                value={form.categoryId}
                onChange={handleFormChange}
                className={inputClass}
              >
                <option value="">— Keep existing / unset —</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.icon} {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 glass:text-glass-on-surface mb-1">
                Default Payment Mode
              </label>
              <select
                name="defaultPaymentChannel"
                value={form.defaultPaymentChannel}
                onChange={handleFormChange}
                className={inputClass}
              >
                <option value="">— No override —</option>
                {paymentModes.map((mode) => (
                  <option key={mode.code} value={mode.code}>
                    {mode.icon ? `${mode.icon} ` : ''}
                    {mode.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 glass:text-glass-on-surface mb-1">
                  Min ₹ (opt)
                </label>
                <input
                  type="number"
                  name="minAmount"
                  value={form.minAmount}
                  onChange={handleFormChange}
                  step="0.01"
                  min="0"
                  placeholder="0"
                  className={`${inputClass} tabular-nums`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 glass:text-glass-on-surface mb-1">
                  Max ₹ (opt)
                </label>
                <input
                  type="number"
                  name="maxAmount"
                  value={form.maxAmount}
                  onChange={handleFormChange}
                  step="0.01"
                  min="0"
                  placeholder="Any"
                  className={`${inputClass} tabular-nums`}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 glass:text-glass-on-surface mb-1">
                  Entry Type
                </label>
                <select
                  name="entryType"
                  value={form.entryType}
                  onChange={handleFormChange}
                  className={inputClass}
                >
                  <option value="">Auto</option>
                  <option value="EXPENSE">Expense</option>
                  <option value="SAVINGS">Savings</option>
                  <option value="TRANSFER">Transfer</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 glass:text-glass-on-surface mb-1">
                  Priority (1 = top)
                </label>
                <input
                  type="number"
                  name="priority"
                  value={form.priority}
                  onChange={handleFormChange}
                  min="1"
                  max="10000"
                  className={`${inputClass} tabular-nums`}
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2 text-sm glass-btn-ghost"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={savingRule}
              className="px-5 py-2 text-sm font-semibold glass-btn-primary disabled:opacity-50"
            >
              {savingRule ? 'Saving...' : editingId ? 'Update Rule' : 'Save Rule'}
            </button>
          </div>
        </form>

        {/* Section 2: Live Categorization Tester */}
        <div className="glass-surface p-5 space-y-4">
          <h2 className="section-title text-gray-800 dark:text-white glass:text-white flex items-center gap-2">
            <BeakerIcon className="h-5 w-5 text-emerald-500 glass:text-emerald-300" />
            <span>Live Rule Tester</span>
          </h2>
          <form onSubmit={handleRunTest} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 glass:text-glass-on-surface mb-1">
                Merchant
              </label>
              <input
                type="text"
                value={testInput.merchant}
                onChange={(e) => setTestInput((p) => ({ ...p, merchant: e.target.value }))}
                placeholder="e.g., UPI_ZOMATO"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 glass:text-glass-on-surface mb-1">
                Note
              </label>
              <input
                type="text"
                value={testInput.note}
                onChange={(e) => setTestInput((p) => ({ ...p, note: e.target.value }))}
                placeholder="e.g., Dinner order"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 glass:text-glass-on-surface mb-1">
                Amount (₹)
              </label>
              <input
                type="number"
                value={testInput.amount}
                onChange={(e) => setTestInput((p) => ({ ...p, amount: e.target.value }))}
                step="0.01"
                min="0"
                placeholder="450"
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <button
              type="submit"
              disabled={testing}
              className="w-full py-2 text-sm font-semibold glass-btn-primary disabled:opacity-50"
            >
              {testing ? 'Testing...' : 'Test Match'}
            </button>
          </form>

          {testResult && (
            <div className="glass-subcard p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-gray-700 dark:text-gray-200 glass:text-white">
                  Result
                </span>
                <span
                  className={`px-2 py-0.5 text-[10px] font-semibold rounded-full ${
                    testResult.matched
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200 glass:bg-emerald-400/20 glass:text-emerald-200'
                      : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300 glass:bg-white/10 glass:text-glass-on-surface-variant'
                  }`}
                >
                  {testResult.matched
                    ? MATCHED_BY_LABELS[testResult.matchedBy] || testResult.matchedBy
                    : 'No Match'}
                </span>
              </div>
              {testResult.matched && (
                <div className="space-y-1 text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant">
                  {testResult.resolvedMerchant && (
                    <p>
                      Merchant:{' '}
                      <strong className="text-gray-900 dark:text-white glass:text-white">
                        {testResult.resolvedMerchant}
                      </strong>
                    </p>
                  )}
                  {testResult.category && (
                    <p>
                      Category:{' '}
                      <strong className="text-gray-900 dark:text-white glass:text-white">
                        {testResult.category.icon} {testResult.category.name}
                      </strong>
                    </p>
                  )}
                  {testResult.paymentChannel && (
                    <p>
                      Mode:{' '}
                      <strong className="text-gray-900 dark:text-white glass:text-white">
                        {getModeDisplay(testResult.paymentChannel).label}
                      </strong>
                    </p>
                  )}
                  {testResult.entryType && (
                    <p>
                      Entry type:{' '}
                      <strong className="text-gray-900 dark:text-white glass:text-white">
                        {testResult.entryType}
                      </strong>
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Section 3: Saved Rules List */}
      <div className="glass-surface p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="section-title text-gray-800 dark:text-white glass:text-white">
            Saved Rules ({rules.length})
          </h2>
          <span className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
            Evaluated in ascending priority order before learned merchant defaults
          </span>
        </div>

        {loading ? (
          <div className="space-y-2.5 py-2" role="status" aria-label="Loading rules">
            <SkeletonBlock className="h-14 w-full" />
            <SkeletonBlock className="h-14 w-full" />
            <SkeletonBlock className="h-14 w-full" />
          </div>
        ) : rules.length === 0 ? (
          <p className="text-sm text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant py-6 text-center">
            No rules yet. Create a rule above or categorize transactions to teach merchant defaults automatically.
          </p>
        ) : (
          <div className="space-y-2.5">
            {rules.map((rule) => (
              <div
                key={rule.id}
                className={`glass-subcard p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                  rule.isActive ? '' : 'opacity-60'
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 text-xs font-medium rounded-md bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200 glass:bg-white/10 glass:text-white tabular-nums">
                      P{rule.priority}
                    </span>
                    <span className="font-semibold text-sm text-slate-900 dark:text-white glass:text-white">
                      {rule.name || rule.pattern}
                    </span>
                    {rule.category && (
                      <span className="px-2 py-0.5 text-xs font-medium rounded-md bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-200 glass:bg-sky-400/15 glass:text-sky-200">
                        {rule.category.icon} {rule.category.name}
                      </span>
                    )}
                    {rule.defaultPaymentChannel && (
                      <span className="px-2 py-0.5 text-xs font-medium rounded-md bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200 glass:bg-white/10 glass:text-slate-200">
                        {getModeDisplay(rule.defaultPaymentChannel).label}
                      </span>
                    )}
                    {rule.entryType && (
                      <span className="px-2 py-0.5 text-xs font-medium rounded-md bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-200 glass:bg-emerald-400/15 glass:text-emerald-200">
                        {rule.entryType}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant tabular-nums">
                    {summarizeRuleCondition(rule)} · {rule.matchCount || 0} hit
                    {rule.matchCount === 1 ? '' : 's'}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleRule(rule.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors ${
                      rule.isActive
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-700/50 glass:bg-emerald-400/15 glass:text-emerald-200 glass:border-emerald-300/30'
                        : 'bg-gray-100 text-gray-600 border-gray-200 dark:bg-gray-700 dark:text-gray-300 dark:border-gray-600 glass:bg-white/10 glass:text-glass-on-surface-variant glass:border-white/20'
                    }`}
                  >
                    {rule.isActive ? 'Active' : 'Paused'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleEditRule(rule)}
                    className="px-2.5 py-1 text-xs font-medium glass-btn-ghost"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTargetId(rule.id)}
                    className="px-2.5 py-1 text-xs font-medium rounded-lg text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-900/20 glass:text-rose-300 glass:hover:bg-rose-500/20"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Section 4: Learned Merchant Defaults */}
      <div className="glass-surface p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="section-title text-slate-900 dark:text-white glass:text-white flex items-center gap-2">
            <SparklesIcon className="h-5 w-5 text-teal-600 dark:text-sky-400 glass:text-sky-300" />
            <span>Learned Merchant Defaults ({merchants.length})</span>
          </h2>
          <span className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
            Auto-updated whenever you correct an expense or pending import
          </span>
        </div>

        {merchants.length === 0 ? (
          <p className="text-sm text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant py-4 text-center">
            No managed merchants yet.
          </p>
        ) : (
          <div className="space-y-2.5">
            {merchants.map((merchant) => (
              <div
                key={merchant.id}
                className="glass-subcard p-3.5 grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
              >
                <div className="md:col-span-5 min-w-0">
                  <p className="font-semibold text-sm text-gray-900 dark:text-white glass:text-white truncate">
                    {merchant.name}
                  </p>
                  {Array.isArray(merchant.aliases) && merchant.aliases.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {merchant.aliases.map((alias) => (
                        <span
                          key={alias}
                          className="px-1.5 py-0.5 text-[10px] rounded bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300 glass:bg-white/10 glass:text-glass-on-surface-variant"
                        >
                          {alias}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="md:col-span-4">
                  <select
                    aria-label={`Default category for ${merchant.name}`}
                    disabled={savingMerchantId === merchant.id}
                    value={merchant.defaultCategoryId || ''}
                    onChange={(e) =>
                      handleMerchantDefaultChange(merchant, {
                        defaultCategoryId: e.target.value || null,
                      })
                    }
                    className={inputClass}
                  >
                    <option value="">No default category</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.icon} {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-3">
                  <select
                    aria-label={`Default payment mode for ${merchant.name}`}
                    disabled={savingMerchantId === merchant.id}
                    value={merchant.defaultPaymentChannel || ''}
                    onChange={(e) =>
                      handleMerchantDefaultChange(merchant, {
                        defaultPaymentChannel: e.target.value || null,
                      })
                    }
                    className={inputClass}
                  >
                    <option value="">No default mode</option>
                    {paymentModes.map((mode) => (
                      <option key={mode.code} value={mode.code}>
                        {mode.icon ? `${mode.icon} ` : ''}
                        {mode.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        isOpen={Boolean(deleteTargetId)}
        title="Delete categorization rule?"
        message="Past expenses keep their assigned categories; future imports will no longer match this rule."
        confirmLabel="Delete Rule"
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeleteTargetId(null)}
      />
    </div>
  );
};

export default CategorizationRulesPage;
