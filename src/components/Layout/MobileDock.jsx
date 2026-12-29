import { useMemo, useState } from 'react';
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
  groupNavLinks,
  findActiveMobileSheetLink,
  isRouteActive,
} from '../../utils/navigation';

const MobileDock = () => {
  const location = useLocation();
  const navigate = useViewNavigate();
  const [sheetOpen, setSheetOpen] = useState(false);
  const hideOnScroll = useScrollDirection({ threshold: 72, disabled: sheetOpen });

  const groupedLinks = useMemo(() => groupNavLinks(MOBILE_SHEET_LINKS), []);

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
              className="w-full glass-surface-elevated spring-sheet-up rounded-b-none rounded-t-2xl p-6 pb-8 max-h-[82vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-6">
                <h2 className="section-title text-slate-900 dark:text-white glass:text-white">
                  Explore
                </h2>
                <button
                  type="button"
                  onClick={() => setSheetOpen(false)}
                  aria-label="Close navigation sheet"
                  className="touch-target inline-flex items-center justify-center rounded-lg p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-700 glass:text-slate-300 glass:hover:text-white glass:hover:bg-white/10"
                >
                  <XMarkIcon className="h-5 w-5" />
                </button>
              </div>
              <div className="space-y-6">
                {groupedLinks.map((section) => (
                  <div key={section.group}>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 glass:text-slate-400 mb-2">
                      {section.group}
                    </p>
                    <div className="pl-3 border-l border-slate-200 dark:border-slate-700 glass:border-white/15 grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {section.items.map((link) => {
                        const active = isRouteActive(location.pathname, link.path);
                        return (
                          <button
                            key={link.path}
                            type="button"
                            onClick={() => goTo(link.path)}
                            className={`touch-target text-left p-3 rounded-lg transition-colors ${
                              active
                                ? 'bg-teal-50 text-teal-800 dark:bg-teal-900/35 dark:text-teal-200 glass:bg-white/15 glass:text-white'
                                : 'bg-slate-50 text-slate-800 hover:bg-slate-100 dark:bg-slate-800/80 dark:text-slate-100 dark:hover:bg-slate-700 glass:bg-white/[0.06] glass:text-slate-200 glass:hover:bg-white/12'
                            }`}
                          >
                            <div className="text-sm font-medium">{link.name}</div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400 mt-0.5 line-clamp-1">
                              {link.description}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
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
        <div className="glass-dock p-2 flex items-center justify-around max-w-md mx-auto gap-1">
          {dockItems.map((item) => {
            const Icon = item.icon;
            if (item.isAction) {
              return (
                <button
                  key={item.name}
                  type="button"
                  onClick={handleQuickAdd}
                  aria-label="Quick add expense or savings"
                  className="touch-target inline-flex items-center justify-center h-11 w-12 rounded-lg glass-btn-primary"
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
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
                className={`touch-target flex flex-col items-center justify-center px-3 py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
                  active
                    ? 'text-teal-700 bg-teal-50 dark:text-teal-300 dark:bg-teal-900/35 glass:text-white glass:bg-white/15'
                    : 'text-slate-600 dark:text-slate-400 glass:text-slate-300 glass:hover:text-white'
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
