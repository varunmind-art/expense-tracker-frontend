import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { ChevronDownIcon, MagnifyingGlassIcon, UserCircleIcon } from '@heroicons/react/24/outline';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/client';
import ThemeToggle from '../Common/ThemeToggle';
import { openCommandPalette } from '../../utils/quickAddParser';
import { useScrollDirection } from '../../hooks/useScrollDirection';
import { useViewNavigate } from '../../hooks/useViewNavigate';
import {
  PRIMARY_NAV_LINKS,
  SECONDARY_NAV_LINKS,
  findActiveSecondaryLink,
  isRouteActive,
} from '../../utils/navigation';

function computePopoverCoords(triggerEl, panelWidth, align = 'left') {
  if (!triggerEl || typeof window === 'undefined') return { top: 68, left: 16 };
  const rect = triggerEl.getBoundingClientRect();
  const top = Math.round(rect.bottom + 8);
  const rawLeft = align === 'right' ? rect.right - panelWidth : rect.left;
  const maxLeft = Math.max(12, window.innerWidth - panelWidth - 12);
  const left = Math.round(Math.min(Math.max(12, rawLeft), maxLeft));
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

  // Close open popover on outside click, Escape, or viewport resize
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
    const width = kind === 'more' ? 288 : 192;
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
            {/* Dim & blur page content below the top bar + catch outside clicks */}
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
                className="fixed z-50 w-72 origin-top-left spring-pop glass-surface-elevated border border-gray-200 dark:border-gray-700 glass:border-white/25 p-2 focus:outline-none"
              >
                <div className="grid grid-cols-1 gap-0.5">
                  {SECONDARY_NAV_LINKS.map((link) => {
                    const active = isRouteActive(location.pathname, link.path);
                    return (
                      <a
                        key={link.path}
                        role="menuitem"
                        href={link.path}
                        onClick={(e) => handleNav(e, link.path)}
                        aria-current={active ? 'page' : undefined}
                        className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left transition-colors duration-150 ${
                          active
                            ? 'bg-blue-50 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 glass:bg-white/15 glass:text-white'
                            : 'text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700/80 glass:text-glass-on-surface glass:hover:bg-white/15 glass:hover:text-white'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium leading-snug">{link.name}</div>
                          <div className="text-xs text-gray-500 dark:text-gray-400 glass:text-glass-on-surface-variant truncate">
                            {link.description}
                          </div>
                        </div>
                        {link.path === '/pending' && pendingCount > 0 && (
                          <span className="shrink-0 px-2 py-0.5 text-xs font-semibold rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200 glass:bg-amber-400/20 glass:text-amber-200 tabular-nums">
                            {pendingCount}
                          </span>
                        )}
                      </a>
                    );
                  })}
                </div>
              </div>
            )}

            {openMenu === 'user' && (
              <div
                ref={popoverRef}
                role="menu"
                aria-label="Account menu"
                style={{ top: `${menuPos.top}px`, left: `${menuPos.left}px` }}
                className="fixed z-50 w-48 origin-top-right spring-pop glass-surface-elevated border border-gray-200 dark:border-gray-700 glass:border-white/25 py-1.5 overflow-hidden focus:outline-none"
              >
                <a
                  role="menuitem"
                  href="/settings"
                  onClick={(e) => handleNav(e, '/settings')}
                  className="block w-full text-left px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 glass:text-white glass:hover:bg-white/15 transition-colors"
                >
                  Settings
                </a>
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleLogout}
                  className="block w-full text-left px-4 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-gray-100 dark:hover:bg-gray-700 glass:text-glass-error glass:hover:bg-white/15 transition-colors"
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
              className="text-lg sm:text-xl font-bold tracking-tight text-blue-600 dark:text-blue-400 glass:text-white glass-text-shadow shrink-0"
            >
              💰 Expense Tracker
            </a>

            {/* Desktop: 5 primary links + portaled frosted More popover for the remaining 6 routes */}
            <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-1 xl:gap-1.5">
              {PRIMARY_NAV_LINKS.map((link) => {
                const active = isRouteActive(location.pathname, link.path);
                return (
                  <a
                    key={link.path}
                    href={link.path}
                    onClick={(e) => handleNav(e, link.path)}
                    aria-current={active ? 'page' : undefined}
                    className={`px-3 py-1.5 rounded-full text-sm transition-colors duration-150 ${
                      active
                        ? 'text-blue-600 dark:text-blue-400 font-semibold bg-blue-50 dark:bg-blue-900/30 glass:bg-white/15 glass:text-white glass:border glass:border-white/20 glass:shadow-sm'
                        : 'text-gray-700 dark:text-gray-300 font-medium hover:text-blue-600 dark:hover:text-blue-400 hover:bg-gray-100/80 dark:hover:bg-gray-700/60 glass:text-white/80 glass:hover:text-white glass:hover:bg-white/10'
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
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-colors duration-150 ${
                  activeSecondary || openMenu === 'more'
                    ? 'text-blue-600 dark:text-blue-400 font-semibold bg-blue-50 dark:bg-blue-900/30 glass:bg-white/15 glass:text-white glass:border glass:border-white/20 glass:shadow-sm'
                    : 'text-gray-700 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-gray-100/80 dark:hover:bg-gray-700/60 glass:text-white/80 glass:hover:text-white glass:hover:bg-white/10'
                }`}
              >
                <span>{activeSecondary ? `More · ${activeSecondary.name}` : 'More'}</span>
                {pendingCount > 0 && !activeSecondary && (
                  <span
                    className="h-2 w-2 rounded-full bg-amber-500 glass:bg-amber-300"
                    title={`${pendingCount} pending import${pendingCount === 1 ? '' : 's'}`}
                  />
                )}
                <ChevronDownIcon
                  className={`h-4 w-4 opacity-75 transition-transform duration-150 ${
                    openMenu === 'more' ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
            </nav>

            <div className="flex items-center space-x-2 sm:space-x-3 shrink-0">
              <button
                type="button"
                onClick={openCommandPalette}
                title="Command palette & quick add (⌘K)"
                aria-label="Open command palette"
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium text-gray-600 dark:text-gray-300 bg-gray-100/90 hover:bg-gray-200/80 dark:bg-gray-700/80 dark:hover:bg-gray-700 glass:bg-white/10 glass:text-white/80 glass:border glass:border-white/20 glass:hover:bg-white/20 glass:hover:text-white transition-colors"
              >
                <MagnifyingGlassIcon className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden 2xl:inline">Quick add</span>
                <kbd className="text-[10px] opacity-75 font-sans">⌘K</kbd>
              </button>
              <ThemeToggle />
              <button
                ref={userBtnRef}
                type="button"
                aria-haspopup="menu"
                aria-expanded={openMenu === 'user'}
                onClick={() => toggleMenu('user')}
                className="touch-target flex items-center space-x-1.5 text-gray-700 dark:text-gray-300 hover:text-blue-600 glass:text-white/85 glass:hover:text-white transition-colors duration-150 rounded-full px-1"
              >
                <UserCircleIcon className="h-7 w-7 sm:h-8 sm:w-8" />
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
