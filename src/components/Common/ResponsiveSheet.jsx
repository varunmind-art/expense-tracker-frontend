import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react';
import { XMarkIcon } from '@heroicons/react/24/outline';

/**
 * Responsive Sheet / Modal built on @headlessui/react Dialog (full focus trap + Escape).
 * Renders as a Bottom Sheet on mobile phones (`< sm`) with a drag affordance bar,
 * and as a centered elevated Modal on tablet/desktop (`sm+`).
 */
const ResponsiveSheet = ({
  isOpen,
  onClose,
  title,
  subtitle,
  maxWidthClass = 'sm:max-w-md',
  children,
  footer,
}) => (
  <Dialog open={Boolean(isOpen)} onClose={onClose} className="relative z-50">
    <div className="fixed inset-0 glass-scrim fade-scrim" aria-hidden="true" />
    <div className="fixed inset-0 flex items-end sm:items-center justify-center sm:p-4 overflow-y-auto">
      <DialogPanel
        className={`w-full ${maxWidthClass} glass-surface-elevated spring-sheet-up sm:spring-pop rounded-t-2xl rounded-b-none sm:rounded-2xl max-h-[90vh] flex flex-col overflow-hidden`}
      >
        {/* Mobile bottom-sheet drag indicator */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0" aria-hidden="true">
          <span className="h-1 w-10 rounded-full bg-slate-300 dark:bg-slate-600 glass:bg-white/25" />
        </div>

        {title && (
          <div className="px-5 sm:px-6 pt-3 sm:pt-5 pb-3 border-b border-slate-200/80 dark:border-slate-700/80 glass:border-white/10 flex items-start justify-between gap-3 shrink-0">
            <div className="min-w-0">
              <DialogTitle className="text-lg font-semibold text-slate-900 dark:text-white glass:text-white">
                {title}
              </DialogTitle>
              {subtitle && (
                <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400 mt-0.5">
                  {subtitle}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={`Close ${title}`}
              className="touch-target inline-flex items-center justify-center rounded-lg p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-700 glass:text-slate-300 glass:hover:text-white glass:hover:bg-white/10 shrink-0"
            >
              <XMarkIcon className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        )}

        <div className="p-5 sm:p-6 overflow-y-auto flex-1">{children}</div>

        {footer && (
          <div className="px-5 sm:px-6 py-3.5 border-t border-slate-200/80 dark:border-slate-700/80 glass:border-white/10 bg-slate-50/70 dark:bg-slate-900/40 glass:bg-white/[0.03] shrink-0">
            {footer}
          </div>
        )}
      </DialogPanel>
    </div>
  </Dialog>
);

export default ResponsiveSheet;
