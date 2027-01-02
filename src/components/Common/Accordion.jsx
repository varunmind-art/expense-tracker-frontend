import { Disclosure, DisclosureButton, DisclosurePanel } from '@headlessui/react';
import { ChevronDownIcon } from '@heroicons/react/24/outline';

/**
 * Collapsible Accordion item built on @headlessui/react Disclosure.
 * Uses subtle hairline dividers instead of nested borders (GEMINI.md Rule 19).
 */
export const AccordionItem = ({
  title,
  subtitle,
  badge,
  defaultOpen = false,
  className = '',
  buttonClassName = '',
  panelClassName = '',
  children,
}) => (
  <Disclosure defaultOpen={defaultOpen} as="div" className={className}>
    {({ open }) => (
      <>
        <DisclosureButton
          className={`w-full flex items-center justify-between gap-3 py-3 px-4 text-left transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/60 glass:hover:bg-white/[0.04] ${buttonClassName}`}
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-slate-900 dark:text-white glass:text-white">
                {title}
              </span>
              {badge}
            </div>
            {subtitle && (
              <p className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400 mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
          <ChevronDownIcon
            className={`h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400 glass:text-slate-300 transition-transform duration-200 ${
              open ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </DisclosureButton>
        <DisclosurePanel className={`px-4 pb-4 pt-1 ${panelClassName}`}>
          {children}
        </DisclosurePanel>
      </>
    )}
  </Disclosure>
);

export const AccordionGroup = ({ children, className = '' }) => (
  <div
    className={`glass-surface divide-y divide-slate-200/80 dark:divide-slate-700/80 glass:divide-white/10 overflow-hidden ${className}`}
  >
    {children}
  </div>
);

export default AccordionItem;
