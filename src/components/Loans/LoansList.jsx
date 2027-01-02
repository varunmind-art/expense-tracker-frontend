import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  PauseCircleIcon,
  PencilSquareIcon,
  PlayCircleIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';
import api from '../../api/client';
import toast from 'react-hot-toast';
import { formatIndianCurrency } from '../../utils/helpers';
import { useViewNavigate } from '../../hooks/useViewNavigate';
import { useConfirm } from '../../context/ConfirmContext';
import KebabMenu from '../Common/KebabMenu';
import { CardGridSkeleton } from '../Common/Skeleton';
import {
  ALLOCATION_PENDING_LABEL,
  BUTTON,
  CARD,
  aggregateLoanTotals,
  formatDate,
  formatPercent,
  loanStatusClasses,
  loanStatusLabel,
  loanTypeLabel,
  nextScheduledLabel,
  principalAllocationPending,
  progressWidth,
} from '../../utils/loans';

const LoansList = () => {
  const [loans, setLoans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [morphingLoanId, setMorphingLoanId] = useState(null);
  const viewNavigate = useViewNavigate();
  const confirm = useConfirm();

  const openLoanDetail = (loan) => {
    flushSync(() => setMorphingLoanId(loan.id));
    viewNavigate(`/loans/${loan.id}`, { state: { loanName: loan.name } });
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await api.get('/loans');
        if (!cancelled) setLoans(res.data);
      } catch {
        if (!cancelled) toast.error('Failed to load loans');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const handleToggle = async (loan) => {
    try {
      const res = await api.patch(`/loans/${loan.id}/toggle`);
      setLoans((current) =>
        current.map((item) =>
          item.id === loan.id ? { ...item, isActive: res.data.isActive } : item
        )
      );
      toast.success(res.data.isActive ? 'Loan resumed' : 'Loan paused');
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to update loan');
    }
  };

  const handleDelete = async (loan) => {
    const ok = await confirm({
      title: `Delete "${loan.name}"?`,
      message: 'This loan and its entire payment history will be permanently removed. This cannot be undone.',
      confirmLabel: 'Delete Loan',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await api.delete(`/loans/${loan.id}`);
      setLoans((current) => current.filter((item) => item.id !== loan.id));
      toast.success('Loan deleted');
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to delete loan');
    }
  };

  if (loading) {
    return <CardGridSkeleton cards={4} titleWidth="w-36" />;
  }

  const totals = aggregateLoanTotals(loans);
  const ALLOCATION_PENDING = ALLOCATION_PENDING_LABEL;

  return (
    <div>
      <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
        <div>
          <h1 className="page-title text-gray-800 dark:text-white glass:text-white glass-text-shadow">
            My Loans
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mt-1">
            Track every loan, its balance and what a prepayment would save you.
          </p>
        </div>
        <Link to="/loans/new" className={`${BUTTON.primary} touch-target`}>
          + Add Loan
        </Link>
      </div>

      {loans.length > 0 && (
        <>
          <div className="snap-rail md:grid-cols-2 lg:grid-cols-6 md:gap-4 mb-6">
            <div className="glass-surface p-4 sm:p-6 lg:col-span-2">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 glass:text-slate-400">
                Principal outstanding
              </p>
              <p
                className={`mt-2 tabular-nums ${
                  totals.outstandingKnown
                    ? 'kpi-hero text-slate-900 dark:text-white glass:text-white'
                    : 'text-sm font-semibold text-amber-700 dark:text-amber-300'
                }`}
              >
                {totals.outstandingKnown ? formatIndianCurrency(totals.outstanding) : ALLOCATION_PENDING}
              </p>
            </div>
            <div className="glass-surface p-4 sm:p-6 lg:col-span-2">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 glass:text-slate-400">
                Principal repaid
              </p>
              <p
                className={`mt-2 tabular-nums ${
                  totals.repaidKnown
                    ? 'kpi-hero text-emerald-700 dark:text-emerald-400 glass:text-emerald-300'
                    : 'text-sm font-semibold text-amber-700 dark:text-amber-300'
                }`}
              >
                {totals.repaidKnown ? formatIndianCurrency(totals.repaid) : ALLOCATION_PENDING}
              </p>
            </div>
            <div className="glass-surface p-4 sm:p-6">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 glass:text-slate-400">
                Active loans
              </p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white glass:text-white tabular-nums mt-2">
                {totals.active}
              </p>
            </div>
            <div className="glass-surface p-4 sm:p-6">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 glass:text-slate-400">
                Settlement pending
              </p>
              <p className="text-2xl font-bold text-amber-700 dark:text-amber-300 tabular-nums mt-2">
                {totals.settlementPending}
              </p>
              {totals.closed > 0 && (
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">{totals.closed} closed</p>
              )}
            </div>
          </div>

          {/* Reconciled balances are per loan, each with its own statement date. */}
          {totals.bankBalances.length > 0 && (
            <div className={`${CARD} mb-6`}>
              <p className="text-sm font-semibold text-gray-800 dark:text-white mb-2">
                Reconciled bank balances
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">
                Each balance is the bank's figure as of its own statement date. They are not summed,
                and they are not principal outstanding.
              </p>
              <ul className="divide-y divide-gray-100 dark:divide-gray-700 glass:divide-white/10">
                {totals.bankBalances.map((row) => (
                  <li key={row.id} className="py-2 flex flex-wrap justify-between gap-2 text-sm">
                    <span className="text-gray-700 dark:text-gray-200 glass:text-glass-on-surface">{row.name}</span>
                    <span className="text-gray-800 dark:text-gray-100 glass:text-white font-medium tabular-nums">
                      {formatIndianCurrency(row.balance)}
                      <span className="text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant font-normal">
                        {row.asOf ? ` as of ${formatDate(row.asOf)}` : ' (no statement date)'}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}

      {loans.length === 0 ? (
        <div className={`${CARD} text-center py-12`}>
          <p className="text-lg font-semibold text-gray-700 dark:text-gray-200">
            No loans yet
          </p>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-2 mb-6">
            Add your first loan to see its EMI, amortization schedule and what a
            prepayment would save.
          </p>
          <Link to="/loans/new" className={`${BUTTON.primary} inline-block`}>
            Add your first loan
          </Link>
        </div>
      ) : (
        <div className="stagger-children grid grid-cols-1 lg:grid-cols-2 gap-4">
          {loans.map((loan) => {
            const summary = loan.summary || {};
            return (
              <div
                key={loan.id}
                className={`${CARD} cq-card flex flex-col ${
                  loan.isActive ? '' : 'opacity-75'
                }`}
              >
                <div className="flex justify-between items-start gap-3 mb-3">
                  <div className="min-w-0">
                    <Link
                      to={`/loans/${loan.id}`}
                      onClick={(e) => {
                        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                        e.preventDefault();
                        openLoanDetail(loan);
                      }}
                      style={
                        morphingLoanId === loan.id
                          ? { viewTransitionName: 'loan-hero-title' }
                          : undefined
                      }
                      className="vt-heading text-lg font-semibold text-gray-800 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 truncate block"
                    >
                      {loan.name}
                    </Link>
                    <p className="text-sm text-gray-500 dark:text-gray-400 truncate">
                      {loan.lender || 'No lender'} · {loanTypeLabel(loan.loanType)}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span className={`text-xs font-medium px-2 py-1 rounded ${loanStatusClasses(summary.status)}`}>
                      {loanStatusLabel(summary.status)}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 mb-4">
                  <div>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Reconciled bank balance</p>
                    <p className="text-lg font-bold text-gray-800 dark:text-white tabular-nums">
                      {summary.bankBalance === null || summary.bankBalance === undefined
                        ? '—'
                        : formatIndianCurrency(summary.bankBalance)}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {summary.bankBalanceAsOf ? `as of ${formatDate(summary.bankBalanceAsOf)}` : 'no statement date'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Repaid (recorded)</p>
                    <p className="text-lg font-bold text-gray-800 dark:text-white tabular-nums">
                      {formatIndianCurrency(summary.totalRepaid)}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {summary.paymentCount ?? 0} payment{(summary.paymentCount ?? 0) === 1 ? '' : 's'}
                    </p>
                  </div>
                </div>

                <div className="mb-4">
                  {principalAllocationPending(summary) ? (
                    <p className="text-xs rounded-lg bg-amber-50 dark:bg-amber-950/40 glass:bg-amber-400/12 border border-amber-200 dark:border-amber-800/50 glass:border-amber-300/25 text-amber-800 dark:text-amber-200 glass:text-amber-200 px-3 py-2">
                      Principal allocation pending — the bank did not disclose a principal/interest split, so
                      outstanding principal and repayment progress are not shown.
                    </p>
                  ) : (
                    <>
                      <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400 mb-1 tabular-nums">
                        <span>{formatPercent(summary.progressPercent)} repaid</span>
                        <span>
                          {formatIndianCurrency(summary.principalRepaid)} of{' '}
                          {formatIndianCurrency(loan.originalPrincipal)}
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-200 dark:bg-slate-700 glass:bg-white/10 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-teal-600 dark:bg-sky-500 glass:bg-emerald-400 rounded-full transition-[width] duration-500"
                          style={{ width: progressWidth(summary.progressPercent) }}
                        />
                      </div>
                    </>
                  )}
                </div>

                <dl className="cq-loan-stats text-xs mb-4">
                  <div>
                    <dt className="text-gray-500 dark:text-gray-400">Rate</dt>
                    <dd className="text-gray-800 dark:text-gray-200 font-medium tabular-nums">
                      {formatPercent(loan.interestRate)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-gray-500 dark:text-gray-400">Contractual EMI</dt>
                    <dd className="text-gray-800 dark:text-gray-200 font-medium tabular-nums">
                      {loan.emiAmount ? formatIndianCurrency(loan.emiAmount) : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-gray-500 dark:text-gray-400">Interest posted</dt>
                    <dd className="text-gray-800 dark:text-gray-200 font-medium tabular-nums">
                      {formatIndianCurrency(summary.totalInterestPosted)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-gray-500 dark:text-gray-400">Next scheduled</dt>
                    <dd className="text-gray-800 dark:text-gray-200 font-medium tabular-nums">
                      {nextScheduledLabel(summary)}
                    </dd>
                  </div>
                </dl>

                {Number(summary.scheduledAwaitingConfirmation || 0) > 0 && (
                  <p className="text-xs text-amber-700 dark:text-amber-300 mb-3">
                    {summary.scheduledAwaitingConfirmation} scheduled instalment
                    {summary.scheduledAwaitingConfirmation === 1 ? '' : 's'} awaiting bank confirmation
                    {summary.nextScheduledDueDate ? ` (due ${formatDate(summary.nextScheduledDueDate)})` : ''}.
                  </p>
                )}

                <div className="flex items-center justify-between gap-2 mt-auto pt-2 border-t border-slate-100 dark:border-slate-700/70 glass:border-white/10">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openLoanDetail(loan)}
                      className={BUTTON.subtle}
                    >
                      View
                    </button>
                    <button
                      type="button"
                      onClick={() => viewNavigate(`/loans/${loan.id}?tab=import`)}
                      className={BUTTON.subtleNeutral}
                    >
                      Upload statement
                    </button>
                  </div>
                  <KebabMenu
                    ariaLabel={`Actions for ${loan.name}`}
                    items={[
                      {
                        id: 'edit',
                        label: 'Edit loan',
                        icon: PencilSquareIcon,
                        onClick: () => viewNavigate(`/loans/${loan.id}/edit`),
                      },
                      {
                        id: 'toggle',
                        label: loan.isActive ? 'Pause loan' : 'Resume loan',
                        icon: loan.isActive ? PauseCircleIcon : PlayCircleIcon,
                        onClick: () => handleToggle(loan),
                      },
                      {
                        id: 'delete',
                        label: 'Delete loan',
                        icon: TrashIcon,
                        variant: 'danger',
                        dividerBefore: true,
                        onClick: () => handleDelete(loan),
                      },
                    ]}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default LoansList;
