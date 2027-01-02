import { ChevronRightIcon } from '@heroicons/react/24/outline';
import { useViewNavigate } from '../../hooks/useViewNavigate';

/**
 * Lightweight Breadcrumbs trail integrated with View Transitions navigation.
 */
const Breadcrumbs = ({ items = [], className = '' }) => {
  const navigate = useViewNavigate();
  if (!items || items.length === 0) return null;

  return (
    <nav aria-label="Breadcrumb" className={`mb-3 ${className}`}>
      <ol className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400 glass:text-slate-400">
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          return (
            <li key={`${item.label}-${idx}`} className="inline-flex items-center gap-1.5 min-w-0">
              {idx > 0 && (
                <ChevronRightIcon className="h-3.5 w-3.5 opacity-60 shrink-0" aria-hidden="true" />
              )}
              {isLast || (!item.to && !item.onClick) ? (
                <span
                  aria-current={isLast ? 'page' : undefined}
                  className="font-medium text-slate-800 dark:text-slate-200 glass:text-white truncate max-w-[220px] sm:max-w-xs"
                >
                  {item.label}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={(e) => {
                    if (item.onClick) {
                      item.onClick(e);
                    } else if (item.to) {
                      navigate(item.to);
                    }
                  }}
                  className="font-medium text-teal-700 dark:text-sky-400 glass:text-sky-300 hover:underline truncate max-w-[180px]"
                >
                  {item.label}
                </button>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
};

export default Breadcrumbs;
