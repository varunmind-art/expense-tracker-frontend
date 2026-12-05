import { useCallback, useEffect, useState } from 'react';
import api from '../../api/client';
import toast from 'react-hot-toast';
import { formatIndianCurrency } from '../../utils/helpers';

/**
 * Payment accounts: tracked spending per funding account, and for a credit card
 * the statement position and bill payments.
 *
 * Everything calculated here is *tracked* spending from this app. It is never a
 * bank-confirmed balance, and bill payments are settlements — not expenses.
 */
const Accounts = () => {
  const [accounts, setAccounts] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [newAccount, setNewAccount] = useState({ name: '', type: 'CREDIT_CARD', institution: '', last4: '' });
  const [statement, setStatement] = useState({ periodStart: '', periodEnd: '', statementDate: '', dueDate: '', amount: '' });
  const [payment, setPayment] = useState({ fromAccountId: '', amount: '', date: new Date().toISOString().split('T')[0] });

  const loadAccounts = useCallback(async () => {
    try {
      const res = await api.get('/accounts');
      const list = res.data || [];
      setAccounts(list);
      setSelectedId((prev) => prev || (list.length ? list[0].id : ''));
    } catch {
      toast.error('Failed to load accounts');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadOverview = useCallback(async (id) => {
    if (!id) return;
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
      await api.post('/accounts', {
        name: newAccount.name.trim(),
        type: newAccount.type,
        institution: newAccount.institution.trim() || undefined,
        // Last four digits are entered by the user; never invented.
        last4: newAccount.last4.trim() || undefined,
        currency: 'INR',
      });
      toast.success('Account added');
      setNewAccount({ name: '', type: 'CREDIT_CARD', institution: '', last4: '' });
      await loadAccounts();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Could not add the account');
    } finally {
      setBusy(false);
    }
  };

  const addStatement = async (event) => {
    event.preventDefault();
    if (!overview) return;
    setBusy(true);
    try {
      await api.post('/card-statements', { accountId: overview.account.id, ...statement });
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
    if (!overview) return;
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

  if (loading) return <div className="text-center py-10">Loading...</div>;

  const isCard = overview?.type === 'CREDIT_CARD';
  const inputClass = 'w-full px-3 py-2 border rounded-lg dark:bg-gray-700 dark:border-gray-600 dark:text-white';

  return (
    <div>
      <h1 className="text-3xl font-bold text-gray-800 dark:text-white mb-1">Payment Accounts</h1>
      <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
        Spending tracked by funding account. These are figures recorded in this app — not bank balances.
      </p>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4">
          <h2 className="font-semibold text-gray-800 dark:text-white mb-3">Accounts</h2>
          {accounts.length === 0 && (
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-3">No accounts yet. Add your card and bank account below.</p>
          )}
          <ul className="space-y-2 mb-4">
            {accounts.map((account) => (
              <li key={account.id}>
                <button
                  onClick={() => setSelectedId(account.id)}
                  className={`w-full text-left px-3 py-2 rounded-lg border text-sm ${
                    selectedId === account.id
                      ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/30 dark:border-blue-400'
                      : 'border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700'
                  }`}
                >
                  <span className="font-medium text-gray-800 dark:text-white">{account.name}</span>
                  <span className="block text-xs text-gray-500 dark:text-gray-400">
                    {account.type === 'CREDIT_CARD' ? 'Credit card' : 'Bank account'}
                    {account.institution ? ` · ${account.institution}` : ''}
                    {account.last4 ? ` · ••${account.last4}` : ''}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <h3 className="font-semibold text-gray-800 dark:text-white mb-2 text-sm">Add an account</h3>
          <form onSubmit={createAccount} className="space-y-2">
            <input className={inputClass} placeholder="Name" value={newAccount.name}
              onChange={(e) => setNewAccount({ ...newAccount, name: e.target.value })} required />
            <select className={inputClass} value={newAccount.type}
              onChange={(e) => setNewAccount({ ...newAccount, type: e.target.value })}>
              <option value="CREDIT_CARD">Credit card</option>
              <option value="BANK">Bank account</option>
            </select>
            <input className={inputClass} placeholder="Institution (e.g. YES BANK)" value={newAccount.institution}
              onChange={(e) => setNewAccount({ ...newAccount, institution: e.target.value })} />
            <input className={inputClass} placeholder="Last 4 digits (optional)" maxLength={4} value={newAccount.last4}
              onChange={(e) => setNewAccount({ ...newAccount, last4: e.target.value })} />
            <button type="submit" disabled={busy}
              className="w-full px-3 py-2 bg-blue-600 text-white rounded-lg disabled:opacity-50">
              Add account
            </button>
          </form>
        </div>

        <div className="lg:col-span-2 space-y-6">
          {!overview ? (
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6 text-gray-500">Select an account.</div>
          ) : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4">
                  <p className="text-xs text-gray-500 dark:text-gray-400">Tracked spending</p>
                  <p className="text-xl font-bold text-gray-800 dark:text-white">{formatIndianCurrency(overview.trackedSpending)}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">{overview.expenseCount} transactions</p>
                </div>
                {isCard && (
                  <>
                    <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4">
                      <p className="text-xs text-gray-500 dark:text-gray-400">Current cycle</p>
                      <p className="text-xl font-bold text-gray-800 dark:text-white">{formatIndianCurrency(overview.currentCycle.amount)}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">since {new Date(overview.currentCycle.start).toLocaleDateString()}</p>
                    </div>
                    <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4">
                      <p className="text-xs text-gray-500 dark:text-gray-400">Previous cycle</p>
                      <p className="text-xl font-bold text-gray-800 dark:text-white">{formatIndianCurrency(overview.previousCycle.amount)}</p>
                    </div>
                    <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4">
                      <p className="text-xs text-gray-500 dark:text-gray-400">Statement remaining</p>
                      <p className="text-xl font-bold text-gray-800 dark:text-white">
                        {overview.statement ? formatIndianCurrency(overview.statement.remaining) : 'No statement'}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {overview.statement ? `due ${new Date(overview.statement.dueDate).toLocaleDateString()}` : 'nothing official recorded'}
                      </p>
                    </div>
                  </>
                )}
              </div>

              {isCard && (
                <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4">
                  <h3 className="font-semibold text-gray-800 dark:text-white mb-2">Card statement</h3>
                  {overview.statement ? (
                    <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                      <div><dt className="text-xs text-gray-500">Amount</dt><dd className="font-medium">{formatIndianCurrency(overview.statement.amount)}</dd></div>
                      <div><dt className="text-xs text-gray-500">Paid</dt><dd className="font-medium">{formatIndianCurrency(overview.statement.paid)}</dd></div>
                      <div><dt className="text-xs text-gray-500">Remaining</dt><dd className="font-medium">{formatIndianCurrency(overview.statement.remaining)}</dd></div>
                      <div><dt className="text-xs text-gray-500">Due</dt><dd className="font-medium">{new Date(overview.statement.dueDate).toLocaleDateString()}</dd></div>
                    </dl>
                  ) : (
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      No official statement recorded. Billed {formatIndianCurrency(overview.billed)} · unbilled{' '}
                      {formatIndianCurrency(overview.unbilled)} — tracked card spending, not a bank-confirmed amount due.
                    </p>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                    <form onSubmit={addStatement} className="space-y-2">
                      <p className="text-xs font-semibold text-gray-600 dark:text-gray-300">Record a statement</p>
                      <input type="date" className={inputClass} value={statement.periodStart}
                        onChange={(e) => setStatement({ ...statement, periodStart: e.target.value })} required />
                      <input type="date" className={inputClass} value={statement.periodEnd}
                        onChange={(e) => setStatement({ ...statement, periodEnd: e.target.value })} required />
                      <input type="date" className={inputClass} value={statement.statementDate}
                        onChange={(e) => setStatement({ ...statement, statementDate: e.target.value })} required />
                      <input type="date" className={inputClass} value={statement.dueDate}
                        onChange={(e) => setStatement({ ...statement, dueDate: e.target.value })} required />
                      <input className={inputClass} placeholder="Statement amount" value={statement.amount}
                        onChange={(e) => setStatement({ ...statement, amount: e.target.value })} required />
                      <button type="submit" disabled={busy} className="w-full px-3 py-2 border rounded-lg disabled:opacity-50">
                        Save statement
                      </button>
                    </form>

                    <form onSubmit={addPayment} className="space-y-2">
                      <p className="text-xs font-semibold text-gray-600 dark:text-gray-300">Record a bill payment</p>
                      <select className={inputClass} value={payment.fromAccountId}
                        onChange={(e) => setPayment({ ...payment, fromAccountId: e.target.value })}>
                        <option value="">From (bank account)</option>
                        {accounts.filter((a) => a.id !== overview.account.id).map((a) => (
                          <option key={a.id} value={a.id}>{a.name}</option>
                        ))}
                      </select>
                      <input type="date" className={inputClass} value={payment.date}
                        onChange={(e) => setPayment({ ...payment, date: e.target.value })} />
                      <input className={inputClass} placeholder="Amount paid" value={payment.amount}
                        onChange={(e) => setPayment({ ...payment, amount: e.target.value })} required />
                      <button type="submit" disabled={busy} className="w-full px-3 py-2 bg-green-600 text-white rounded-lg disabled:opacity-50">
                        Record payment (not an expense)
                      </button>
                    </form>
                  </div>

                  {overview.cardPayments.length > 0 && (
                    <div className="mt-4">
                      <p className="text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">Payments recorded</p>
                      <ul className="text-sm divide-y divide-gray-100 dark:divide-gray-700">
                        {overview.cardPayments.map((p) => (
                          <li key={p.id} className="py-1 flex justify-between">
                            <span>{new Date(p.date).toLocaleDateString()}</span>
                            <span className="font-medium">{formatIndianCurrency(p.amount)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4">
                <h3 className="font-semibold text-gray-800 dark:text-white mb-2">Tracked spending by category</h3>
                {overview.byCategory.length === 0 ? (
                  <p className="text-sm text-gray-500 dark:text-gray-400">Nothing recorded for this account yet.</p>
                ) : (
                  <ul className="text-sm divide-y divide-gray-100 dark:divide-gray-700">
                    {overview.byCategory.map((row) => (
                      <li key={row.categoryId} className="py-1 flex justify-between">
                        <span>{row.name}</span>
                        <span className="font-medium">{formatIndianCurrency(row.amount)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="bg-white dark:bg-gray-800 rounded-lg shadow overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-gray-50 dark:bg-gray-700">
                      <tr>
                        <th className="px-4 py-2 text-left text-sm">Date</th>
                        <th className="px-4 py-2 text-left text-sm">Merchant</th>
                        <th className="px-4 py-2 text-left text-sm">Category</th>
                        <th className="px-4 py-2 text-right text-sm">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                      {overview.transactions.map((t) => (
                        <tr key={t.id}>
                          <td className="px-4 py-2 text-sm">{new Date(t.date).toLocaleDateString()}</td>
                          <td className="px-4 py-2 text-sm">{t.merchant || '—'}</td>
                          <td className="px-4 py-2 text-sm">{t.category || '—'}</td>
                          <td className="px-4 py-2 text-sm text-right font-medium">{formatIndianCurrency(t.amount)}</td>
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
    </div>
  );
};

export default Accounts;
