import { useMemo, useState } from 'react';
import { formatIndianCurrency } from '../../utils/helpers';
import {
  BUTTON,
  INPUT,
  formatMonth,
  scheduleStatusClasses,
  scheduleStatusLabel,
} from '../../utils/loans';
import { groupAmortizationByYear } from '../../utils/uiPrimitives';
import SegmentedControl from '../Common/SegmentedControl';
import { AccordionGroup, AccordionItem } from '../Common/Accordion';

const PAGE_SIZE = 24;

const Cell = ({ children, className = '' }) => (
  <td className={`px-3 py-2 whitespace-nowrap ${className}`}>{children}</td>
);

const ScheduleTable = ({ rows, maxHeightClass = '' }) => (
  <div className={`overflow-auto ${maxHeightClass}`}>
    <table className="min-w-full text-sm tabular-nums">
      <thead className="glass-table-head sticky-table-head text-slate-600 dark:text-slate-300 glass:text-glass-on-surface-variant">
        <tr>
          <th className="px-3 py-2 text-left text-xs font-medium uppercase tracking-wider">#</th>
          <th className="px-3 py-2 text-left text-xs font-medium uppercase tracking-wider">Due</th>
          <th className="px-3 py-2 text-right text-xs font-medium uppercase tracking-wider">Opening</th>
          <th className="px-3 py-2 text-right text-xs font-medium uppercase tracking-wider">Interest</th>
          <th className="px-3 py-2 text-right text-xs font-medium uppercase tracking-wider">Principal</th>
          <th className="px-3 py-2 text-right text-xs font-medium uppercase tracking-wider">Extra</th>
          <th className="px-3 py-2 text-right text-xs font-medium uppercase tracking-wider">Instalment</th>
          <th className="px-3 py-2 text-right text-xs font-medium uppercase tracking-wider">Closing</th>
          <th className="px-3 py-2 text-left text-xs font-medium uppercase tracking-wider">Status</th>
        </tr>
      </thead>
      <tbody className="glass-table-body">
        {rows.map((row) => (
          <tr key={row.period} className={scheduleStatusClasses(row.status)}>
            <Cell>{row.period}</Cell>
            <Cell>{formatMonth(row.date)}</Cell>
            <Cell className="text-right">{formatIndianCurrency(row.openingBalance)}</Cell>
            <Cell className="text-right">{formatIndianCurrency(row.interest)}</Cell>
            <Cell className="text-right">{formatIndianCurrency(row.principal)}</Cell>
            <Cell className="text-right">
              {row.extraPrincipal > 0 ? formatIndianCurrency(row.extraPrincipal) : '—'}
            </Cell>
            <Cell className="text-right font-medium">{formatIndianCurrency(row.emi)}</Cell>
            <Cell className="text-right">{formatIndianCurrency(row.closingBalance)}</Cell>
            <Cell>
              <span className="text-xs font-medium">
                {scheduleStatusLabel(row.status)}
                {row.actual?.count > 1 ? ` ×${row.actual.count}` : ''}
              </span>
              {row.actual && (
                <span className="block text-xs opacity-80">
                  paid {formatIndianCurrency(row.actual.totalAmount)}
                </span>
              )}
            </Cell>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

/**
 * The amortization schedule.
 * Defaults to Year-grouped Accordions with annual Principal/Interest/Closing rollups,
 * with a SegmentedControl toggle to switch to the flat paginated table.
 */
const AmortizationTable = ({ rows = [], planned = null, title = 'Amortization schedule' }) => {
  const [viewMode, setViewMode] = useState('yearly'); // 'yearly' | 'flat'
  const [page, setPage] = useState(0);
  const [onlyUnpaid, setOnlyUnpaid] = useState(false);

  const visible = useMemo(() => {
    if (!onlyUnpaid) return rows;
    return rows.filter((row) => row.status !== 'PAID');
  }, [rows, onlyUnpaid]);

  const yearGroups = useMemo(() => groupAmortizationByYear(visible), [visible]);

  const defaultOpenYear = useMemo(() => {
    const firstActive = yearGroups.find((g) => g.paidCount < g.rows.length);
    return (firstActive || yearGroups[0])?.year || '';
  }, [yearGroups]);

  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const slice = visible.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);

  if (rows.length === 0) {
    return (
      <div className="glass-surface p-6">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white glass:text-white mb-2">
          {title}
        </h2>
        <p className="text-slate-500 dark:text-slate-400 glass:text-glass-on-surface-variant text-sm">
          No schedule yet. Set an EMI, a start date and an end date on the loan to
          generate one.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="glass-surface p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap justify-between items-start gap-3">
          <div>
            <h2 className="section-title text-slate-900 dark:text-white glass:text-white">{title}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-glass-on-surface-variant mt-1">
              Green periods are recorded payments. Everything else is a forecast from
              the current balance and is not stored.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300 glass:text-glass-on-surface cursor-pointer">
              <input
                type="checkbox"
                checked={onlyUnpaid}
                onChange={(event) => {
                  setOnlyUnpaid(event.target.checked);
                  setPage(0);
                }}
                className="rounded border-slate-300 dark:border-slate-600"
              />
              Hide paid
            </label>
            <SegmentedControl
              size="sm"
              ariaLabel="Amortization display mode"
              value={viewMode}
              onChange={setViewMode}
              options={[
                { value: 'yearly', label: 'By Year' },
                { value: 'flat', label: 'Flat Table' },
              ]}
            />
          </div>
        </div>

        {planned && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm tabular-nums pt-3 border-t border-slate-200/80 dark:border-slate-700/80 glass:border-white/10">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-glass-on-surface-variant">Periods</p>
              <p className="font-semibold text-slate-900 dark:text-white glass:text-white">{planned.periods}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-glass-on-surface-variant">Total interest</p>
              <p className="font-semibold text-slate-900 dark:text-white glass:text-white">
                {formatIndianCurrency(planned.totalInterest)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-glass-on-surface-variant">Total principal</p>
              <p className="font-semibold text-slate-900 dark:text-white glass:text-white">
                {formatIndianCurrency(planned.totalPrincipal)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-glass-on-surface-variant">Total payable</p>
              <p className="font-semibold text-slate-900 dark:text-white glass:text-white">
                {formatIndianCurrency(planned.totalPayments)}
              </p>
            </div>
          </div>
        )}
      </div>

      {visible.length === 0 ? (
        <div className="glass-surface p-6 text-center text-sm text-slate-500 dark:text-slate-400">
          All scheduled periods are marked paid. Uncheck &ldquo;Hide paid&rdquo; to inspect history.
        </div>
      ) : viewMode === 'yearly' ? (
        <AccordionGroup>
          {yearGroups.map((group) => {
            const allPaid = group.paidCount === group.rows.length;
            return (
              <AccordionItem
                key={group.year}
                defaultOpen={group.year === defaultOpenYear}
                title={group.year}
                subtitle={`Principal ${formatIndianCurrency(group.totalPrincipal)} · Interest ${formatIndianCurrency(group.totalInterest)} · Year-end balance ${formatIndianCurrency(group.closingBalance)}`}
                badge={
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-medium tabular-nums ${
                      allPaid
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/50 glass:bg-emerald-400/15 glass:text-emerald-200'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-700/70 dark:text-slate-300 glass:bg-white/10 glass:text-slate-300'
                    }`}
                  >
                    {group.paidCount}/{group.rows.length} paid
                  </span>
                }
                panelClassName="!px-0 !pb-0 !pt-0 border-t border-slate-200/70 dark:border-slate-700/70 glass:border-white/10"
              >
                <ScheduleTable rows={group.rows} />
              </AccordionItem>
            );
          })}
        </AccordionGroup>
      ) : (
        <div className="glass-surface cv-auto overflow-hidden">
          <ScheduleTable rows={slice} maxHeightClass="max-h-[65vh]" />

          {pageCount > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 border-t border-slate-200 dark:border-slate-700 glass:border-white/10">
              <span className="text-sm text-slate-500 dark:text-slate-400 tabular-nums">
                Page {safePage + 1} of {pageCount} · {visible.length} periods
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage(Math.max(0, safePage - 1))}
                  disabled={safePage === 0}
                  className={`${BUTTON.subtleNeutral} disabled:opacity-40`}
                >
                  Previous
                </button>
                <input
                  type="number"
                  min="1"
                  max={pageCount}
                  value={safePage + 1}
                  onChange={(event) => {
                    const next = Number(event.target.value) - 1;
                    if (Number.isFinite(next)) setPage(Math.min(pageCount - 1, Math.max(0, next)));
                  }}
                  className={`${INPUT} w-20 py-1 tabular-nums`}
                  aria-label="Page number"
                />
                <button
                  type="button"
                  onClick={() => setPage(Math.min(pageCount - 1, safePage + 1))}
                  disabled={safePage >= pageCount - 1}
                  className={`${BUTTON.subtleNeutral} disabled:opacity-40`}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AmortizationTable;
