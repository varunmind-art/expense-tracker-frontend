import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react';
import { XMarkIcon } from '@heroicons/react/24/outline';

/**
 * Accessible Slide-Over Drawer built on @headlessui/react Dialog.
 * Slides in from the right on tablet/desktop (`sm+`) and adapts cleanly into
 * a Bottom Sheet on mobile phones (`< sm`).
 */
const SlideOverDrawer = ({
  isOpen,
  onClose,
  title,
  subtitle,
  ariaLabel,
  maxWidthClass = 'sm:max-w-md',
  children,
}) => (
  <Dialog open={Boolean(isOpen)} onClose={onClose} className="relative z-50">
    <div className="fixed inset-0 glass-scrim fade-scrim" aria-hidden="true" />
    <div className="fixed inset-0 flex items-end sm:items-stretch sm:justify-end">
      <DialogPanel
        aria-label={ariaLabel}
        className={`w-full ${maxWidthClass} glass-drawer spring-sheet-up sm:spring-drawer-right rounded-t-2xl sm:rounded-none max-h-[88vh] sm:max-h-none sm:h-full flex flex-col overflow-hidden`}
      >
        <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0" aria-hidden="true">
          <span className="h-1 w-10 rounded-full bg-slate-300 dark:bg-slate-600 glass:bg-white/25" />
        </div>

        <div className="sticky top-0 glass-drawer-header z-10 px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <DialogTitle className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white glass:text-white glass-text-shadow truncate">
              {title}
            </DialogTitle>
            {subtitle && (
              <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400 truncate mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="touch-target inline-flex items-center justify-center rounded-lg p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-700 glass:text-slate-300 glass:hover:text-white glass:hover:bg-white/10 shrink-0"
          >
            <XMarkIcon className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-y-auto flex-1">{children}</div>
      </DialogPanel>
    </div>
  </Dialog>
);

export default SlideOverDrawer;
