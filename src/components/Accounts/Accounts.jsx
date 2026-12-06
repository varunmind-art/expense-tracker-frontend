import { useCallback, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react';
import api from '../../api/client';
import toast from 'react-hot-toast';
import { formatIndianCurrency } from '../../utils/helpers';
import { runViewTransition } from '../../utils/viewTransitions';
import ConfirmDialog from '../Common/ConfirmDialog';
import PaymentModesManager from './PaymentModesManager';

/**
 * Payment accounts: tracked spending per funding account, and for a credit card
 * the statement position and bill payments.
 *
 * Everything calculated here is *tracked* spending from this app. It is never a
 * bank-confirmed balance, and bill payments are settlements — not expenses.
 */
const Accounts = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') === 'modes' ? 'modes' : 'accounts';
  const [accounts, setAccounts] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [newAccount, setNewAccount] = useState({ name: '', type: 'CREDIT_CARD', institution: '', last4: '' });
  const [statement, setStatement] = useState({ periodStart: '', periodEnd: '', statementDate: '', dueDate: '', amount: '' });
  const [payment, setPayment] = useState({ fromAccountId: '', amount: '', date: new Date().toISOString().split('T')[0] });

  // Edit account modal
  const [editingAccount, setEditingAccount] = useState(null);
  const [editAccountForm, setEditAccountForm] = useState({ name: '', type: 'CREDIT_CARD', institution: '', last4: '' });

  // Generic confirm dialog state for deleting account / statement / payment
  const [confirmState, setConfirmState] = useState(null);

  const loadAccounts = useCallback(async () => {
    try {
      const res = await api.get('/accounts');
      const list = res.data || [];
      setAccounts(list);
      setSelectedId((prev) => {
        if (prev && list.some((a) => a.id === prev)) return prev;
        return list.length ? list[0].id : '';
      });
    } catch {
      toast.error('Failed to load accounts');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadOverview = useCallback(async (id) => {
    if (!id) {
      setOverview(null);
      return;
    }
    try {
      const res = await api.get(`/accounts/${id}/overview`);
      setOverview(res.data);
    } catch {
      toast.error('Failed to load the account overview');
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await api.get('/accounts');
        if (cancelled) return;
        const list = res.data || [];
        setAccounts(list);
        setSelectedId((prev) => prev || (list.length ? list[0].id : ''));
      } catch {
        if (!cancelled) toast.error('Failed to load accounts');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await api.get(`/accounts/${selectedId}/overview`);
        if (!cancelled) setOverview(res.data);
      } catch {
        if (!cancelled) toast.error('Failed to load the account overview');
      }
    })();
    return () => { cancelled = true; };
  }, [selectedId]);

  const createAccount = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      const res = await api.post('/accounts', {
        name: newAccount.name.trim(),
        type: newAccount.type,
        institution: newAccount.institution.trim() || undefined,
        last4: newAccount.last4.trim() || undefined,
        currency: 'INR',
      });
      toast.success('Account added');
      setNewAccount({ name: '', type: 'CREDIT_CARD', institution: '', last4: '' });
      await loadAccounts();
      if (res.data?.id) setSelectedId(res.data.id);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Could not add the account');
    } finally {
      setBusy(false);
    }
  };

  const openEditAccount = (account) => {
    setEditingAccount(account);
    setEditAccountForm({
      name: account.name || '',
      type: account.type || 'CREDIT_CARD',
      institution: account.institution || '',
      last4: account.last4 || '',
    });
  };

  const saveEditAccount = async (event) => {
    event.preventDefault();
    if (!editingAccount) return;
    setBusy(true);
    try {
      await api.put(`/accounts/${editingAccount.id}`, {
        name: editAccountForm.name.trim(),
        type: editAccountForm.type,
        institution: editAccountForm.institution.trim() || null,
        last4: editAccountForm.last4.trim() || null,
      });
      toast.success('Account updated');
      setEditingAccount(null);
      await loadAccounts();
      if (selectedId === editingAccount.id) {
        await loadOverview(selectedId);
      }
    } catch (error) {
      toast.error(error.response?.data?.error || 'Could not update the account');
    } finally {
      setBusy(false);
    }
  };

  const addStatement = async (event) => {
    event.preventDefault();
    if (!overview?.account) return;
    setBusy(true);
    try {
      await api.post('/card-statements', {
        accountId: overview.account.id,
        ...statement,
      });
      toast.success('Statement recorded');
      setStatement({ periodStart: '', periodEnd: '', statementDate: '', dueDate: '', amount: '' });
      await loadOverview(selectedId);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Could not record the statement');
    } finally {
      setBusy(false);
    }
  };

  const addPayment = async (event) => {
    event.preventDefault();
    if (!overview?.account) return;
    setBusy(true);
    try {
      await api.post('/account-transfers', {
        fromAccountId: payment.fromAccountId || accounts.find((a) => a.type === 'BANK')?.id,
        toAccountId: overview.account.id,
        date: payment.date,
        amount: payment.amount,
        statementId: overview.statement?.id || undefined,
        reference: `ui-${Date.now()}`,
      });
      toast.success('Payment recorded — it is not counted as spending');
      setPayment({ fromAccountId: '', amount: '', date: new Date().toISOString().split('T')[0] });
      await loadOverview(selectedId);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Could not record the payment');
    } finally {
      setBusy(false);
    }
  };

  const runConfirmedDelete = async () => {
    if (!confirmState) return;
    setBusy(true);
    try {
      if (confirmState.kind === 'account') {
        await api.delete(`/accounts/${confirmState.id}`);
        toast.success('Account deleted');
        if (selectedId === confirmState.id) setOverview(null);
        await loadAccounts();
      } else if (confirmState.kind === 'statement') {
        await api.delete(`/card-statements/${confirmState.id}`);
        toast.success('Statement deleted');
        await loadOverview(selectedId);
      } else if (confirmState.kind === 'transfer') {
        await api.delete(`/account-transfers/${confirmState.id}`);
        toast.success('Payment record deleted');
        await loadOverview(selectedId);
      }
      setConfirmState(null);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Delete failed');
    } finally {
      setBusy(false);
    }
  };

  const switchTab = (tab) => {
    if (tab === activeTab) return;
    runViewTransition(() => {
      flushSync(() => {
        if (tab === 'modes') {
          setSearchParams({ tab: 'modes' }, { replace: true });
        } else {
          setSearchParams({}, { replace: true });
        }
      });
    });
  };

  const isCard = overview?.type === 'CREDIT_CARD';
  const inputClass = 'w-full px-3 py-2 text-sm glass-input';
  const labelClass = 'block text-xs text-gray-600 dark:text-gray-400 glass:text-glass-on-surface-variant mb-1';

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="page-title text-gray-800 dark:text-white glass:text-white glass-text-shadow mb-1">
            Payment Accounts & Modes
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
            {activeTab === 'modes'
              ? 'Add, rename, restyle, or remove the payment modes available across your expenses and analytics.'
              : 'Spending tracked by funding account. These are figures recorded in this app — not bank balances.'}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Accounts and payment modes"
          className="inline-flex rounded-lg border dark:border-gray-700 glass:border-white/20 glass:bg-white/5 glass:rounded-xl overflow-hidden shrink-0"
        >
          {[
            ['accounts', 'Funding accounts'],
            ['modes', 'Payment modes'],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={activeTab === key}
              onClick={() => switchTab(key)}
              className={`px-4 py-2 text-sm font-medium transition-colors ${
                activeTab === key
                  ? 'bg-blue-600 text-white glass:bg-white glass:text-[#2f3131]'
                  : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 glass:bg-transparent glass:text-white/80 glass:hover:bg-white/10 glass:hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {activeTab === 'modes' ? (
        <PaymentModesManager />
      ) : loading ? (
        <div className="text-center py-10 text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant">
          Loading...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="glass-surface p-4 glass:p-5">
          <h2 className="font-semibold text-gray-800 dark:text-white glass:text-white mb-3">Accounts</h2>
          {accounts.length === 0 && (
            <p className="text-sm text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mb-3">
              No accounts yet. Add your card and bank account below.
            </p>
          )}
          <ul className="space-y-2 mb-4">
            {accounts.map((account) => (
              <li key={account.id}>
                <div
                  className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg glass:rounded-xl border text-sm transition ${
                    selectedId === account.id
                      ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/30 dark:border-blue-400 glass:bg-white/15 glass:border-white/30'
                      : 'border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 glass:border-white/10 glass:bg-white/5 glass:hover:bg-white/10'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedId(account.id)}
                    className="flex-1 text-left"
                  >
                    <span className="font-medium text-gray-800 dark:text-white glass:text-white">{account.name}</span>
                    <span className="block text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                      {account.type === 'CREDIT_CARD' ? 'Credit card' : 'Bank account'}
                      {account.institution ? ` · ${account.institution}` : ''}
                      {account.last4 ? ` · ••${account.last4}` : ''}
                    </span>
                  </button>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditAccount(account)}
                      className="text-xs text-blue-600 dark:text-blue-400 glass:text-glass-secondary hover:underline"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmState({
                          kind: 'account',
                          id: account.id,
                          title: `Delete "${account.name}"?`,
                          message:
                            'Existing expenses and incomes remain intact (their funding account will be cleared). Any statements and card transfers for this account will be deleted.',
                        })
                      }
                      className="text-xs text-red-600 dark:text-red-400 glass:text-glass-error hover:underline"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          <h3 className="font-semibold text-gray-800 dark:text-white glass:text-white mb-2 text-sm">Add an account</h3>
          <form onSubmit={createAccount} className="space-y-2">
            <input
              className={inputClass}
              placeholder="Name"
              value={newAccount.name}
              onChange={(e) => setNewAccount({ ...newAccount, name: e.target.value })}
              required
            />
            <select
              className={inputClass}
              value={newAccount.type}
              onChange={(e) => setNewAccount({ ...newAccount, type: e.target.value })}
            >
              <option value="CREDIT_CARD">Credit card</option>
              <option value="BANK">Bank account</option>
            </select>
            <input
              className={inputClass}
              placeholder="Institution (e.g. YES BANK)"
              value={newAccount.institution}
              onChange={(e) => setNewAccount({ ...newAccount, institution: e.target.value })}
            />
            <input
              className={inputClass}
              placeholder="Last 4 digits (optional)"
              maxLength={4}
              value={newAccount.last4}
              onChange={(e) => setNewAccount({ ...newAccount, last4: e.target.value })}
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full px-3 py-2 text-sm glass-btn-primary disabled:opacity-50"
            >
              Add account
            </button>
          </form>
        </div>

        <div className="lg:col-span-2 space-y-6">
          {!overview ? (
            <div className="glass-surface p-6 text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
              Select an account.
            </div>
          ) : (
            <>
              <div className="snap-rail md:grid-cols-2 lg:grid-cols-4 md:gap-4">
                <div className="glass-surface p-4 glass:p-5">
                  <p className="text-xs text-gray-500 dark:text-gray-400 glass:font-medium glass:text-glass-on-surface-variant">
                    Tracked spending
                  </p>
                  <p className="text-xl font-bold text-gray-800 dark:text-white glass:text-white tabular-nums mt-0.5">
                    {formatIndianCurrency(overview.trackedSpending)}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                    {overview.expenseCount} transactions
                  </p>
                </div>
                {isCard && (
                  <>
                    <div className="glass-surface p-4 glass:p-5">
                      <p className="text-xs text-gray-500 dark:text-gray-400 glass:font-medium glass:text-glass-on-surface-variant">
                        Current cycle
                      </p>
                      <p className="text-xl font-bold text-gray-800 dark:text-white glass:text-white tabular-nums mt-0.5">
                        {formatIndianCurrency(overview.currentCycle.amount)}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                        since {new Date(overview.currentCycle.start).toLocaleDateString('en-IN')}
                      </p>
                    </div>
                    <div className="glass-surface p-4 glass:p-5">
                      <p className="text-xs text-gray-500 dark:text-gray-400 glass:font-medium glass:text-glass-on-surface-variant">
                        Previous cycle
                      </p>
                      <p className="text-xl font-bold text-gray-800 dark:text-white glass:text-white tabular-nums mt-0.5">
                        {formatIndianCurrency(overview.previousCycle.amount)}
                      </p>
                    </div>
                    <div className="glass-surface p-4 glass:p-5">
                      <p className="text-xs text-gray-500 dark:text-gray-400 glass:font-medium glass:text-glass-on-surface-variant">
                        Statement remaining
                      </p>
                      <p className="text-xl font-bold text-gray-800 dark:text-white glass:text-white tabular-nums mt-0.5">
                        {overview.statement ? formatIndianCurrency(overview.statement.remaining) : 'No statement'}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                        {overview.statement
                          ? `due ${new Date(overview.statement.dueDate).toLocaleDateString('en-IN')}`
                          : 'nothing official recorded'}
                      </p>
                    </div>
                  </>
                )}
              </div>

              {isCard && (
                <div className="glass-surface p-4 glass:p-5">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <h3 className="font-semibold text-gray-800 dark:text-white glass:text-white">Card statement</h3>
                    {overview.statement && (
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            kind: 'statement',
                            id: overview.statement.id,
                            title: 'Delete latest card statement?',
                            message: `Remove the ${formatIndianCurrency(overview.statement.amount)} statement? Linked bill payments will remain recorded.`,
                          })
                        }
                        className="text-xs text-red-600 dark:text-red-400 glass:text-glass-error hover:underline"
                      >
                        Delete statement
                      </button>
                    )}
                  </div>
                  {overview.statement ? (
                    <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                      <div className="glass-subcard p-2.5">
                        <dt className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">Amount</dt>
                        <dd className="font-medium text-gray-800 dark:text-white glass:text-white tabular-nums">
                          {formatIndianCurrency(overview.statement.amount)}
                        </dd>
                      </div>
                      <div className="glass-subcard p-2.5">
                        <dt className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">Paid</dt>
                        <dd className="font-medium text-gray-800 dark:text-white glass:text-emerald-300 tabular-nums">
                          {formatIndianCurrency(overview.statement.paid)}
                        </dd>
                      </div>
                      <div className="glass-subcard p-2.5">
                        <dt className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">Remaining</dt>
                        <dd className="font-medium text-gray-800 dark:text-white glass:text-white tabular-nums">
                          {formatIndianCurrency(overview.statement.remaining)}
                        </dd>
                      </div>
                      <div className="glass-subcard p-2.5">
                        <dt className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">Due</dt>
                        <dd className="font-medium text-gray-800 dark:text-white glass:text-white tabular-nums">
                          {new Date(overview.statement.dueDate).toLocaleDateString('en-IN')}
                        </dd>
                      </div>
                    </dl>
                  ) : (
                    <p className="text-sm text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                      No official statement recorded. Billed {formatIndianCurrency(overview.billed)} · unbilled{' '}
                      {formatIndianCurrency(overview.unbilled)} — tracked card spending, not a bank-confirmed amount due.
                    </p>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                    <form onSubmit={addStatement} className="space-y-2">
                      <p className="text-xs font-semibold text-gray-600 dark:text-gray-300 glass:text-white">Record a statement</p>
                      <div>
                        <label htmlFor="stmt-period-start" className={labelClass}>Billing period start</label>
                        <input
                          id="stmt-period-start"
                          type="date"
                          className={inputClass}
                          value={statement.periodStart}
                          onChange={(e) => setStatement({ ...statement, periodStart: e.target.value })}
                          required
                        />
                      </div>
                      <div>
                        <label htmlFor="stmt-period-end" className={labelClass}>Billing period end</label>
                        <input
                          id="stmt-period-end"
                          type="date"
                          className={inputClass}
                          value={statement.periodEnd}
                          onChange={(e) => setStatement({ ...statement, periodEnd: e.target.value })}
                          required
                        />
                      </div>
                      <div>
                        <label htmlFor="stmt-date" className={labelClass}>Statement date</label>
                        <input
                          id="stmt-date"
                          type="date"
                          className={inputClass}
                          value={statement.statementDate}
                          onChange={(e) => setStatement({ ...statement, statementDate: e.target.value })}
                          required
                        />
                      </div>
                      <div>
                        <label htmlFor="stmt-due-date" className={labelClass}>Payment due date</label>
                        <input
                          id="stmt-due-date"
                          type="date"
                          className={inputClass}
                          value={statement.dueDate}
                          onChange={(e) => setStatement({ ...statement, dueDate: e.target.value })}
                          required
                        />
                      </div>
                      <div>
                        <label htmlFor="stmt-amount" className={labelClass}>Statement amount (₹)</label>
                        <input
                          id="stmt-amount"
                          type="number"
                          step="0.01"
                          min="0"
                          className={inputClass}
                          placeholder="Statement amount"
                          value={statement.amount}
                          onChange={(e) => setStatement({ ...statement, amount: e.target.value })}
                          required
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={busy}
                        className="w-full px-3 py-2 text-sm font-medium glass-btn-ghost disabled:opacity-50"
                      >
                        Save statement
                      </button>
                    </form>

                    <form onSubmit={addPayment} className="space-y-2">
                      <p className="text-xs font-semibold text-gray-600 dark:text-gray-300 glass:text-white">Record a bill payment</p>
                      <div>
                        <label htmlFor="pay-from" className={labelClass}>From account</label>
                        <select
                          id="pay-from"
                          className={inputClass}
                          value={payment.fromAccountId}
                          onChange={(e) => setPayment({ ...payment, fromAccountId: e.target.value })}
                        >
                          <option value="">From (bank account)</option>
                          {accounts.filter((a) => a.id !== overview.account.id).map((a) => (
                            <option key={a.id} value={a.id}>{a.name}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="pay-date" className={labelClass}>Payment date</label>
                        <input
                          id="pay-date"
                          type="date"
                          className={inputClass}
                          value={payment.date}
                          onChange={(e) => setPayment({ ...payment, date: e.target.value })}
                        />
                      </div>
                      <div>
                        <label htmlFor="pay-amount" className={labelClass}>Amount paid (₹)</label>
                        <input
                          id="pay-amount"
                          type="number"
                          step="0.01"
                          min="0"
                          className={inputClass}
                          placeholder="Amount paid"
                          value={payment.amount}
                          onChange={(e) => setPayment({ ...payment, amount: e.target.value })}
                          required
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={busy}
                        className="w-full px-3 py-2 text-sm font-semibold bg-green-600 hover:bg-green-700 text-white rounded-lg transition glass:bg-emerald-400 glass:hover:bg-emerald-300 glass:text-[#06281c] glass:rounded-[0.875rem] disabled:opacity-50"
                      >
                        Record payment (not an expense)
                      </button>
                    </form>
                  </div>

                  {overview.cardPayments.length > 0 && (
                    <div className="mt-4">
                      <p className="text-xs font-semibold text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant mb-1">
                        Payments recorded
                      </p>
                      <ul className="text-sm divide-y divide-gray-100 dark:divide-gray-700 glass:divide-white/10">
                        {overview.cardPayments.map((p) => (
                          <li key={p.id} className="py-1.5 flex items-center justify-between gap-2">
                            <span className="text-gray-700 dark:text-gray-300 glass:text-glass-on-surface tabular-nums">
                              {new Date(p.date).toLocaleDateString('en-IN')}
                            </span>
                            <div className="flex items-center gap-3">
                              <span className="font-medium text-gray-800 dark:text-white glass:text-white tabular-nums">
                                {formatIndianCurrency(p.amount)}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmState({
                                    kind: 'transfer',
                                    id: p.id,
                                    title: 'Delete bill payment?',
                                    message: `Remove the ${formatIndianCurrency(p.amount)} bill payment recorded on ${new Date(p.date).toLocaleDateString('en-IN')}?`,
                                  })
                                }
                                className="text-xs text-red-600 dark:text-red-400 glass:text-glass-error hover:underline"
                              >
                                Delete
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              <div className="glass-surface p-4 glass:p-5">
                <h3 className="font-semibold text-gray-800 dark:text-white glass:text-white mb-2">
                  Tracked spending by category
                </h3>
                {overview.byCategory.length === 0 ? (
                  <p className="text-sm text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                    Nothing recorded for this account yet.
                  </p>
                ) : (
                  <ul className="text-sm divide-y divide-gray-100 dark:divide-gray-700 glass:divide-white/10">
                    {overview.byCategory.map((row) => (
                      <li key={row.categoryId} className="py-1.5 flex justify-between">
                        <span className="text-gray-700 dark:text-gray-300 glass:text-glass-on-surface">{row.name}</span>
                        <span className="font-medium text-gray-800 dark:text-white glass:text-white tabular-nums">
                          {formatIndianCurrency(row.amount)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="glass-surface-dense overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="glass-table-head">
                      <tr>
                        <th className="px-4 py-2.5 text-left text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">Date</th>
                        <th className="px-4 py-2.5 text-left text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">Merchant</th>
                        <th className="px-4 py-2.5 text-left text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">Category</th>
                        <th className="px-4 py-2.5 text-right text-sm font-semibold text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="glass-table-body">
                      {overview.transactions.map((t) => (
                        <tr key={t.id}>
                          <td className="px-4 py-2 text-sm text-gray-700 dark:text-gray-300 glass:text-glass-on-surface tabular-nums">
                            {new Date(t.date).toLocaleDateString('en-IN')}
                          </td>
                          <td className="px-4 py-2 text-sm text-gray-700 dark:text-gray-200 glass:text-glass-on-surface">{t.merchant || '—'}</td>
                          <td className="px-4 py-2 text-sm text-gray-700 dark:text-gray-300 glass:text-glass-on-surface-variant">{t.category || '—'}</td>
                          <td className="px-4 py-2 text-sm text-right font-medium text-gray-800 dark:text-white glass:text-white tabular-nums">
                            {formatIndianCurrency(t.amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
      )}

      {/* Edit Account Dialog */}
      <Dialog
        open={Boolean(editingAccount)}
        onClose={busy ? () => {} : () => setEditingAccount(null)}
        className="relative z-50"
      >
        <div className="fixed inset-0 glass-scrim fade-scrim" aria-hidden="true" />
        <div className="fixed inset-0 flex items-center justify-center p-4">
          <DialogPanel className="max-w-md w-full glass-surface-elevated spring-pop p-6">
            <DialogTitle className="text-xl font-bold text-gray-800 dark:text-white glass:text-white mb-4">
              Edit Account
            </DialogTitle>
            <form onSubmit={saveEditAccount} className="space-y-3">
              <div>
                <label htmlFor="edit-acc-name" className={labelClass}>Name</label>
                <input
                  id="edit-acc-name"
                  className={inputClass}
                  value={editAccountForm.name}
                  onChange={(e) => setEditAccountForm({ ...editAccountForm, name: e.target.value })}
                  required
                />
              </div>
              <div>
                <label htmlFor="edit-acc-type" className={labelClass}>Type</label>
                <select
                  id="edit-acc-type"
                  className={inputClass}
                  value={editAccountForm.type}
                  onChange={(e) => setEditAccountForm({ ...editAccountForm, type: e.target.value })}
                >
                  <option value="CREDIT_CARD">Credit card</option>
                  <option value="BANK">Bank account</option>
                </select>
              </div>
              <div>
                <label htmlFor="edit-acc-inst" className={labelClass}>Institution</label>
                <input
                  id="edit-acc-inst"
                  className={inputClass}
                  value={editAccountForm.institution}
                  onChange={(e) => setEditAccountForm({ ...editAccountForm, institution: e.target.value })}
                />
              </div>
              <div>
                <label htmlFor="edit-acc-last4" className={labelClass}>Last 4 digits</label>
                <input
                  id="edit-acc-last4"
                  className={inputClass}
                  maxLength={4}
                  value={editAccountForm.last4}
                  onChange={(e) => setEditAccountForm({ ...editAccountForm, last4: e.target.value })}
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setEditingAccount(null)}
                  className="px-4 py-2 glass-btn-ghost text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 glass-btn-primary text-sm disabled:opacity-50"
                >
                  {busy ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </DialogPanel>
        </div>
      </Dialog>

      <ConfirmDialog
        isOpen={Boolean(confirmState)}
        title={confirmState?.title}
        message={confirmState?.message}
        confirmLabel="Delete"
        busy={busy}
        onConfirm={runConfirmedDelete}
        onClose={() => setConfirmState(null)}
      />
    </div>
  );
};

export default Accounts;
