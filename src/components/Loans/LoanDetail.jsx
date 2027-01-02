import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  BanknotesIcon,
  CalculatorIcon,
  DocumentArrowUpIcon,
  InformationCircleIcon,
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
import { runViewTransition } from '../../utils/viewTransitions';
import {
  BUTTON,
  CARD,
  formatDate,
  formatPercent,
  loanStatusLabel,
  loanTypeLabel,
  nextScheduledLabel,
  principalAllocationPending,
  progressWidth,
} from '../../utils/loans';
import Breadcrumbs from '../Common/Breadcrumbs';
import SplitButton from '../Common/SplitButton';
import KebabMenu from '../Common/KebabMenu';
import FloatingPopover from '../Common/FloatingPopover';
import { LoanDetailSkeleton, SkeletonBlock } from '../Common/Skeleton';
import AddPaymentModal from './AddPaymentModal';
import AmortizationTable from './AmortizationTable';
import LoanPayments from './LoanPayments';
import LoanLedger from './LoanLedger';
import LoanImport from './LoanImport';
import LoanEmiSchedule from './LoanEmiSchedule';
import PayoffSimulator from './PayoffSimulator';

const TABS = [
  { value: 'overview', label: 'Overview' },
  { value: 'payments', label: 'Payments' },
  { value: 'ledger', label: 'Disbursements & interest' },
  { value: 'deductions', label: 'Deduction schedule' },
  { value: 'import', label: 'Import statement' },
  { value: 'schedule', label: 'Amortisation' },
  { value: 'simulator', label: 'Prepayment simulator' },
];

