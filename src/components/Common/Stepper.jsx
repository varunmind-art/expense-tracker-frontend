import { CheckIcon } from '@heroicons/react/24/outline';

/**
 * Compact numbered Stepper for multi-step flows (statement imports, setup wizards).
 * Pairs numeric/icon indicators with explicit text labels (GEMINI.md Rule 21).
 */
const Stepper = ({ steps = [], activeIndex = 0, onStepClick = null, className = '' }) => {
  if (steps.length === 0) return null;

  return (
    <nav aria-label="Progress" className={className}>
      <ol className="flex items-center gap-2 sm:gap-4">
        {steps.map((step, index) => {
          const completed = index < activeIndex;
          const current = index === activeIndex;
          const clickable = typeof onStepClick === 'function' && completed;

          const circleCls = completed
            ? 'bg-teal-600 text-white dark:bg-sky-500 dark:text-slate-950 glass:bg-emerald-400 glass:text-slate-950'
            : current
              ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 glass:bg-white glass:text-slate-900 ring-2 ring-teal-600/25 dark:ring-sky-400/30'
              : 'bg-slate-100 text-slate-500 border border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700 glass:bg-white/[0.06] glass:text-slate-400 glass:border-white/15';

          const labelCls = current
            ? 'font-semibold text-slate-900 dark:text-white glass:text-white'
            : completed
              ? 'font-medium text-teal-700 dark:text-sky-300 glass:text-emerald-300'
              : 'font-normal text-slate-500 dark:text-slate-400 glass:text-slate-400';

          const content = (
            <span className="inline-flex items-center gap-2 min-w-0">
              <span
                className={`h-6 w-6 rounded-full inline-flex items-center justify-center text-xs font-semibold tabular-nums shrink-0 transition-colors ${circleCls}`}
              >
                {completed ? (
                  <CheckIcon className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  index + 1
                )}
              </span>
              <span className={`text-xs sm:text-sm truncate ${labelCls}`}>
                {step.label}
              </span>
            </span>
          );

          return (
            <li
              key={step.id || step.label}
              aria-current={current ? 'step' : undefined}
              className={`flex items-center gap-2 sm:gap-4 ${
                index < steps.length - 1 ? 'flex-1 min-w-0' : 'shrink-0'
              }`}
            >
              {clickable ? (
                <button
                  type="button"
                  onClick={() => onStepClick(index)}
                  className="inline-flex items-center min-w-0 rounded-md hover:opacity-80 text-left"
                >
                  {content}
                </button>
              ) : (
                content
              )}
              {index < steps.length - 1 && (
                <span
                  aria-hidden="true"
                  className={`h-px flex-1 min-w-[16px] ${
                    completed
                      ? 'bg-teal-500/70 dark:bg-sky-400/70 glass:bg-emerald-400/60'
                      : 'bg-slate-200 dark:bg-slate-700 glass:bg-white/15'
                  }`}
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
};

export default Stepper;
