import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import {
  HomeIcon,
  BanknotesIcon,
  PlusIcon,
  BuildingLibraryIcon,
  Squares2X2Icon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { useScrollDirection } from '../../hooks/useScrollDirection';
import { useViewNavigate } from '../../hooks/useViewNavigate';
import {
  MOBILE_SHEET_LINKS,
  findActiveMobileSheetLink,
  isRouteActive,
} from '../../utils/navigation';

const MobileDock = () => {
  const location = useLocation();
  const navigate = useViewNavigate();
  const [sheetOpen, setSheetOpen] = useState(false);
  const hideOnScroll = useScrollDirection({ threshold: 72, disabled: sheetOpen });

  const goTo = (path) => {
    setSheetOpen(false);
    if (location.pathname === path) return;
    navigate(path);
  };

  const handleQuickAdd = () => {
    setSheetOpen(false);
    navigate('/expenses?new=1', { focusHeading: false });
  };

  const activeSheetLink = findActiveMobileSheetLink(location.pathname);

  const dockItems = [
    { name: 'Home', path: '/', icon: HomeIcon },
    { name: 'Expenses', path: '/expenses', icon: BanknotesIcon },
    { name: 'Add', path: '__ADD__', icon: PlusIcon, isAction: true },
    { name: 'Loans', path: '/loans', icon: BuildingLibraryIcon },
    { name: 'More', path: '__MORE__', icon: Squares2X2Icon, isMore: true },
  ];

  const sheetPortal =
    sheetOpen && typeof document !== 'undefined'
      ? createPortal(
          <div
            className="lg:hidden fixed inset-0 z-50 glass-scrim fade-scrim flex items-end"
            onClick={() => setSheetOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="More destinations"
              className="w-full glass-surface-elevated spring-sheet-up rounded-b-none rounded-t-3xl p-5 pb-8 max-h-[82vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-gray-800 dark:text-white glass:text-white">
                  Explore
                </h2>
                <button
                  type="button"
                  onClick={() => setSheetOpen(false)}
                  aria-label="Close navigation sheet"
                  className="touch-target inline-flex items-center justify-center rounded-full text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-white glass:text-white/80 glass:hover:text-white glass:hover:bg-white/10"
                >
                  <XMarkIcon className="h-6 w-6" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {MOBILE_SHEET_LINKS.map((link) => {
                  const active = isRouteActive(location.pathname, link.path);
                  return (
                    <button
                      key={link.path}
                      type="button"
                      onClick={() => goTo(link.path)}
                      className={`touch-target text-left p-3.5 rounded-2xl border transition-colors ${
                        active
                          ? 'bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-900/40 dark:border-blue-700 dark:text-blue-200 glass:bg-white/20 glass:border-white/30 glass:text-white'
                          : 'bg-gray-50 border-gray-200/80 text-gray-800 hover:bg-gray-100 dark:bg-gray-700/60 dark:border-gray-600 dark:text-gray-100 glass:bg-white/[0.08] glass:border-white/15 glass:text-glass-on-surface glass:hover:bg-white/15'
                      }`}
                    >
                      <div className="text-sm font-semibold">{link.name}</div>
                      <div className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant mt-0.5 line-clamp-2">
                        {link.description}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <nav
        aria-label="Mobile quick navigation"
        className={`lg:hidden fixed bottom-3 inset-x-3 z-40 chrome-dock-wrap ${
          hideOnScroll ? 'chrome-hidden-bottom' : ''
        }`}
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <div className="glass-dock rounded-2xl px-2 py-1.5 flex items-center justify-around max-w-md mx-auto">
          {dockItems.map((item) => {
            const Icon = item.icon;
            if (item.isAction) {
              return (
                <button
                  key={item.name}
                  type="button"
                  onClick={handleQuickAdd}
                  aria-label="Quick add expense or savings"
                  className="touch-target inline-flex items-center justify-center h-11 w-12 rounded-2xl glass-btn-primary shadow-md"
                >
                  <Icon className="h-5 w-5 stroke-[2.2]" aria-hidden="true" />
                </button>
              );
            }

            const active = item.isMore
              ? sheetOpen || Boolean(activeSheetLink)
              : isRouteActive(location.pathname, item.path);

            return (
              <button
                key={item.name}
                type="button"
                onClick={() => (item.isMore ? setSheetOpen((open) => !open) : goTo(item.path))}
                aria-current={!item.isMore && active ? 'page' : undefined}
                aria-expanded={item.isMore ? sheetOpen : undefined}
                className={`touch-target flex flex-col items-center justify-center px-2.5 py-1 rounded-xl text-[11px] font-medium transition-colors ${
                  active
                    ? 'text-blue-600 dark:text-blue-400 glass:text-white glass:bg-white/15'
                    : 'text-gray-600 dark:text-gray-400 glass:text-white/70 glass:hover:text-white'
                }`}
              >
                <Icon className="h-5 w-5 mb-0.5" aria-hidden="true" />
                <span>{item.name}</span>
              </button>
            );
          })}
        </div>
      </nav>
      {sheetPortal}
    </>
  );
};

export default MobileDock;
