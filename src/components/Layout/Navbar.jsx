import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Menu } from '@headlessui/react';
import { ChevronDownIcon, UserCircleIcon } from '@heroicons/react/24/outline';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/client';
import ThemeToggle from '../Common/ThemeToggle';
import { useScrollDirection } from '../../hooks/useScrollDirection';
import { useViewNavigate } from '../../hooks/useViewNavigate';
import {
  PRIMARY_NAV_LINKS,
  SECONDARY_NAV_LINKS,
  findActiveSecondaryLink,
  isRouteActive,
} from '../../utils/navigation';

const Navbar = () => {
  const { user, logout } = useAuth();
  const navigate = useViewNavigate();
  const location = useLocation();
  const [pendingCount, setPendingCount] = useState(0);
  const hideOnScroll = useScrollDirection({ threshold: 72 });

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

  const handleNav = (event, path) => {
    event.preventDefault();
    if (location.pathname === path) return;
    navigate(path);
  };

  const handleLogout = () => {
    logout();
    navigate('/login', { focusHeading: false });
  };

  const activeSecondary = findActiveSecondaryLink(location.pathname);

  return (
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

          {/* Desktop: 5 primary links + frosted More popover for the remaining 6 routes */}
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

            <Menu as="div" className="relative">
              <Menu.Button
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-colors duration-150 ${
                  activeSecondary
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
                <ChevronDownIcon className="h-4 w-4 opacity-75" aria-hidden="true" />
              </Menu.Button>

              <Menu.Items className="absolute left-0 mt-2 w-72 origin-top-left spring-pop glass-surface-elevated border dark:border-gray-700 glass:border-white/20 p-2 z-50 focus:outline-none">
                <div className="grid grid-cols-1 gap-0.5">
                  {SECONDARY_NAV_LINKS.map((link) => {
                    const active = isRouteActive(location.pathname, link.path);
                    return (
                      <Menu.Item key={link.path}>
                        {({ active: hovered }) => (
                          <a
                            href={link.path}
                            onClick={(e) => handleNav(e, link.path)}
                            aria-current={active ? 'page' : undefined}
                            className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left transition-colors duration-150 ${
                              active
                                ? 'bg-blue-50 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 glass:bg-white/15 glass:text-white'
                                : hovered
                                ? 'bg-gray-100 dark:bg-gray-700/80 glass:bg-white/10 text-gray-900 dark:text-white glass:text-white'
                                : 'text-gray-700 dark:text-gray-200 glass:text-glass-on-surface'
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
                        )}
                      </Menu.Item>
                    );
                  })}
                </div>
              </Menu.Items>
            </Menu>
          </nav>

          <div className="flex items-center space-x-2 sm:space-x-3 shrink-0">
            <ThemeToggle />
            <Menu as="div" className="relative">
              <Menu.Button className="touch-target flex items-center space-x-1.5 text-gray-700 dark:text-gray-300 hover:text-blue-600 glass:text-white/85 glass:hover:text-white transition-colors duration-150 rounded-full px-1">
                <UserCircleIcon className="h-7 w-7 sm:h-8 sm:w-8" />
                <span className="hidden xl:inline text-sm font-medium">{user?.name || 'User'}</span>
              </Menu.Button>
              <Menu.Items className="absolute right-0 mt-2 w-48 origin-top-right spring-pop glass-surface-elevated border dark:border-gray-700 glass:border-white/20 py-1.5 overflow-hidden z-50 focus:outline-none">
                <Menu.Item>
                  {({ active }) => (
                    <a
                      href="/settings"
                      onClick={(e) => handleNav(e, '/settings')}
                      className={`${
                        active ? 'bg-gray-100 dark:bg-gray-700 glass:bg-white/15' : ''
                      } block w-full text-left px-4 py-2 text-sm text-gray-700 dark:text-gray-300 glass:text-white transition-colors`}
                    >
                      Settings
                    </a>
                  )}
                </Menu.Item>
                <Menu.Item>
                  {({ active }) => (
                    <button
                      type="button"
                      onClick={handleLogout}
                      className={`${
                        active ? 'bg-gray-100 dark:bg-gray-700 glass:bg-white/15' : ''
                      } block w-full text-left px-4 py-2 text-sm text-red-600 dark:text-red-400 glass:text-glass-error transition-colors`}
                    >
                      Logout
                    </button>
                  )}
                </Menu.Item>
              </Menu.Items>
            </Menu>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Navbar;
