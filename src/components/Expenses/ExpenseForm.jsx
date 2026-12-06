import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import api from '../../api/client';
import toast from 'react-hot-toast';
import { usePaymentModes } from '../../context/PaymentModesContext';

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
  };
};

const ExpenseFormBody = ({ onClose, onSubmit, initialData, categories, accounts = [], isLoading }) => {
  const { paymentModes, getModeDisplay } = usePaymentModes();
  const [formData, setFormData] = useState(() => buildInitialFormData(initialData, categories));

  // ⭐ Managed merchant list
  const [managedMerchants, setManagedMerchants] = useState([]);
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [newMerchantName, setNewMerchantName] = useState('');

  const selectedCategory = categories.find((c) => c.id === formData.categoryId);

  // Load managed merchants when form opens
  useEffect(() => {
    let cancelled = false;
    api.get('/merchant-list')
      .then((res) => {
        if (!cancelled) setManagedMerchants(res.data || []);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleCategoryChange = (e) => {
    const newCategoryId = e.target.value;
    const cat = categories.find((c) => c.id === newCategoryId);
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
    onSubmit({ ...formData, merchant: finalMerchant, amount: parseFloat(formData.amount) });
  };

  const isSavings = formData.type === 'SAVINGS';
  const categoryType = selectedCategory?.type || 'EXPENSE';
  const typeOverridden = categoryType !== formData.type;

  // Is current merchant not in the managed list?
  const merchantNotInList =
    formData.merchant && !managedMerchants.some((m) => m.name === formData.merchant);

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
                  className="w-full px-4 py-2 glass-input"
                >
                  <option value="">— No merchant —</option>
                  {managedMerchants.filter((m) => m.isActive).map((m) => (
                    <option key={m.id} value={m.name}>{m.name}</option>
                  ))}
                  {/* Show legacy merchant not in list yet */}
                  {merchantNotInList && (
                    <option value={formData.merchant}>{formData.merchant} (not in list)</option>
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

            {managedMerchants.length > 0 && !isAddingNew && (
              <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mt-1">
                {managedMerchants.filter((m) => m.isActive).length} saved merchant{managedMerchants.length === 1 ? '' : 's'} ·{' '}
                <Link
                  to="/merchants"
                  onClick={onClose}
                  className="text-blue-600 dark:text-blue-400 glass:text-glass-secondary hover:underline"
                >
                  Manage
                </Link>
              </p>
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