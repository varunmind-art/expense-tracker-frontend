import { Menu, MenuButton, MenuItem, MenuItems } from '@headlessui/react';
import { ChevronDownIcon } from '@heroicons/react/24/outline';

/**
 * Split Button: one primary click action paired with a portaled dropdown of secondary actions.
 * Uses consistent 8px (`rounded-lg`) outer radius per GEMINI.md Rules 1 & 4.
 */
const SplitButton = ({
  label,
  icon: PrimaryIcon,
  onClick,
  disabled = false,
  items = [],
  menuAriaLabel = 'More options',
  className = '',
}) => {
  const visibleItems = items.filter((item) => item && !item.hidden);

  return (
    <div className={`inline-flex items-stretch rounded-lg shadow-sm ${className}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={onClick}
        className={`touch-target inline-flex items-center gap-2 px-4 py-2 text-sm glass-btn-primary disabled:opacity-50 ${
          visibleItems.length > 0 ? '!rounded-r-none' : ''
        }`}
      >
        {PrimaryIcon && <PrimaryIcon className="h-4 w-4 shrink-0" aria-hidden="true" />}
        <span className="whitespace-nowrap">{label}</span>
      </button>

      {visibleItems.length > 0 && (
        <Menu as="div" className="relative inline-flex">
          <MenuButton
            aria-label={menuAriaLabel}
            className="touch-target inline-flex items-center justify-center px-2.5 py-2 glass-btn-primary !rounded-l-none border-l border-white/20 dark:border-teal-400/30 glass:border-slate-900/20"
          >
            <ChevronDownIcon className="h-4 w-4" aria-hidden="true" />
          </MenuButton>

          <MenuItems
            anchor={{ to: 'bottom end', gap: 6, padding: 12 }}
            className="z-[70] w-56 glass-surface-elevated spring-pop p-1.5 focus:outline-none"
          >
            {visibleItems.map((item, idx) => {
              const Icon = item.icon;
              const isDanger = item.variant === 'danger';
              const showDivider = Boolean(item.dividerBefore && idx > 0);
              return (
                <div key={item.id || item.label}>
                  {showDivider && (
                    <div
                      role="separator"
                      className="my-1 border-t border-slate-200/80 dark:border-slate-700 glass:border-white/10"
                    />
                  )}
                  <MenuItem disabled={item.disabled}>
                    <button
                      type="button"
                      onClick={item.onClick}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-sm font-medium text-left transition-colors disabled:opacity-40 ${
                        isDanger
                          ? 'text-rose-600 dark:text-rose-400 glass:text-rose-300 data-[focus]:bg-rose-50 dark:data-[focus]:bg-rose-950/50 glass:data-[focus]:bg-rose-500/15'
                          : 'text-slate-700 dark:text-slate-200 glass:text-slate-200 data-[focus]:bg-slate-100 dark:data-[focus]:bg-slate-700/70 glass:data-[focus]:bg-white/10 glass:data-[focus]:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        {Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />}
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.shortcut && (
                        <kbd className="text-[11px] font-sans opacity-65 shrink-0">
                          {item.shortcut}
                        </kbd>
                      )}
                    </button>
                  </MenuItem>
                </div>
              );
            })}
          </MenuItems>
        </Menu>
      )}
    </div>
  );
};

export default SplitButton;
