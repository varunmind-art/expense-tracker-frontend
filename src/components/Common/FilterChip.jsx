import { CheckIcon, XMarkIcon } from '@heroicons/react/24/outline';

/**
 * Standardized rectangular Filter/Tag Chip (`rounded-md`, GEMINI.md Rule 3).
 * Pairs active state with a CheckIcon (toggle mode) or XMarkIcon (removable mode)
 * so state never relies on color alone (Rule 21).
 */
const FilterChip = ({
  label,
  active = false,
  onClick,
  onRemove,
  showCheck = false,
  className = '',
}) => {
  if (onRemove) {
    return (
      <span
        className={`spring-chip-pop inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-md text-xs font-medium bg-teal-50 text-teal-800 border border-teal-200/90 dark:bg-sky-500/15 dark:text-sky-200 dark:border-sky-400/30 glass:bg-sky-400/15 glass:text-sky-100 glass:border-sky-300/30 ${className}`}
      >
        <span className="truncate max-w-[200px]">{label}</span>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove filter ${label}`}
          className="inline-flex items-center justify-center rounded p-0.5 hover:bg-teal-200/60 dark:hover:bg-sky-400/25 glass:hover:bg-white/15 transition-colors"
        >
          <XMarkIcon className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors border ${
        active
          ? 'spring-chip-pop bg-teal-700 text-white border-teal-700 dark:bg-sky-500 dark:text-slate-950 dark:border-sky-500 glass:bg-sky-400 glass:text-slate-950 glass:border-sky-400'
          : 'bg-slate-100 text-slate-700 border-slate-200/80 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700 dark:hover:bg-slate-700 glass:bg-white/[0.08] glass:text-slate-200 glass:border-white/15 glass:hover:bg-white/15'
      } ${className}`}
    >
      {showCheck && active && <CheckIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
      <span>{label}</span>
    </button>
  );
};

export default FilterChip;
