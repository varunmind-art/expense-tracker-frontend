import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowPathIcon,
  CheckCircleIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';
import api from '../../api/client';
import toast from 'react-hot-toast';
import { formatIndianCurrency } from '../../utils/helpers';
import { usePaymentModes } from '../../context/PaymentModesContext';
import ConfirmDialog from '../Common/ConfirmDialog';
import SplitButton from '../Common/SplitButton';
import SearchableCombobox from '../Common/SearchableCombobox';
import FilterChip from '../Common/FilterChip';
import { CardGridSkeleton } from '../Common/Skeleton';
import {
  getPendingSourceMeta,
  getPendingSourceCounts,
  inferPendingDefaults,
} from '../../utils/pendingSources';

const PendingList = () => {
  const { paymentModes } = usePaymentModes();
  const [pending, setPending] = useState([]);
  const [categories, setCategories] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [loans, setLoans] = useState([]);
  const [gmailConnected, setGmailConnected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [sourceFilter, setSourceFilter] = useState('ALL');
  const [editingId, setEditingId] = useState(null);
  const [editData, setEditData] = useState({});
  const [selectedTargets, setSelectedTargets] = useState({});
  const [selectedLoanIds, setSelectedLoanIds] = useState({});
  const [selectedCategoryIds, setSelectedCategoryIds] = useState({});
  const [selectedPaymentModes, setSelectedPaymentModes] = useState({});
  const [selectedAccountIds, setSelectedAccountIds] = useState({});
  const [bulkBusy, setBulkBusy] = useState(false);

  const [rejectTarget, setRejectTarget] = useState(null);
  const [confirmRejectAll, setConfirmRejectAll] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const [pendingRes, catRes, accRes, loansRes, gmailRes] = await Promise.all([
        api.get('/pending'),
        api.get('/categories'),
        api.get('/accounts').catch(() => ({ data: [] })),
        api.get('/loans?active=true').catch(() => ({ data: [] })),
        api.get('/auth/gmail/status').catch(() => ({ data: { connected: false } })),
      ]);
      const pendingItems = pendingRes.data || [];
      const accountItems = accRes.data || [];
      const loanItems = loansRes.data || [];
      const { modeMap, accountMap, targetMap, loanMap } = inferPendingDefaults(
        pendingItems,
        accountItems,
        loanItems
      );
      setPending(pendingItems);
      setCategories(catRes.data || []);
      setAccounts(accountItems);
      setLoans(loanItems);
      setGmailConnected(Boolean(gmailRes.data?.connected));
      setSelectedTargets(targetMap);
      setSelectedLoanIds(loanMap);
      setSelectedCategoryIds({});
      setSelectedPaymentModes(modeMap);
      setSelectedAccountIds(accountMap);
    } catch {
      toast.error('Failed to load pending imports');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [pendingRes, catRes, accRes, loansRes, gmailRes] = await Promise.all([
          api.get('/pending'),
          api.get('/categories'),
          api.get('/accounts').catch(() => ({ data: [] })),
          api.get('/loans?active=true').catch(() => ({ data: [] })),
          api.get('/auth/gmail/status').catch(() => ({ data: { connected: false } })),
        ]);
        if (!cancelled) {
          const pendingItems = pendingRes.data || [];
          const accountItems = accRes.data || [];
          const loanItems = loansRes.data || [];
          const { modeMap, accountMap, targetMap, loanMap } = inferPendingDefaults(
            pendingItems,
            accountItems,
            loanItems
          );
          setPending(pendingItems);
          setCategories(catRes.data || []);
          setAccounts(accountItems);
          setLoans(loanItems);
          setGmailConnected(Boolean(gmailRes.data?.connected));
          setSelectedTargets(targetMap);
          setSelectedLoanIds(loanMap);
          setSelectedCategoryIds({});
          setSelectedPaymentModes(modeMap);
          setSelectedAccountIds(accountMap);
        }
      } catch {
        if (!cancelled) toast.error('Failed to load pending imports');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const handleSyncInbox = async () => {
    setSyncing(true);
    try {
      const res = await api.post('/gmail/sync');
      toast.success(res.data?.message || 'Gmail inbox synced!');
      await fetchData();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to sync Gmail inbox.');
    } finally {
      setSyncing(false);
    }
  };

  const resolvedCategoryId = (item) => selectedCategoryIds[item.id] || item.categoryId || '';
  const resolvedTarget = (item) =>
    selectedTargets[item.id] || (item.emiSuggestion && loans.length > 0 ? 'LOAN' : 'EXPENSE');
  const resolvedLoanId = (item) =>
    selectedLoanIds[item.id] || item.emiSuggestion?.suggestedLoanId || loans[0]?.id || '';
  const isItemReady = (item) =>
    resolvedTarget(item) === 'LOAN'
      ? Boolean(resolvedLoanId(item))
      : Boolean(resolvedCategoryId(item));

  const handleConfirm = async (item) => {
    const target = resolvedTarget(item);
    if (target === 'LOAN') {
      const loanId = resolvedLoanId(item);
      if (!loanId) {
        toast.error('Please select a loan before confirming.');
        return;
      }
      try {
        await api.post(`/pending/${item.id}/confirm`, {
          target: 'LOAN',
          loanId,
          scheduleId: item.emiSuggestion?.suggestedScheduleId || undefined,
        });
        toast.success('Loan payment recorded!');
        await fetchData();
      } catch (error) {
        toast.error(error.response?.data?.error || 'Loan confirmation failed');
      }
      return;
    }

    const finalCategoryId = resolvedCategoryId(item);
    if (!finalCategoryId) {
      toast.error('Please select a category before confirming.');
      return;
    }
    try {
      await api.post(`/pending/${item.id}/confirm`, {
        target: 'EXPENSE',
        categoryId: finalCategoryId,
        paymentChannel: selectedPaymentModes[item.id] || undefined,
        accountId: selectedAccountIds[item.id] || undefined,
      });
      toast.success('Expense created!');
      await fetchData();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Confirmation failed');
    }
  };

  const sourceCounts = getPendingSourceCounts(pending);
  const activeSourceFilter =
    sourceFilter === 'ALL' || sourceCounts.some((s) => s.source === sourceFilter)
      ? sourceFilter
      : 'ALL';
  const visiblePending =
    activeSourceFilter === 'ALL'
      ? pending
      : pending.filter((item) => String(item?.source || 'GMAIL_BANK').toUpperCase() === activeSourceFilter);

  const handleBulkConfirmReady = async () => {
    const ready = visiblePending.filter((item) => isItemReady(item));
    if (ready.length === 0) {
      toast.error('Assign a category or loan to at least one item first.');
      return;
    }
    setBulkBusy(true);
    let confirmed = 0;
    let failed = 0;
    try {
      for (const item of ready) {
        try {
          if (resolvedTarget(item) === 'LOAN') {
            await api.post(`/pending/${item.id}/confirm`, {
              target: 'LOAN',
              loanId: resolvedLoanId(item),
              scheduleId: item.emiSuggestion?.suggestedScheduleId || undefined,
            });
          } else {
            await api.post(`/pending/${item.id}/confirm`, {
              target: 'EXPENSE',
              categoryId: resolvedCategoryId(item),
              paymentChannel: selectedPaymentModes[item.id] || undefined,
              accountId: selectedAccountIds[item.id] || undefined,
            });
          }
          confirmed += 1;
        } catch {
          failed += 1;
        }
      }
      if (confirmed > 0) {
        toast.success(`Confirmed ${confirmed} transaction${confirmed === 1 ? '' : 's'}${failed ? ` (${failed} failed)` : ''}.`);
      } else {
        toast.error('Failed to confirm pending items.');
      }
      await fetchData();
    } finally {
      setBulkBusy(false);
    }
  };

  const handleConfirmRejectSingle = async () => {
    if (!rejectTarget) return;
    setBulkBusy(true);
    try {
      await api.delete(`/pending/${rejectTarget.id}`);
      setRejectTarget(null);
      toast.success('Rejected');
      await fetchData();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to delete');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleConfirmRejectAll = async () => {
    setBulkBusy(true);
    let deleted = 0;
    try {
      for (const item of visiblePending) {
        try {
          await api.delete(`/pending/${item.id}`);
          deleted += 1;
        } catch {
          // continue rejecting remaining items
        }
      }
      setConfirmRejectAll(false);
      toast.success(`Rejected ${deleted} pending transaction${deleted === 1 ? '' : 's'}.`);
      await fetchData();
    } finally {
      setBulkBusy(false);
    }
  };

  const handleEdit = (item) => {
    setEditingId(item.id);
    setEditData({
      amount: item.amount,
      merchant: item.merchant,
      date: item.date ? new Date(item.date).toISOString().split('T')[0] : '',
      note: item.note || '',
      categoryId: item.categoryId || '',
    });
  };

  const handleSaveEdit = async (id) => {
    try {
      await api.put(`/pending/${id}`, editData);
      toast.success('Updated');
      setEditingId(null);
      await fetchData();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Update failed');
    }
  };

  const categoryOptions = useMemo(
    () =>
      categories.map((c) => ({
        value: c.id,
        label: c.name,
        prefix: c.icon,
        group: c.type === 'SAVINGS' ? 'Savings' : 'Expenses',
      })),
    [categories]
  );

  if (loading) {
    return <CardGridSkeleton cards={4} titleWidth="w-56" />;
  }

  const readyCount = visiblePending.filter((item) => isItemReady(item)).length;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="page-title text-slate-900 dark:text-white glass:text-white glass-text-shadow">
            Pending Transactions
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-glass-on-surface-variant mt-0.5">
            Bank and payment transaction alerts from your Gmail inbox (YES BANK, ICICI Bank, Amazon Pay, HDFC, Axis, SBI, and more) appear here for review before posting.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {visiblePending.length > 0 ? (
            <SplitButton
              label={bulkBusy ? 'Working...' : `Confirm Ready (${readyCount})`}
              icon={CheckCircleIcon}
              disabled={bulkBusy || syncing || readyCount === 0}
              onClick={handleBulkConfirmReady}
              menuAriaLabel="More pending inbox actions"
              items={[
                {
                  id: 'sync-gmail',
                  label: syncing ? 'Syncing Inbox...' : 'Sync Gmail Inbox',
                  icon: ArrowPathIcon,
                  hidden: !gmailConnected,
                  disabled: syncing || bulkBusy,
                  onClick: handleSyncInbox,
                },
                {
                  id: 'reject-all',
                  label: `Reject All (${visiblePending.length})`,
                  icon: TrashIcon,
                  variant: 'danger',
                  dividerBefore: Boolean(gmailConnected),
                  disabled: bulkBusy || syncing,
                  onClick: () => setConfirmRejectAll(true),
                },
              ]}
            />
          ) : gmailConnected ? (
            <button
              type="button"
              disabled={syncing || bulkBusy}
              onClick={handleSyncInbox}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold glass-btn-primary disabled:opacity-50"
            >
              <ArrowPathIcon className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>{syncing ? 'Syncing Inbox...' : 'Sync Gmail Inbox'}</span>
            </button>
          ) : gmailConnected === false ? (
            <Link
              to="/settings"
              className="px-4 py-2 text-sm font-medium glass-btn-ghost"
            >
              Connect Gmail in Settings
            </Link>
          ) : null}
        </div>
      </div>

      {sourceCounts.length > 1 && (
        <div className="snap-chip-rail items-center mb-4" role="tablist" aria-label="Filter pending alerts by bank or provider">
          <FilterChip
            label={`All (${pending.length})`}
            active={activeSourceFilter === 'ALL'}
            showCheck
            onClick={() => setSourceFilter('ALL')}
          />
          {sourceCounts.map((src) => (
            <FilterChip
              key={src.source}
              label={`${src.label} (${src.count})`}
              active={activeSourceFilter === src.source}
              showCheck
              onClick={() => setSourceFilter(src.source)}
            />
          ))}
        </div>
      )}

      {pending.length === 0 ? (
        <div className="glass-surface energy-shimmer p-10 text-center space-y-3">
          <p className="text-2xl" aria-hidden="true">✨</p>
          <p className="text-base font-semibold text-gray-800 dark:text-white glass:text-white">
            All caught up — Pending Inbox Zero
          </p>
          <p className="text-sm text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
            No pending Gmail transaction alerts waiting for review.
          </p>
          {gmailConnected && (
            <div className="pt-1">
              <button
                type="button"
                disabled={syncing}
                onClick={handleSyncInbox}
                className="px-4 py-2 text-sm font-semibold glass-btn-primary disabled:opacity-50"
              >
                {syncing ? 'Syncing Inbox...' : 'Sync Gmail Inbox Now'}
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <p className="md:hidden text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
            Tip: swipe any card horizontally to reveal quick Confirm or Reject actions.
          </p>
          {visiblePending.map((item) => {
            const amount = parseFloat(item.amount || 0);
            const selectedId =
              editingId === item.id ? editData.categoryId : resolvedCategoryId(item);
            const itemTarget = resolvedTarget(item);
            const itemLoanId = resolvedLoanId(item);
            const itemReady = isItemReady(item);
            const sourceMeta = getPendingSourceMeta(item.source);

            return (
              <div key={item.id} className="swipe-card-rail">
                {editingId !== item.id && (
                  <button
                    type="button"
                    disabled={!itemReady || bulkBusy}
                    onClick={() => handleConfirm(item)}
                    className="swipe-card-action bg-emerald-600 text-white glass:bg-emerald-400 glass:text-[#06281c] disabled:opacity-40"
                  >
                    {itemTarget === 'LOAN' ? 'Post EMI' : 'Confirm'}
                  </button>
                )}

                <div className="swipe-card-main glass-surface p-4 glass:p-5">
                {editingId === item.id ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <input
                        type="number"
                        value={editData.amount}
                        onChange={(e) => setEditData({ ...editData, amount: e.target.value })}
                        className="px-3 py-2 text-sm glass-input tabular-nums"
                      />
                      <input
                        type="text"
                        value={editData.merchant}
                        onChange={(e) => setEditData({ ...editData, merchant: e.target.value })}
                        className="px-3 py-2 text-sm glass-input"
                      />
                      <input
                        type="date"
                        value={editData.date}
                        onChange={(e) => setEditData({ ...editData, date: e.target.value })}
                        className="px-3 py-2 text-sm glass-input"
                      />
                      <input
                        type="text"
                        placeholder="Note"
                        value={editData.note}
                        onChange={(e) => setEditData({ ...editData, note: e.target.value })}
                        className="px-3 py-2 text-sm glass-input"
                      />
                      <select
                        value={editData.categoryId}
                        onChange={(e) => setEditData({ ...editData, categoryId: e.target.value })}
                        className="px-3 py-2 text-sm glass-input"
                      >
                        <option value="">Select Category</option>
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.icon} {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex space-x-2">
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(item.id)}
                        className="px-4 py-1.5 text-sm glass-btn-primary"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-4 py-1.5 text-sm glass-btn-ghost"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-gray-800 dark:text-white glass:text-white">{item.merchant}</p>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${sourceMeta.badgeClass}`}
                        >
                          {sourceMeta.label}
                        </span>
                        {item.emiSuggestion && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200 glass:bg-emerald-400/20 glass:text-emerald-200 glass:border glass:border-emerald-300/30">
                            🏦 Likely Loan EMI{item.emiSuggestion.suggestedLoanName ? ` · ${item.emiSuggestion.suggestedLoanName}` : ''}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-gray-600 dark:text-gray-400 glass:text-glass-on-surface-variant tabular-nums">
                        {formatIndianCurrency(amount)} · {new Date(item.date).toLocaleDateString('en-IN')}
                      </p>
                      {item.note && <p className="text-sm text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">{item.note}</p>}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {loans.length > 0 && (
                        <select
                          aria-label={`Destination for ${item.merchant}`}
                          value={itemTarget}
                          onChange={(e) => {
                            const nextTarget = e.target.value;
                            setSelectedTargets((prev) => ({ ...prev, [item.id]: nextTarget }));
                            if (nextTarget === 'LOAN' && !selectedLoanIds[item.id]) {
                              setSelectedLoanIds((prev) => ({
                                ...prev,
                                [item.id]: item.emiSuggestion?.suggestedLoanId || loans[0]?.id || '',
                              }));
                            }
                          }}
                          className="px-2.5 py-1.5 text-sm glass-input"
                        >
                          <option value="EXPENSE">💰 Expense</option>
                          <option value="LOAN">🏦 Loan EMI</option>
                        </select>
                      )}

                      {itemTarget === 'LOAN' ? (
                        <select
                          aria-label={`Loan for ${item.merchant}`}
                          value={itemLoanId}
                          onChange={(e) =>
                            setSelectedLoanIds((prev) => ({ ...prev, [item.id]: e.target.value }))
                          }
                          className="px-2.5 py-1.5 text-sm glass-input"
                        >
                          <option value="">Select Loan</option>
                          {loans.map((loan) => (
                            <option key={loan.id} value={loan.id}>
                              🏦 {loan.name}{loan.emiAmount ? ` (₹${Number(loan.emiAmount).toLocaleString('en-IN')})` : ''}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <>
                          <SearchableCombobox
                            ariaLabel={`Category for ${item.merchant}`}
                            options={categoryOptions}
                            value={selectedId}
                            onChange={(val) =>
                              setSelectedCategoryIds((prev) => ({ ...prev, [item.id]: val }))
                            }
                            placeholder="Category…"
                            className="w-44"
                          />

                          <select
                            aria-label={`Payment mode for ${item.merchant}`}
                            value={selectedPaymentModes[item.id] || ''}
                            onChange={(e) =>
                              setSelectedPaymentModes((prev) => ({ ...prev, [item.id]: e.target.value }))
                            }
                            className="px-2.5 py-1.5 text-sm glass-input"
                          >
                            <option value="">Mode (optional)</option>
                            {paymentModes.map((mode) => (
                              <option key={mode.code} value={mode.code}>
                                {mode.icon ? `${mode.icon} ` : ''}{mode.label}
                              </option>
                            ))}
                          </select>

                          {accounts.length > 0 && (
                            <select
                              aria-label={`Funding account for ${item.merchant}`}
                              value={selectedAccountIds[item.id] || ''}
                              onChange={(e) =>
                                setSelectedAccountIds((prev) => ({ ...prev, [item.id]: e.target.value }))
                              }
                              className="px-2.5 py-1.5 text-sm glass-input"
                            >
                              <option value="">Account (optional)</option>
                              {accounts.map((acc) => (
                                <option key={acc.id} value={acc.id}>
                                  {acc.name}{acc.last4 ? ` · ••${acc.last4}` : ''}
                                </option>
                              ))}
                            </select>
                          )}
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => handleEdit(item)}
                        className="text-blue-600 dark:text-blue-400 glass:text-glass-secondary hover:underline text-sm"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setRejectTarget(item)}
                        className="text-red-600 dark:text-red-400 glass:text-glass-error hover:underline text-sm"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => handleConfirm(item)}
                        className={`bg-green-600 hover:bg-green-700 text-white px-3 py-1.5 rounded text-sm font-medium glass:bg-emerald-400 glass:hover:bg-emerald-300 glass:text-[#06281c] glass:rounded-xl transition ${
                          !itemReady ? 'opacity-50 cursor-not-allowed' : ''
                        }`}
                        disabled={!itemReady || bulkBusy}
                      >
                        {itemTarget === 'LOAN' ? 'Post to Loans' : 'Confirm'}
                      </button>
                    </div>
                  </div>
                )}
                </div>

                {editingId !== item.id && (
                  <button
                    type="button"
                    disabled={bulkBusy}
                    onClick={() => setRejectTarget(item)}
                    className="swipe-card-action bg-rose-600 text-white glass:bg-rose-500/80 glass:text-white disabled:opacity-40"
                  >
                    Reject
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(rejectTarget)}
        title="Reject pending transaction?"
        message={
          rejectTarget
            ? `Discard "${rejectTarget.merchant}" (${formatIndianCurrency(rejectTarget.amount)}) from pending imports?`
            : ''
        }
        confirmLabel="Reject"
        busy={bulkBusy}
        onConfirm={handleConfirmRejectSingle}
        onClose={() => setRejectTarget(null)}
      />

      <ConfirmDialog
        isOpen={confirmRejectAll}
        title="Reject all pending transactions?"
        message={
          activeSourceFilter === 'ALL'
            ? `This will discard all ${visiblePending.length} pending Gmail import${visiblePending.length === 1 ? '' : 's'}.`
            : `This will discard all ${visiblePending.length} pending ${getPendingSourceMeta(activeSourceFilter).label} import${visiblePending.length === 1 ? '' : 's'}.`
        }
        confirmLabel="Reject All"
        busy={bulkBusy}
        onConfirm={handleConfirmRejectAll}
        onClose={() => setConfirmRejectAll(false)}
      />
    </div>
  );
};

export default PendingList;
