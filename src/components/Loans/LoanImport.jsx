import { useRef, useState } from 'react';
import {
  DocumentArrowUpIcon,
  EyeIcon,
  EyeSlashIcon,
  LockClosedIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
} from '@heroicons/react/24/outline';
import api from '../../api/client';
import toast from 'react-hot-toast';
import { formatIndianCurrency } from '../../utils/helpers';
import { BUTTON, CARD, LABEL, formatDate } from '../../utils/loans';
import { isPdfFile, readStatementFile } from '../../utils/pdfTextExtractor';
import ConfirmDialog from '../Common/ConfirmDialog';
import Stepper from '../Common/Stepper';
import { AccordionGroup, AccordionItem } from '../Common/Accordion';

const IMPORT_STEPS = [
  { id: 'upload', label: 'Upload & Unlock' },
  { id: 'review', label: 'Review & Reconcile' },
  { id: 'commit', label: 'Commit to Ledger' },
];

const STATUS_STYLE = {
  NEW: 'bg-green-50 dark:bg-green-900/20 text-green-800 dark:text-green-200 glass:bg-emerald-400/15 glass:text-emerald-200',
  DUPLICATE: 'bg-gray-100 dark:bg-gray-700/60 text-gray-600 dark:text-gray-300 glass:bg-white/5 glass:text-glass-on-surface-variant',
  INVALID: 'bg-red-50 dark:bg-red-900/20 text-red-800 dark:text-red-200 glass:bg-rose-500/20 glass:text-rose-200',
  CONFLICT: 'bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-200 glass:bg-amber-400/20 glass:text-amber-200',
};

const SAMPLE = `Date,Narration,Amount,Principal,Interest,Reference
20/05/2026,Disbursement tranche 1,186474,,,SBI-T1
01/06/2026,Interest charged,4798,,,SBI-I1
14/10/2026,Repayment received,191271.99,186473.99,4798,SBI-R1`;

