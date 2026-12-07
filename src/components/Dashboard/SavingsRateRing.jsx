import { formatIndianCurrency } from '../../utils/helpers';
import { formatMonthDisplay } from '../../utils/dateWindow.js';
import { useTheme } from '../../context/ThemeContext';

const SavingsRateRing = ({ summary }) => {
  const { isGlass } = useTheme();
  const income = summary?.income || 0;
  const saved = summary?.saved || 0;
  const rate = income > 0 ? Math.min(100, Math.max(0, summary?.savingsRate || 0)) : 0;

  // Color logic
  let color = isGlass ? '#FB7185' : '#EF4444'; // rose/red < 20
  if (rate >= 20 && rate < 40) color = isGlass ? '#FBBF24' : '#F59E0B'; // amber
  else if (rate >= 40) color = isGlass ? '#34D399' : '#10B981'; // emerald/green

  // SVG ring math
  const size = 160;
  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (rate / 100) * circumference;

  return (
    <div
      data-spotlight="saved"
      className="glass-surface cq-card p-4 glass:p-6 flex flex-col items-center justify-center"
    >
      <h3 className="section-title text-gray-800 dark:text-white glass:text-white glass-text-shadow mb-4 self-start">
        Savings rate
      </h3>
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90 overflow-visible">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={isGlass ? 'rgba(255, 255, 255, 0.14)' : 'currentColor'}
            className={isGlass ? '' : 'text-gray-200 dark:text-gray-700'}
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
              transition: 'stroke-dashoffset 0.6s ease',
              filter: isGlass ? `drop-shadow(0 0 8px ${color}66)` : undefined,
            }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-bold text-gray-800 dark:text-white glass:text-white tabular-nums glass-text-shadow">
            {income > 0 ? `${rate.toFixed(1)}%` : '—'}
          </span>
          <span className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant tabular-nums mt-1">
            of {formatIndianCurrency(income)}
          </span>
        </div>
      </div>
      <p className="text-sm text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mt-4 text-center">
        You saved{' '}
        <span className="font-semibold text-gray-800 dark:text-white glass:text-white tabular-nums">
          {formatIndianCurrency(saved)}
        </span>{' '}
        {summary?.month ? `in ${formatMonthDisplay(summary.month)}` : 'this month'}
      </p>
    </div>
  );
};

export default SavingsRateRing;
