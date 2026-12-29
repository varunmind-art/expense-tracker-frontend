import { Squares2X2Icon, SparklesIcon } from '@heroicons/react/24/outline';
import { useTheme } from '../../context/ThemeContext';

const LOOK_OPTIONS = [
  {
    key: 'new',
    label: 'New',
    fullLabel: 'New Look',
    title: 'New Ledger look — calm palette, structured hierarchy & hairline grids',
    icon: Squares2X2Icon,
  },
  {
    key: 'classic',
    label: 'Classic',
    fullLabel: 'Classic Look',
    title: 'Classic look — original Aurora gradients, glows & layout',
    icon: SparklesIcon,
  },
];

const DashboardLookToggle = ({ showFullLabels = false }) => {
  const { dashboardLook, setDashboardLook } = useTheme();

  return (
    <div
      role="group"
      aria-label="Dashboard look"
      className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 glass:bg-white/[0.06] glass:border-white/15"
    >
      {LOOK_OPTIONS.map((option) => {
        const Icon = option.icon;
        const active = dashboardLook === option.key;
        return (
          <button
            key={option.key}
            type="button"
            onClick={() => setDashboardLook(option.key)}
            aria-pressed={active}
            title={option.title}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              active
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white glass:bg-white glass:text-slate-900'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white glass:text-slate-300 glass:hover:text-white'
            }`}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{showFullLabels ? option.fullLabel : option.label}</span>
          </button>
        );
      })}
    </div>
  );
};

export default DashboardLookToggle;