const formatFileSize = (bytes) => {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

/**
 * Loan statement import: upload a bank statement PDF (including password-protected
 * SBI statements, unlocked locally in the browser) or CSV, preview every new vs
 * already-recorded transaction with live balance reconciliation, then commit in one click.
 */
const LoanImport = ({ loanId, onImported }) => {
  const fileInputRef = useRef(null);
  const passwordInputRef = useRef(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [pdfPassword, setPdfPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordHint, setPasswordHint] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const [csv, setCsv] = useState('');

  // Payload actually sent to /import/preview and /import/commit
  const [pendingPayload, setPendingPayload] = useState(null);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const handleFileChosen = (file) => {
    if (!file) return;
    setSelectedFile(file);
    setPasswordHint('');
    setPreview(null);
    setPendingPayload(null);
  };

  const clearSelectedFile = () => {
    setSelectedFile(null);
    setPdfPassword('');
    setPasswordHint('');
    setPreview(null);
    setPendingPayload(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const scanFileAndPreview = async (event) => {
    event?.preventDefault();
    if (!selectedFile) {
      toast.error('Choose a bank statement PDF or CSV file first');
      return;
    }

    setBusy(true);
    setPasswordHint('');
    setPreview(null);
    setPendingPayload(null);

    try {
      const extracted = await readStatementFile(selectedFile, pdfPassword);
      const payload =
        extracted.inputKind === 'csv'
          ? { csv: extracted.text }
          : { statementText: extracted.text };

      const res = await api.post(`/loans/${loanId}/import/preview`, payload);
      setPendingPayload(payload);
      setPreview(res.data);

      if (res.data.summary.new === 0 && (res.data.rateChanges || []).every((r) => r.status !== 'NEW')) {
        toast.success('Statement scanned — all transactions are already recorded.');
      } else {
        toast.success(
          `Found ${res.data.summary.new} unrecorded transaction${
            res.data.summary.new === 1 ? '' : 's'
          } ready to import.`
        );
      }
    } catch (error) {
      if (
        error?.code === 'PDF_PASSWORD_REQUIRED' ||
        error?.code === 'PDF_PASSWORD_INCORRECT'
      ) {
        setPasswordHint(error.message);
        toast.error(error.message);
        window.requestAnimationFrame(() => passwordInputRef.current?.focus());
      } else {
        toast.error(error.response?.data?.error || error.message || 'Could not scan statement');
      }
    } finally {
      setBusy(false);
    }
  };

  const runCsvPreview = async () => {
    if (!csv.trim()) {
      toast.error('Paste the statement rows first');
      return;
    }
    setBusy(true);
    setPreview(null);
    setPendingPayload(null);
    try {
      const payload = { csv };
      const res = await api.post(`/loans/${loanId}/import/preview`, payload);
      setPendingPayload(payload);
      setPreview(res.data);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Preview failed');
    } finally {
      setBusy(false);
    }
  };

  const newRateChangesCount = (preview?.rateChanges || []).filter((r) => r.status === 'NEW').length;
  const schedulesToConfirmCount = (preview?.schedulesToConfirm || []).length;
  const totalNewActions = (preview?.summary?.new || 0) + newRateChangesCount;

  const commitImport = async () => {
    if (!preview || !pendingPayload || preview.blocking) return;

    setCommitting(true);
    try {
      const res = await api.post(`/loans/${loanId}/import/commit`, {
        ...pendingPayload,
        confirm: true,
      });

      const imp = res.data.imported || {};
      const parts = [];
      if (imp.disbursements) parts.push(`${imp.disbursements} disbursement${imp.disbursements === 1 ? '' : 's'}`);
      if (imp.interestPostings) parts.push(`${imp.interestPostings} interest/charge posting${imp.interestPostings === 1 ? '' : 's'}`);
      if (imp.payments) parts.push(`${imp.payments} repayment${imp.payments === 1 ? '' : 's'}`);
      if (imp.schedulesConfirmed) parts.push(`${imp.schedulesConfirmed} EMI schedule${imp.schedulesConfirmed === 1 ? '' : 's'} confirmed`);
      if (imp.rateChanges) parts.push(`${imp.rateChanges} rate change${imp.rateChanges === 1 ? '' : 's'}`);

      toast.success(
        parts.length > 0
          ? `Statement imported: ${parts.join(', ')}. Balance updated!`
          : res.data.message || 'Loan ledger is up to date.'
      );

      setConfirmOpen(false);
      setPreview(null);
      setPendingPayload(null);
      setSelectedFile(null);
      setPdfPassword('');
      setPasswordHint('');
      setCsv('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      onImported?.();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Import failed');
    } finally {
      setCommitting(false);
    }
  };

  const metadata = preview?.statementMetadata || null;
  const rec = preview?.reconciliation || null;
  const activeStepIndex = confirmOpen || committing ? 2 : preview ? 1 : 0;
  const actionableRows = (preview?.rows || []).filter((r) => r.status !== 'DUPLICATE');
  const duplicateRows = (preview?.rows || []).filter((r) => r.status === 'DUPLICATE');

  return (
    <div className="space-y-5">
      <div className="glass-surface px-4 sm:px-6 py-4">
        <Stepper
          steps={IMPORT_STEPS}
          activeIndex={activeStepIndex}
          onStepClick={(stepIdx) => {
            if (stepIdx === 0) {
              setPreview(null);
              setPendingPayload(null);
            }
          }}
        />
      </div>

      {/* Primary Statement Upload Card */}
      <div className={CARD}>
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div>
            <h2 className="text-lg font-semibold text-gray-800 dark:text-white glass:text-white">
              Upload loan account statement
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mt-1">
              Upload your latest bank statement PDF (including password-protected SBI home loan statements) or CSV.
              Unrecorded interest, repayments, disbursements, and rate changes are detected automatically and reconciled against your bank balance.
            </p>
          </div>
        </div>

        <form onSubmit={scanFileAndPreview} className="space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const dropped = e.dataTransfer?.files?.[0];
              if (dropped) handleFileChosen(dropped);
            }}
            className={`rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
              isDragging
                ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-900/20 glass:border-white/60 glass:bg-white/15'
                : 'border-gray-300 dark:border-gray-700 hover:border-blue-400 dark:hover:border-blue-500 glass:border-white/20 glass:bg-white/[0.04] glass:hover:border-white/40'
            }`}
          >
            <input
              ref={fileInputRef}
              id="loan-statement-file"
              type="file"
              accept=".pdf,.csv,.txt,application/pdf,text/csv"
              className="sr-only"
              onChange={(e) => handleFileChosen(e.target.files?.[0] || null)}
            />

            {selectedFile ? (
              <div className="flex flex-wrap items-center justify-between gap-3 text-left">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-10 w-10 rounded-xl bg-blue-100 dark:bg-blue-900/40 glass:bg-white/15 flex items-center justify-center shrink-0">
                    <DocumentArrowUpIcon className="h-5 w-5 text-blue-600 dark:text-blue-300 glass:text-white" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-gray-800 dark:text-white glass:text-white truncate">
                      {selectedFile.name}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                      {isPdfFile(selectedFile) ? 'PDF statement' : 'CSV / text statement'}
                      {selectedFile.size ? ` · ${formatFileSize(selectedFile.size)}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className={BUTTON.secondary}
                  >
                    Change file
                  </button>
                  <button
                    type="button"
                    onClick={clearSelectedFile}
                    className="text-xs font-medium text-red-600 dark:text-red-400 glass:text-glass-error hover:underline px-2 py-1"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ) : (
              <label
                htmlFor="loan-statement-file"
                className="cursor-pointer flex flex-col items-center gap-2 py-2"
              >
                <div className="h-11 w-11 rounded-full bg-blue-50 dark:bg-blue-900/30 glass:bg-white/10 flex items-center justify-center">
                  <DocumentArrowUpIcon className="h-6 w-6 text-blue-600 dark:text-blue-400 glass:text-white" />
                </div>
                <p className="text-sm font-medium text-gray-800 dark:text-white glass:text-white">
                  Click to choose statement PDF or CSV, or drag and drop here
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                  Supports SBI Home Loan / Loan Protect PDFs and exported CSV statements
                </p>
              </label>
            )}
          </div>

          {selectedFile && isPdfFile(selectedFile) && (
            <div className="space-y-1.5">
              <label htmlFor="pdf-password" className={LABEL}>
                <span className="inline-flex items-center gap-1.5">
                  <LockClosedIcon className="h-3.5 w-3.5" />
                  PDF password (if password-protected)
                </span>
              </label>
              <div className="relative max-w-md">
                <input
                  ref={passwordInputRef}
                  id="pdf-password"
                  type={showPassword ? 'text' : 'password'}
                  value={pdfPassword}
                  onChange={(e) => {
                    setPdfPassword(e.target.value);
                    if (passwordHint) setPasswordHint('');
                  }}
                  placeholder="Enter statement password (optional for unlocked PDFs)"
                  autoComplete="off"
                  className="w-full px-3 py-2 pr-10 text-sm glass-input"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-white glass:text-white/70 glass:hover:text-white"
                >
                  {showPassword ? <EyeSlashIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
                </button>
              </div>
              {passwordHint ? (
                <p className="text-xs text-amber-700 dark:text-amber-300 glass:text-amber-200 font-medium">
                  {passwordHint}
                </p>
              ) : (
                <p className="text-[11px] text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                  Decrypted locally in your browser — your PDF and password never leave your device.
                </p>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={!selectedFile || busy}
              className={BUTTON.primary}
            >
              {busy ? 'Scanning statement...' : 'Scan statement & preview'}
            </button>
          </div>
        </form>
      </div>

      {/* Preview & Reconciliation Results */}
      {preview && (
        <div className={CARD}>
          <div className="flex flex-wrap justify-between items-start gap-3 mb-4">
            <div>
              <h3 className="text-lg font-semibold text-gray-800 dark:text-white glass:text-white">
                Statement preview & reconciliation
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mt-0.5">
                Nothing has been saved yet. Review unrecorded rows below, then import to update your loan balance.
              </p>
            </div>
            {preview.blocking ? (
              <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-200 glass:bg-rose-500/20 glass:text-rose-200">
                <ExclamationTriangleIcon className="h-3.5 w-3.5" />
                Blocked: unreadable rows
              </span>
            ) : rec?.reconciled === true ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-900/35 text-emerald-800 dark:text-emerald-200 glass:bg-emerald-400/20 glass:text-emerald-200 glass:border glass:border-emerald-300/30">
                <CheckCircleIcon className="h-4 w-4" />
                Matches bank statement (₹0.00 variance)
              </span>
            ) : rec?.reconciled === false ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full bg-amber-100 dark:bg-amber-900/35 text-amber-800 dark:text-amber-200 glass:bg-amber-400/20 glass:text-amber-200 glass:border glass:border-amber-300/30">
                <ExclamationTriangleIcon className="h-4 w-4" />
                Variance vs statement: {formatIndianCurrency(rec.variance)}
              </span>
            ) : null}
          </div>

          {/* Statement Metadata Strip */}
          {metadata && (
            <div className="glass-subcard p-3.5 mb-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <p className="text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">Statement date</p>
                <p className="font-semibold text-gray-800 dark:text-white glass:text-white mt-0.5">
                  {metadata.statementDate ? formatDate(metadata.statementDate) : '—'}
                </p>
              </div>
              <div>
                <p className="text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">Account no.</p>
                <p className="font-semibold text-gray-800 dark:text-white glass:text-white mt-0.5 tabular-nums">
                  {metadata.accountNumber ? `••••${metadata.accountNumber.slice(-5)}` : '—'}
                </p>
              </div>
              <div>
                <p className="text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">Bank stated balance</p>
                <p className="font-semibold text-gray-800 dark:text-white glass:text-white mt-0.5 tabular-nums">
                  {metadata.statedBankBalance !== null && metadata.statedBankBalance !== undefined
                    ? formatIndianCurrency(metadata.statedBankBalance)
                    : '—'}
                </p>
              </div>
              <div>
                <p className="text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">Projected balance</p>
                <p className="font-semibold text-blue-600 dark:text-blue-400 glass:text-sky-300 mt-0.5 tabular-nums">
                  {formatIndianCurrency(rec?.bankBalance)}
                </p>
              </div>
            </div>
          )}

          {/* KPI Counters */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-sm mb-4">
            <div className="glass-subcard p-3">
              <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">Statement rows</p>
              <p className="font-semibold text-gray-800 dark:text-white glass:text-white tabular-nums mt-0.5">
                {preview.summary.total}
              </p>
            </div>
            <div className="glass-subcard p-3">
              <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">Unrecorded (new)</p>
              <p className="font-semibold text-emerald-600 dark:text-emerald-400 glass:text-emerald-300 tabular-nums mt-0.5">
                {preview.summary.new}
              </p>
            </div>
            <div className="glass-subcard p-3">
              <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">Already recorded</p>
              <p className="font-semibold text-gray-800 dark:text-white glass:text-white tabular-nums mt-0.5">
                {preview.summary.duplicates}
              </p>
            </div>
            <div className="glass-subcard p-3">
              <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">Unreadable</p>
              <p
                className={`font-semibold tabular-nums mt-0.5 ${
                  preview.summary.invalid > 0
                    ? 'text-red-600 dark:text-red-400 glass:text-glass-error'
                    : 'text-gray-800 dark:text-white glass:text-white'
                }`}
              >
                {preview.summary.invalid}
              </p>
            </div>
            <div className="glass-subcard p-3">
              <p className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">Projected balance</p>
              <p className="font-semibold text-gray-800 dark:text-white glass:text-white tabular-nums mt-0.5">
                {formatIndianCurrency(rec?.bankBalance)}
              </p>
            </div>
          </div>

          {/* Auto-detected EMI schedules & rate changes */}
          {(schedulesToConfirmCount > 0 || (preview.rateChanges || []).length > 0) && (
            <div className="space-y-2 mb-4">
              {schedulesToConfirmCount > 0 && (
                <div className="rounded-xl bg-blue-50/90 dark:bg-blue-900/20 glass:bg-sky-400/15 glass:border glass:border-sky-300/25 px-3.5 py-2.5 text-xs text-blue-900 dark:text-blue-200 glass:text-sky-100">
                  <strong>{schedulesToConfirmCount}</strong> scheduled EMI deduction
                  {schedulesToConfirmCount === 1 ? '' : 's'} (
                  {preview.schedulesToConfirm.map((s) => `#${s.sequence} on ${formatDate(s.dueDate)}`).join(', ')})
                  will be marked <strong>Confirmed</strong> automatically.
                </div>
              )}
              {(preview.rateChanges || []).map((rc, idx) => (
                <div
                  key={`${rc.effectiveDate}-${idx}`}
                  className="rounded-lg bg-sky-50/90 dark:bg-sky-950/40 glass:bg-sky-400/12 border border-sky-200 dark:border-sky-800/50 glass:border-sky-300/25 px-4 py-3 text-xs text-sky-900 dark:text-sky-200 glass:text-sky-100 flex flex-wrap items-center justify-between gap-2"
                >
                  <span>
                    Interest rate change detected on <strong>{formatDate(rc.effectiveDate)}</strong>:{' '}
                    {rc.fromRate !== null ? `${rc.fromRate}% → ` : ''}
                    <strong>{rc.annualRatePercent}%</strong>
                  </span>
                  <span className="font-semibold">
                    {rc.status === 'NEW' ? 'Will be recorded' : 'Already recorded'}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Actionable transaction table (NEW, CONFLICT, INVALID) */}
          {actionableRows.length > 0 && (
            <div className="overflow-auto max-h-[50vh] mb-4 rounded-lg border border-slate-200/80 dark:border-slate-700/80 glass:border-white/10">
              <table className="min-w-full text-sm tabular-nums">
                <thead className="glass-table-head sticky-table-head text-slate-600 dark:text-slate-300 glass:text-glass-on-surface-variant">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium">Row</th>
                    <th className="px-3 py-2 text-left font-medium">Status</th>
                    <th className="px-3 py-2 text-left font-medium">Date</th>
                    <th className="px-3 py-2 text-left font-medium">Type</th>
                    <th className="px-3 py-2 text-right font-medium">Amount</th>
                    <th className="px-3 py-2 text-left font-medium">Narration</th>
                    <th className="px-3 py-2 text-left font-medium">Notes</th>
                  </tr>
                </thead>
                <tbody className="glass-table-body">
                  {actionableRows.map((row, index) => (
                    <tr key={`${row.index}-${index}`} className={STATUS_STYLE[row.status] || ''}>
                      <td className="px-3 py-2">{(row.index ?? index) + 1}</td>
                      <td className="px-3 py-2 font-medium whitespace-nowrap">{row.status}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{row.date ? formatDate(row.date) : '—'}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{row.kind || '—'}</td>
                      <td className="px-3 py-2 text-right whitespace-nowrap">
                        {row.amount === undefined ? '—' : formatIndianCurrency(row.amount)}
                      </td>
                      <td className="px-3 py-2 max-w-[16rem] truncate" title={row.note || ''}>
                        {row.note || '—'}
                      </td>
                      <td className="px-3 py-2 max-w-[20rem] whitespace-normal text-xs">
                        {row.reason || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Collapsible duplicate rows accordion */}
          {duplicateRows.length > 0 && (
            <AccordionGroup className="mb-4">
              <AccordionItem
                title={`Already recorded (${duplicateRows.length} duplicate${duplicateRows.length === 1 ? '' : 's'})`}
                subtitle="These statement rows match existing ledger entries and will be skipped automatically."
                panelClassName="!px-0 !pb-0 !pt-0 border-t border-slate-200/70 dark:border-slate-700/70 glass:border-white/10"
              >
                <div className="overflow-auto max-h-64">
                  <table className="min-w-full text-sm tabular-nums">
                    <thead className="glass-table-head sticky-table-head text-slate-600 dark:text-slate-300 glass:text-glass-on-surface-variant">
                      <tr>
                        <th className="px-3 py-2 text-left font-medium">Row</th>
                        <th className="px-3 py-2 text-left font-medium">Date</th>
                        <th className="px-3 py-2 text-left font-medium">Type</th>
                        <th className="px-3 py-2 text-right font-medium">Amount</th>
                        <th className="px-3 py-2 text-left font-medium">Narration</th>
                      </tr>
                    </thead>
                    <tbody className="glass-table-body">
                      {duplicateRows.map((row, index) => (
                        <tr key={`dup-${row.index}-${index}`} className={STATUS_STYLE.DUPLICATE}>
                          <td className="px-3 py-2">{(row.index ?? index) + 1}</td>
                          <td className="px-3 py-2 whitespace-nowrap">{row.date ? formatDate(row.date) : '—'}</td>
                          <td className="px-3 py-2 whitespace-nowrap">{row.kind || '—'}</td>
                          <td className="px-3 py-2 text-right whitespace-nowrap">
                            {row.amount === undefined ? '—' : formatIndianCurrency(row.amount)}
                          </td>
                          <td className="px-3 py-2 max-w-[18rem] truncate" title={row.note || ''}>
                            {row.note || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </AccordionItem>
            </AccordionGroup>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              disabled={committing || preview.blocking || totalNewActions === 0}
              className={BUTTON.primary}
            >
              {committing
                ? 'Importing...'
                : `Import ${preview.summary.new} unrecorded transaction${
                    preview.summary.new === 1 ? '' : 's'
                  } & update balance`}
            </button>
            <button
              type="button"
              onClick={() => {
                setPreview(null);
                setPendingPayload(null);
              }}
              className={BUTTON.secondary}
            >
              Discard
            </button>
            {totalNewActions === 0 && !preview.blocking && (
              <span className="text-sm text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant">
                Every transaction in this statement is already recorded.
              </span>
            )}
          </div>
        </div>
      )}

      {/* Manual CSV paste fallback (Accordion) */}
      <AccordionGroup>
        <AccordionItem
          title="Or paste CSV rows manually"
          subtitle="For custom spreadsheets or CSV statements with explicit Principal / Interest split columns."
        >
          <div className="space-y-3 pt-2">
            <div>
              <label className={LABEL} htmlFor="csv">Statement rows (CSV)</label>
              <textarea
                id="csv"
                value={csv}
                onChange={(event) => setCsv(event.target.value)}
                rows={7}
                spellCheck={false}
                placeholder={SAMPLE}
                className="w-full px-3 py-2 font-mono text-xs glass-input"
              />
              <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-glass-on-surface-variant mt-1">
                Dates are read day-first (DD/MM/YYYY). Recognised columns: Date, Narration/Description,
                Amount/Debit, Reference, EntryType, Principal, Interest, Extra Principal.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={runCsvPreview} disabled={busy} className={BUTTON.primary}>
                {busy ? 'Checking...' : 'Preview CSV (dry run)'}
              </button>
              <button type="button" onClick={() => setCsv(SAMPLE)} className={BUTTON.secondary}>
                Paste sample
              </button>
            </div>
          </div>
        </AccordionItem>
      </AccordionGroup>

      <ConfirmDialog
        isOpen={confirmOpen}
        title="Import unrecorded loan transactions?"
        message={
          preview
            ? `Import ${preview.summary.new} unrecorded transaction${
                preview.summary.new === 1 ? '' : 's'
              }${
                schedulesToConfirmCount > 0
                  ? `, confirm ${schedulesToConfirmCount} scheduled EMI${
                      schedulesToConfirmCount === 1 ? '' : 's'
                    }`
                  : ''
              }${
                newRateChangesCount > 0
                  ? `, and record ${newRateChangesCount} rate change${
                      newRateChangesCount === 1 ? '' : 's'
                    }`
                  : ''
              }? ${preview.summary.duplicates} duplicate${
                preview.summary.duplicates === 1 ? '' : 's'
              } will be skipped and the reconciled bank balance will update to ${formatIndianCurrency(
                rec?.bankBalance
              )}.`
            : ''
        }
        confirmLabel="Import & Update Balance"
        variant="primary"
        busy={committing}
        onConfirm={commitImport}
        onClose={() => setConfirmOpen(false)}
      />
    </div>
  );
};

export default LoanImport;
