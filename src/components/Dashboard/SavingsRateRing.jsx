import { formatIndianCurrency } from '../../utils/helpers';
import { formatMonthDisplay } from '../../utils/dateWindow.js';
import { useTheme } from '../../context/ThemeContext';

const SavingsRateRing = ({ summary }) => {
  const { isGlass, isClassicLook } = useTheme();
  const income = summary?.income || 0;
  const saved = summary?.saved || 0;
  const rate = income > 0 ? Math.min(100, Math.max(0, summary?.savingsRate || 0)) : 0;

  let color = isGlass ? '#FB7185' : '#E11D48';
  let statusMeta = {
    label: income > 0 ? 'Low (<20%)' : 'No inflow',
    cls: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/50 glass:bg-rose-400/15 glass:text-rose-200 glass:border-rose-300/30',
  };
  if (income <= 0) {
    color = isGlass ? '#94A3B8' : '#94A3B8';
    statusMeta = {
      label: 'No inflow',
      cls: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-700/60 dark:text-slate-300 dark:border-slate-600 glass:bg-white/10 glass:text-slate-300 glass:border-white/15',
    };
  } else if (rate >= 40) {
    color = isGlass ? '#34D399' : '#059669';
    statusMeta = {
      label: 'Strong (40%+)',
      cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/50 glass:bg-emerald-400/15 glass:text-emerald-200 glass:border-emerald-300/30',
    };
  } else if (rate >= 20) {
    color = isGlass ? '#FBBF24' : '#D97706';
    statusMeta = {
      label: 'Moderate',
      cls: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/50 glass:bg-amber-400/15 glass:text-amber-200 glass:border-amber-300/30',
    };
  }

  const size = 156;
  const strokeWidth = 12;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (rate / 100) * circumference;

  return (
    <div
      data-spotlight="saved"
      className="glass-surface cq-card p-4 sm:p-6 flex flex-col justify-between"
    >
      <div className="flex items-center justify-between gap-2 mb-4">
        <h3 className="section-title text-slate-900 dark:text-white glass:text-white">
          Savings rate
        </h3>
        {!isClassicLook && (
          <span className={`px-2 py-0.5 rounded-md border text-xs font-medium ${statusMeta.cls}`}>
            {statusMeta.label}
          </span>
        )}
      </div>
      <div className="relative mx-auto my-2" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90 overflow-visible" aria-hidden="true">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={isGlass ? 'rgba(255, 255, 255, 0.12)' : 'currentColor'}
            className={isGlass ? '' : 'text-slate-200 dark:text-slate-700'}
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            style={{
              transition: 'stroke-dashoffset 0.5s ease',
              filter: isClassicLook && isGlass ? `drop-shadow(0 0 8px ${color}66)` : undefined,
            }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white glass:text-white tabular-nums">
            {income > 0 ? `${rate.toFixed(1)}%` : '—'}
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400 tabular-nums mt-1">
            of {formatIndianCurrency(income)}
          </span>
        </div>
      </div>
      <p className="text-sm text-slate-600 dark:text-slate-400 glass:text-slate-300 mt-4 text-center">
        Saved{' '}
        <span className="font-semibold text-slate-900 dark:text-white glass:text-white tabular-nums">
          {formatIndianCurrency(saved)}
        </span>{' '}
        {summary?.month ? `in ${formatMonthDisplay(summary.month)}` : 'this month'}
      </p>
    </div>
  );
};

export default SavingsRateRing;
