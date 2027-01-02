import { Menu, MenuButton, MenuItem, MenuItems } from '@headlessui/react';
import { EllipsisVerticalIcon } from '@heroicons/react/24/outline';

/**
 * Portaled three-dot Kebab Menu (`@headlessui/react` Menu) that never clips
 * inside `overflow-x-auto` tables or `overflow-hidden` cards.
 */
const KebabMenu = ({
  items = [],
  ariaLabel = 'More actions',
  buttonClassName = '',
  align = 'bottom end',
}) => {
  const visibleItems = items.filter((item) => item && !item.hidden);
  if (visibleItems.length === 0) return null;

  return (
    <Menu as="div" className="relative inline-flex">
      <MenuButton
        aria-label={ariaLabel}
        onClick={(e) => e.stopPropagation()}
        className={`touch-target inline-flex items-center justify-center rounded-lg p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-700/70 glass:text-slate-300 glass:hover:text-white glass:hover:bg-white/10 transition-colors ${buttonClassName}`}
      >
        <EllipsisVerticalIcon className="h-5 w-5" aria-hidden="true" />
      </MenuButton>

      <MenuItems
        anchor={{ to: align, gap: 6, padding: 12 }}
        className="z-[70] w-48 glass-surface-elevated spring-pop p-1.5 focus:outline-none"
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
                  onClick={(e) => {
                    e.stopPropagation();
                    item.onClick?.(e);
                  }}
                  className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-sm font-medium text-left transition-colors disabled:opacity-40 ${
                    isDanger
                      ? 'text-rose-600 dark:text-rose-400 glass:text-rose-300 data-[focus]:bg-rose-50 dark:data-[focus]:bg-rose-950/50 glass:data-[focus]:bg-rose-500/15'
                      : 'text-slate-700 dark:text-slate-200 glass:text-slate-200 data-[focus]:bg-slate-100 dark:data-[focus]:bg-slate-700/70 glass:data-[focus]:bg-white/10 glass:data-[focus]:text-white'
                  }`}
                >
                  {Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />}
                  <span className="truncate">{item.label}</span>
                </button>
              </MenuItem>
            </div>
          );
        })}
      </MenuItems>
    </Menu>
  );
};

export default KebabMenu;
