import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { ChevronDownIcon, MagnifyingGlassIcon, UserCircleIcon } from '@heroicons/react/24/outline';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/client';
import ThemeToggle from '../Common/ThemeToggle';
import BrandMark from '../Common/BrandMark';
import { openCommandPalette } from '../../utils/quickAddParser';
import { useScrollDirection } from '../../hooks/useScrollDirection';
import { useViewNavigate } from '../../hooks/useViewNavigate';
import { computeFloatingPosition } from '../../utils/popoverPosition';
import {
  PRIMARY_NAV_LINKS,
  SECONDARY_NAV_LINKS,
  groupNavLinks,
  findActiveSecondaryLink,
  isRouteActive,
} from '../../utils/navigation';

function computePopoverCoords(triggerEl, panelWidth, align = 'left') {
  if (!triggerEl || typeof window === 'undefined') return { top: 68, left: 16 };
  const { top, left } = computeFloatingPosition({
    triggerRect: triggerEl.getBoundingClientRect(),
    panelWidth,
    panelHeight: 460,
    align,
    offset: 8,
    margin: 12,
  });
  return { top, left };
}

const Navbar = () => {
  const { user, logout } = useAuth();
  const navigate = useViewNavigate();
  const location = useLocation();
  const [pendingCount, setPendingCount] = useState(0);
  const [openMenu, setOpenMenu] = useState(null); // null | 'more' | 'user'
  const [menuPos, setMenuPos] = useState({ top: 68, left: 16 });
  const moreBtnRef = useRef(null);
  const userBtnRef = useRef(null);
  const popoverRef = useRef(null);
  const hideOnScroll = useScrollDirection({ threshold: 72, disabled: Boolean(openMenu) });

  const groupedSecondaryLinks = useMemo(() => groupNavLinks(SECONDARY_NAV_LINKS), []);

  const closeMenu = useCallback(() => {
    setOpenMenu(null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    api
      .get('/pending')
      .then((res) => {
        if (!cancelled && Array.isArray(res.data)) {
          setPendingCount(res.data.length);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [location.pathname]);

  useEffect(() => {
    if (!openMenu) return undefined;

    const onPointerDown = (event) => {
      const target = event.target;
      if (popoverRef.current?.contains(target)) return;
      if (moreBtnRef.current?.contains(target) || userBtnRef.current?.contains(target)) return;
      setOpenMenu(null);
    };

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        const trigger = openMenu === 'more' ? moreBtnRef.current : userBtnRef.current;
        setOpenMenu(null);
        trigger?.focus();
      }
    };

    const onResize = () => setOpenMenu(null);

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
    };
  }, [openMenu]);

  const toggleMenu = (kind) => {
    if (openMenu === kind) {
      setOpenMenu(null);
      return;
    }
    const trigger = kind === 'more' ? moreBtnRef.current : userBtnRef.current;
    const width = kind === 'more' ? 320 : 208;
    const align = kind === 'more' ? 'left' : 'right';
    setMenuPos(computePopoverCoords(trigger, width, align));
    setOpenMenu(kind);
  };

  const handleNav = (event, path) => {
    event.preventDefault();
    setOpenMenu(null);
    if (location.pathname === path) return;
    navigate(path);
  };

  const handleLogout = () => {
    setOpenMenu(null);
    logout();
    navigate('/login', { focusHeading: false });
  };

  const activeSecondary = findActiveSecondaryLink(location.pathname);

  const menuPortal =
    openMenu && typeof document !== 'undefined'
      ? createPortal(
          <>
            <div
              className="fixed top-16 inset-x-0 bottom-0 z-40 glass-popover-scrim fade-scrim"
              aria-hidden="true"
              onClick={closeMenu}
            />

            {openMenu === 'more' && (
              <div
                ref={popoverRef}
                role="menu"
                aria-label="More destinations"
                style={{ top: `${menuPos.top}px`, left: `${menuPos.left}px` }}
                className="fixed z-50 w-80 max-h-[84vh] overflow-y-auto origin-top-left spring-pop glass-surface-elevated p-2 focus:outline-none"
              >
                <div className="space-y-2 p-1">
                  {groupedSecondaryLinks.map((section) => (
                    <div key={section.group}>
                      <p className="px-2 pb-1 text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 glass:text-slate-400">
                        {section.group}
                      </p>
                      <div className="ml-2 pl-2 border-l border-slate-200 dark:border-slate-700 glass:border-white/15 space-y-0.5">
                        {section.items.map((link) => {
                          const active = isRouteActive(location.pathname, link.path);
                          return (
                            <a
                              key={link.path}
                              role="menuitem"
                              href={link.path}
                              onClick={(e) => handleNav(e, link.path)}
                              aria-current={active ? 'page' : undefined}
                              className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left transition-colors duration-150 ${
                                active
                                  ? 'bg-teal-50 text-teal-800 dark:bg-teal-900/35 dark:text-teal-200 glass:bg-white/15 glass:text-white'
                                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70 glass:text-slate-200 glass:hover:bg-white/10 glass:hover:text-white'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="text-sm font-medium leading-tight">{link.name}</div>
                                <div className="text-xs text-slate-500 dark:text-slate-400 glass:text-slate-400 truncate mt-0.5">
                                  {link.description}
                                </div>
                              </div>
                              {link.path === '/pending' && pendingCount > 0 && (
                                <span className="shrink-0 px-2 py-0.5 text-xs font-medium rounded-md bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200 glass:bg-amber-400/20 glass:text-amber-200 tabular-nums">
                                  {pendingCount}
                                </span>
                              )}
                            </a>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {openMenu === 'user' && (
              <div
                ref={popoverRef}
                role="menu"
                aria-label="Account menu"
                style={{ top: `${menuPos.top}px`, left: `${menuPos.left}px` }}
                className="fixed z-50 w-52 origin-top-right spring-pop glass-surface-elevated p-2 overflow-hidden focus:outline-none"
              >
                {user?.email && (
                  <div className="px-3 py-2 mb-1 border-b border-slate-200 dark:border-slate-700 glass:border-white/10">
                    <p className="text-xs font-medium text-slate-900 dark:text-white truncate">
                      {user?.name || 'Account'}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {user.email}
                    </p>
                  </div>
                )}
                <a
                  role="menuitem"
                  href="/settings"
                  onClick={(e) => handleNav(e, '/settings')}
                  className="block w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 glass:text-white glass:hover:bg-white/10 transition-colors"
                >
                  Settings
                </a>
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleLogout}
                  className="block w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 glass:text-rose-300 glass:hover:bg-rose-500/15 transition-colors"
                >
                  Logout
                </button>
              </div>
            )}
          </>,
          document.body
        )
      : null;

  return (
    <>
      <header className={`glass-navbar ${hideOnScroll ? 'chrome-hidden-top' : ''}`}>
        <div className="container mx-auto px-4 sm:px-6">
          <div className="flex justify-between items-center h-16 gap-3">
            <a
              href="/"
              onClick={(e) => handleNav(e, '/')}
              className="inline-flex items-center gap-2 text-base sm:text-lg font-semibold tracking-tight text-slate-900 dark:text-white glass:text-white shrink-0"
            >
              <BrandMark className="h-7 w-7 shrink-0" />
              <span>Expense Tracker</span>
            </a>

            {/* Desktop: 5 primary links + grouped, indented More popover */}
            <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-1">
              {PRIMARY_NAV_LINKS.map((link) => {
                const active = isRouteActive(location.pathname, link.path);
                return (
                  <a
                    key={link.path}
                    href={link.path}
                    onClick={(e) => handleNav(e, link.path)}
                    aria-current={active ? 'page' : undefined}
                    className={`px-3 py-2 rounded-lg text-sm transition-colors duration-150 ${
                      active
                        ? 'text-teal-800 dark:text-teal-200 font-semibold bg-teal-50 dark:bg-teal-900/35 glass:bg-white/15 glass:text-white'
                        : 'text-slate-600 dark:text-slate-300 font-medium hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 glass:text-slate-300 glass:hover:text-white glass:hover:bg-white/10'
                    }`}
                  >
                    {link.name}
                  </a>
                );
              })}

              <button
                ref={moreBtnRef}
                type="button"
                aria-haspopup="menu"
                aria-expanded={openMenu === 'more'}
                onClick={() => toggleMenu('more')}
                className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm whitespace-nowrap shrink-0 transition-colors duration-150 ${
                  activeSecondary || openMenu === 'more'
                    ? 'text-teal-800 dark:text-teal-200 font-semibold bg-teal-50 dark:bg-teal-900/35 glass:bg-white/15 glass:text-white'
                    : 'text-slate-600 dark:text-slate-300 font-medium hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 glass:text-slate-300 glass:hover:text-white glass:hover:bg-white/10'
                }`}
              >
                <span>{activeSecondary ? `More · ${activeSecondary.name}` : 'More'}</span>
                {pendingCount > 0 && !activeSecondary && (
                  <span
                    className="px-1.5 py-0.5 rounded-md text-[11px] font-medium bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200 glass:bg-amber-400/20 glass:text-amber-200 tabular-nums"
                    title={`${pendingCount} pending import${pendingCount === 1 ? '' : 's'}`}
                  >
                    {pendingCount}
                  </span>
                )}
                <ChevronDownIcon
                  className={`h-4 w-4 opacity-75 transition-transform duration-150 ${
                    openMenu === 'more' ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
            </nav>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <button
                type="button"
                onClick={openCommandPalette}
                title="Command palette & quick add (⌘K)"
                aria-label="Open command palette"
                className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 glass:bg-white/[0.06] glass:text-slate-200 glass:border-white/15 glass:hover:bg-white/12 glass:hover:text-white transition-colors"
              >
                <MagnifyingGlassIcon className="h-4 w-4" aria-hidden="true" />
                <span className="hidden 2xl:inline">Quick add</span>
                <kbd className="text-[11px] opacity-75 font-sans">⌘K</kbd>
              </button>
              <ThemeToggle />
              <button
                ref={userBtnRef}
                type="button"
                aria-haspopup="menu"
                aria-expanded={openMenu === 'user'}
                onClick={() => toggleMenu('user')}
                className="touch-target inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white glass:text-slate-200 glass:hover:text-white transition-colors duration-150 rounded-lg px-2 py-1 hover:bg-slate-100 dark:hover:bg-slate-800 glass:hover:bg-white/10"
              >
                <UserCircleIcon className="h-6 w-6" aria-hidden="true" />
                <span className="hidden xl:inline text-sm font-medium">{user?.name || 'User'}</span>
              </button>
            </div>
          </div>
        </div>
      </header>
      {menuPortal}
    </>
  );
};

export default Navbar;