const LoanDetail = () => {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useViewNavigate();
  const confirm = useConfirm();
  const previewLoanName = location.state?.loanName || '';
  const [balanceInfoOpen, setBalanceInfoOpen] = useState(false);
  const balanceInfoBtnRef = useRef(null);

  const [loan, setLoan] = useState(null);
  const [summary, setSummary] = useState(null);
  const [payments, setPayments] = useState([]);
  const [totals, setTotals] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState(() => {
    const requested = new URLSearchParams(location.search).get('tab');
    return TABS.some((t) => t.value === requested) ? requested : 'overview';
  });
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentDefaults, setPaymentDefaults] = useState(null);

  const [schedule, setSchedule] = useState(null);
  const [scheduleError, setScheduleError] = useState(null);

  const load = useCallback(async () => {
    try {
      const [detailRes, paymentsRes] = await Promise.all([
        api.get(`/loans/${id}`),
        api.get(`/loans/${id}/payments`),
      ]);

      setLoan(detailRes.data);
      setSummary(detailRes.data.summary);
      setPayments(detailRes.data.payments || []);
      setTotals(paymentsRes.data.totals);
    } catch (error) {
      if (error.response?.status === 404) {
        toast.error('Loan not found');
        navigate('/loans');
        return;
      }
      toast.error(error.response?.data?.error || 'Failed to load loan');
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [detailRes, paymentsRes] = await Promise.all([
          api.get(`/loans/${id}`),
          api.get(`/loans/${id}/payments`),
        ]);
        if (cancelled) return;
        setLoan(detailRes.data);
        setSummary(detailRes.data.summary);
        setPayments(detailRes.data.payments || []);
        setTotals(paymentsRes.data.totals);
      } catch (error) {
        if (cancelled) return;
        if (error.response?.status === 404) {
          toast.error('Loan not found');
          navigate('/loans');
          return;
        }
        toast.error(error.response?.data?.error || 'Failed to load loan');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [id, navigate]);

  // The schedule is only fetched when its tab is opened: it is a full
  // amortization table and there is no reason to compute it up front.
  useEffect(() => {
    if (tab !== 'schedule' || schedule || scheduleError) return undefined;

    let cancelled = false;

    api
      .get(`/loans/${id}/schedule`)
      .then((res) => {
        if (!cancelled) setSchedule(res.data);
      })
      .catch((error) => {
        if (cancelled) return;
        // Without this the tab would show "Loading schedule..." forever, because
        // the loading flag is derived from the schedule being absent.
        setScheduleError(error.response?.data?.error || 'Failed to load the schedule.');
      });

    return () => {
      cancelled = true;
    };
  }, [tab, id, schedule, scheduleError]);

  const handleChanged = async () => {
    setSchedule(null);
    setScheduleError(null);
    await load();
  };

  const handleToggle = async () => {
    try {
      const res = await api.patch(`/loans/${id}/toggle`);
      setLoan((current) => ({ ...current, isActive: res.data.isActive }));
      setSummary(res.data.summary);
      toast.success(res.data.isActive ? 'Loan resumed' : 'Loan paused');
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to update loan');
    }
  };

  const handleDelete = async () => {
    const ok = await confirm({
      title: `Delete "${loan.name}"?`,
      message: 'This loan and its entire payment history will be permanently deleted.',
      confirmLabel: 'Delete Loan',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await api.delete(`/loans/${id}`);
      toast.success('Loan deleted');
      navigate('/loans');
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to delete loan');
    }
  };

  if (loading) {
    return (
      <div>
        <Breadcrumbs
          items={[
            { label: 'My Loans', to: '/loans' },
            { label: previewLoanName || 'Loading…' },
          ]}
        />
        {previewLoanName && (
          <h1
            style={{ viewTransitionName: 'loan-hero-title' }}
            className="page-title vt-heading text-slate-900 dark:text-white glass:text-white glass-text-shadow mb-6"
          >
            {previewLoanName}
          </h1>
        )}
        <LoanDetailSkeleton />
      </div>
    );
  }

  if (!loan) {
    return (
      <div className={`${CARD} text-center py-10`}>
        <p className="text-gray-600 dark:text-gray-300">This loan is no longer available.</p>
        <Link to="/loans" className={`${BUTTON.primary} inline-block mt-4`}>
          Back to My Loans
        </Link>
      </div>
    );
  }

  const activeSummary = summary || loan.summary || {};
  // Derived, so there is no loading flag to keep in sync with the request.
  const scheduleLoading = tab === 'schedule' && !schedule && !scheduleError;

  return (
    <div>
      <Breadcrumbs
        items={[
          { label: 'My Loans', to: '/loans' },
          { label: loan.name },
        ]}
      />

      <div className="flex flex-wrap justify-between items-start gap-4 mb-6">
        <div>
          <h1
            style={{ viewTransitionName: 'loan-hero-title' }}
            className="page-title vt-heading text-slate-900 dark:text-white glass:text-white glass-text-shadow"
          >
            {loan.name}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 glass:text-glass-on-surface-variant mt-1">
            {loan.lender || 'No lender'} · {loanTypeLabel(loan.loanType)}
            {loan.isActive ? '' : ' · Paused'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <SplitButton
            label="Record payment"
            icon={BanknotesIcon}
            disabled={activeSummary.isClosed}
            onClick={() => setShowPaymentModal(true)}
            menuAriaLabel="More loan actions"
            items={[
              {
                id: 'upload-stmt',
                label: 'Upload bank statement',
                icon: DocumentArrowUpIcon,
                onClick: () => runViewTransition(() => flushSync(() => setTab('import'))),
              },
              {
                id: 'simulate',
                label: 'Simulate prepayment',
                icon: CalculatorIcon,
                onClick: () => runViewTransition(() => flushSync(() => setTab('simulator'))),
              },
            ]}
          />
          <KebabMenu
            ariaLabel={`Manage ${loan.name}`}
            buttonClassName="border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800/60 glass:bg-white/[0.06] glass:border-white/15 p-2"
            items={[
              {
                id: 'edit',
                label: 'Edit loan details',
                icon: PencilSquareIcon,
                onClick: () => navigate(`/loans/${loan.id}/edit`),
              },
              {
                id: 'toggle',
                label: loan.isActive ? 'Pause loan' : 'Resume loan',
                icon: loan.isActive ? PauseCircleIcon : PlayCircleIcon,
                onClick: handleToggle,
              },
              {
                id: 'delete',
                label: 'Delete loan',
                icon: TrashIcon,
                variant: 'danger',
                dividerBefore: true,
                onClick: handleDelete,
              },
            ]}
          />
        </div>
      </div>

      <div className="snap-rail md:grid-cols-2 lg:grid-cols-4 md:gap-4 mb-6">
        <div className={CARD}>
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Reconciled bank balance
            </p>
            <button
              ref={balanceInfoBtnRef}
              type="button"
              onClick={() => setBalanceInfoOpen((o) => !o)}
              aria-label="About reconciled bank balance"
              aria-expanded={balanceInfoOpen}
              className="rounded-md p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-white glass:hover:text-white"
            >
              <InformationCircleIcon className="h-4 w-4" aria-hidden="true" />
            </button>
            <FloatingPopover
              open={balanceInfoOpen}
              onClose={() => setBalanceInfoOpen(false)}
              triggerRef={balanceInfoBtnRef}
              panelWidth={290}
              panelHeight={200}
              align="left"
              ariaLabel="Reconciled bank balance explanation"
              className="p-4 space-y-2 text-xs text-slate-600 dark:text-slate-300 glass:text-slate-200"
            >
              <p className="font-semibold text-slate-900 dark:text-white glass:text-white">
                Reconciled balance vs Principal
              </p>
              <p className="leading-relaxed">
                Computed from bank statement entries: disbursements + bank-posted interest &amp;
                charges minus repayments.
              </p>
              <p className="leading-relaxed text-slate-500 dark:text-slate-400 glass:text-slate-400">
                When interest has been posted but not yet settled, this figure differs from
                principal outstanding.
              </p>
            </FloatingPopover>
          </div>
          <p className="text-2xl font-bold text-teal-700 dark:text-sky-300 tabular-nums mt-2">
            {activeSummary.bankBalance === null || activeSummary.bankBalance === undefined
              ? '—'
              : formatIndianCurrency(activeSummary.bankBalance)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {activeSummary.bankBalanceAsOf
              ? `as of ${formatDate(activeSummary.bankBalanceAsOf)}`
              : 'no statement date'}
          </p>
        </div>
        <div className={CARD}>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">Repaid (recorded)</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-2">
            {formatIndianCurrency(activeSummary.totalRepaid)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {activeSummary.paymentCount ?? 0} payment{(activeSummary.paymentCount ?? 0) === 1 ? '' : 's'} ·{' '}
            interest posted {formatIndianCurrency(activeSummary.totalInterestPosted)}
          </p>
        </div>
        <div className={CARD}>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">Status</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-2">
            {loanStatusLabel(activeSummary.status)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {formatPercent(loan.interestRate)} current rate
            {loan.emiAmount ? ` · EMI ${formatIndianCurrency(loan.emiAmount)}` : ''}
          </p>
        </div>
        <div className={CARD}>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">Next scheduled deduction</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-2">
            {activeSummary.nextScheduledDueDate ? formatDate(activeSummary.nextScheduledDueDate) : 'None'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {activeSummary.nextScheduledAmount === null || activeSummary.nextScheduledAmount === undefined
              ? 'no future instalments'
              : `${formatIndianCurrency(activeSummary.nextScheduledAmount)} · ${activeSummary.scheduledAwaitingConfirmation} awaiting confirmation`}
          </p>
        </div>
      </div>

      <div className={`${CARD} mb-6`}>
        {principalAllocationPending(activeSummary) ? (
          <div className="rounded-lg bg-amber-50 dark:bg-amber-950/40 glass:bg-amber-400/12 border border-amber-200 dark:border-amber-800/50 glass:border-amber-300/25 px-4 py-3">
            <p className="text-sm font-semibold text-amber-800 dark:text-amber-200 glass:text-amber-200">
              Principal allocation pending
            </p>
            <p className="text-xs text-amber-800 dark:text-amber-200 glass:text-amber-100/90 mt-1">
              {loan.lender || 'The lender'} did not disclose a principal/interest split on the imported repayments, so outstanding
              principal and repayment progress cannot be shown as verified. The reconciled bank balance
              above is the authoritative figure. Do not read it as principal outstanding.
            </p>
          </div>
        ) : (
          <>
            <div className="flex justify-between text-sm text-slate-600 dark:text-slate-300 glass:text-slate-200 mb-2 tabular-nums">
              <span className="font-medium">{formatPercent(activeSummary.progressPercent)} repaid</span>
              <span>
                {formatIndianCurrency(activeSummary.principalRepaid)} of{' '}
                {formatIndianCurrency(loan.originalPrincipal)}
              </span>
            </div>
            <div className="w-full h-2.5 bg-slate-200 dark:bg-slate-700 glass:bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full bg-teal-600 dark:bg-sky-500 glass:bg-emerald-400 rounded-full transition-[width] duration-500"
                style={{ width: progressWidth(activeSummary.progressPercent) }}
              />
            </div>
          </>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 text-sm">
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">Disbursed</p>
            <p className="font-medium text-gray-800 dark:text-gray-200 glass:text-white tabular-nums">
              {formatIndianCurrency(activeSummary.totalDisbursed)}
            </p>
          </div>
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">Sanctioned limit</p>
            <p className="font-medium text-gray-800 dark:text-gray-200 glass:text-white tabular-nums">
              {activeSummary.sanctionedLimit === null ? '—' : formatIndianCurrency(activeSummary.sanctionedLimit)}
            </p>
          </div>
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">Interest posted</p>
            <p className="font-medium text-gray-800 dark:text-gray-200 glass:text-white tabular-nums">
              {formatIndianCurrency(activeSummary.totalInterestPosted)}
            </p>
          </div>
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">Interest paid</p>
            <p className="font-medium text-gray-800 dark:text-gray-200 glass:text-white tabular-nums">
              {formatIndianCurrency(activeSummary.totalInterestPaid)}
            </p>
          </div>
        </div>

        {activeSummary.projectionUnavailable && (
          <div className="mt-4 rounded-lg glass:rounded-xl bg-gray-50 dark:bg-gray-700/40 glass:bg-white/[0.07] glass:border glass:border-white/15 px-3 py-2">
            <p className="text-xs text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant">
              <span className="font-semibold glass:text-white">Tenure and payoff unavailable.</span>{' '}
              {activeSummary.projectionUnavailableReason}
            </p>
          </div>
        )}
      </div>

      {Number(activeSummary.scheduledAwaitingConfirmation || 0) > 0 && (
        <div className="mb-4 rounded-lg glass:rounded-xl bg-amber-50 dark:bg-amber-900/20 glass:bg-amber-400/15 border border-amber-200 dark:border-amber-800 glass:border-amber-300/25 p-4">
          <p className="text-sm text-amber-900 dark:text-amber-200 glass:text-amber-100">
            <span className="font-semibold">
              {activeSummary.scheduledAwaitingConfirmation} scheduled instalment
              {activeSummary.scheduledAwaitingConfirmation === 1 ? '' : 's'} awaiting bank confirmation.
            </span>{' '}
            The next is {nextScheduledLabel(activeSummary)}. These are recorded expectations, not
            confirmed deductions — confirm each one only when the bank has actually debited it.
          </p>
        </div>
      )}

      <div className="sticky top-0 z-20 -mx-4 px-4 sm:mx-0 sm:px-0 mb-5 bg-slate-50/95 dark:bg-slate-900/95 glass:bg-[#0b1326]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-700 glass:border-white/15">
        <div className="flex flex-nowrap overflow-x-auto overflow-y-hidden gap-1 sm:gap-2 no-scrollbar">
          {TABS.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => runViewTransition(() => flushSync(() => setTab(option.value)))}
              className={`px-3.5 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 transition ${
                tab === option.value
                  ? 'border-teal-600 text-teal-700 dark:border-sky-400 dark:text-sky-300 glass:border-white glass:text-white'
                  : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white glass:text-glass-on-surface-variant glass:hover:text-white'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'overview' && (
        <div className={CARD}>
          <h2 className="text-lg font-semibold text-gray-800 dark:text-white glass:text-white mb-4">
            Recent payments
          </h2>
          {payments.length === 0 ? (
            <p className="text-sm text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
              No payments recorded yet. Use “Record payment” to log your first EMI.
            </p>
          ) : (
            <ul className="divide-y divide-gray-100 dark:divide-gray-700 glass:divide-white/10">
              {[...payments]
                .reverse()
                .slice(0, 5)
                .map((payment) => (
                  <li key={payment.id} className="py-3 flex justify-between gap-4 text-sm">
                    <div>
                      <p className="font-medium text-gray-800 dark:text-gray-200 glass:text-white">
                        {formatDate(payment.date)}
                        {payment.extraPrincipal > 0 ? ' · extra principal' : ''}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                        {payment.note || 'No note'}
                      </p>
                    </div>
                    <div className="text-right tabular-nums">
                      <p className="font-medium text-gray-800 dark:text-gray-200 glass:text-white">
                        {formatIndianCurrency(payment.totalAmount)}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                        principal {formatIndianCurrency(payment.principalAmount)} · interest{' '}
                        {formatIndianCurrency(payment.interestAmount)}
                      </p>
                    </div>
                  </li>
                ))}
            </ul>
          )}
        </div>
      )}

      {tab === 'payments' && (
        <LoanPayments
          loanId={loan.id}
          payments={payments}
          totals={totals}
          outstanding={activeSummary.outstandingPrincipal}
          onChanged={handleChanged}
        />
      )}

      {tab === 'ledger' && <LoanLedger loanId={loan.id} onChanged={handleChanged} />}

      {tab === 'deductions' && (
        <LoanEmiSchedule loanId={loan.id} loan={loan} onChanged={handleChanged} />
      )}

      {tab === 'import' && <LoanImport loanId={loan.id} onImported={handleChanged} />}

      {tab === 'schedule' && (
        <div className="space-y-4">
          {scheduleLoading && (
            <div className={`${CARD} space-y-4`} role="status" aria-label="Loading amortization schedule">
              <SkeletonBlock className="h-5 w-48" />
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <SkeletonBlock className="h-10" />
                <SkeletonBlock className="h-10" />
                <SkeletonBlock className="h-10" />
                <SkeletonBlock className="h-10" />
              </div>
              <SkeletonBlock className="h-44 w-full" />
            </div>
          )}

          {scheduleError && (
            <div className={CARD}>
              <p className="text-sm text-red-600 dark:text-red-400">{scheduleError}</p>
              <button
                type="button"
                onClick={() => setScheduleError(null)}
                className={`${BUTTON.secondary} mt-3`}
              >
                Try again
              </button>
            </div>
          )}

          {!scheduleLoading && !scheduleError && schedule && (
            <>
              <AmortizationTable
                rows={schedule.schedule.rows}
                planned={schedule.schedule.planned}
                title="Full amortization schedule"
              />
              <div className={CARD}>
                <h3 className="text-lg font-semibold text-gray-800 dark:text-white mb-2">
                  What is left from today
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
                  Rebuilt from the current balance, so every prepayment you have
                  already made is reflected here.
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                  <div>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Balance now</p>
                    <p className="font-semibold text-gray-800 dark:text-gray-200">
                      {formatIndianCurrency(schedule.projection.fromBalance)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Periods left</p>
                    <p className="font-semibold text-gray-800 dark:text-gray-200">
                      {schedule.projection.periods}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Future interest</p>
                    <p className="font-semibold text-gray-800 dark:text-gray-200">
                      {formatIndianCurrency(schedule.projection.totalInterest)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Payoff date</p>
                    <p className="font-semibold text-gray-800 dark:text-gray-200">
                      {formatDate(schedule.projection.estimatedPayoffDate)}
                    </p>
                  </div>
                </div>
                {!schedule.projection.amortizes && schedule.projection.periods > 0 && (
                  <p className="text-sm text-red-600 dark:text-red-400 mt-4">
                    At the current EMI this loan does not fully amortize — the
                    instalment does not cover the monthly interest.
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {tab === 'simulator' && (
        <PayoffSimulator
          loan={loan}
          summary={activeSummary}
          onRecord={(prefill) => {
            setPaymentDefaults(prefill || null);
            setShowPaymentModal(true);
          }}
        />
      )}

      {showPaymentModal && (
        <AddPaymentModal
          loan={loan}
          summary={activeSummary}
          initialMode={paymentDefaults?.mode}
          initialAmount={paymentDefaults?.amount}
          onClose={() => {
            setShowPaymentModal(false);
            setPaymentDefaults(null);
          }}
          onRecorded={handleChanged}
        />
      )}
    </div>
  );
};

export default LoanDetail;
