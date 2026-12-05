import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import ThemeToggle from '../Common/ThemeToggle';
import { Menu } from '@headlessui/react';
import { UserCircleIcon, Bars3Icon, XMarkIcon } from '@heroicons/react/24/outline';

const Navbar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navLinks = [
    { name: 'Dashboard', path: '/' },
    { name: 'Expenses', path: '/expenses' },
    { name: 'Accounts', path: '/accounts' },
    { name: 'Income', path: '/income' },
    { name: 'Recurring', path: '/recurring' },
    { name: 'Loans', path: '/loans' },
    { name: 'Merchants', path: '/merchants' },
    { name: 'Budgets', path: '/budgets' },
    { name: 'Categories', path: '/categories' },
    { name: 'Pending', path: '/pending' },
    { name: 'Settings', path: '/settings' },
  ];

  // "/loans/123" must highlight the Loans entry too.
  const isActive = (path) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  return (
    <nav className="glass-navbar">
      <div className="container mx-auto px-4">
        <div className="flex justify-between items-center h-16 gap-3">
          <Link
            to="/"
            className="text-lg xl:text-xl font-bold text-blue-600 dark:text-blue-400 glass:text-white glass-text-shadow shrink-0"
          >
            💰 Expense Tracker
          </Link>
          <div className="hidden lg:flex items-center space-x-1 xl:space-x-2">
            {navLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                className={`px-2.5 py-1.5 rounded-full text-sm transition ${
                  isActive(link.path)
                    ? 'text-blue-600 dark:text-blue-400 font-medium glass:bg-white/15 glass:text-white glass:border glass:border-white/20 glass:shadow-sm'
                    : 'text-gray-700 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 glass:text-white/75 glass:hover:text-white glass:hover:bg-white/10'
                }`}
              >
                {link.name}
              </Link>
            ))}
          </div>
          <div className="flex items-center space-x-2 sm:space-x-3 shrink-0">
            <ThemeToggle />
            <Menu as="div" className="relative">
              <Menu.Button className="flex items-center space-x-1.5 text-gray-700 dark:text-gray-300 hover:text-blue-600 glass:text-white/85 glass:hover:text-white transition">
                <UserCircleIcon className="h-7 w-7 sm:h-8 sm:w-8" />
                <span className="hidden xl:inline text-sm font-medium">{user?.name || 'User'}</span>
              </Menu.Button>
              <Menu.Items className="absolute right-0 mt-2 w-48 glass-surface-elevated border dark:border-gray-700 glass:border-white/20 py-1.5 overflow-hidden">
                <Menu.Item>
                  {({ active }) => (
                    <button
                      onClick={handleLogout}
                      className={`${
                        active ? 'bg-gray-100 dark:bg-gray-700 glass:bg-white/15' : ''
                      } block w-full text-left px-4 py-2 text-sm text-gray-700 dark:text-gray-300 glass:text-white transition`}
                    >
                      Logout
                    </button>
                  )}
                </Menu.Item>
              </Menu.Items>
            </Menu>
            <button
              type="button"
              onClick={() => setMobileOpen((open) => !open)}
              className="lg:hidden text-gray-700 dark:text-gray-300 hover:text-blue-600 glass:text-white/85 glass:hover:text-white transition"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <XMarkIcon className="h-7 w-7" /> : <Bars3Icon className="h-7 w-7" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile navigation: without this the links are simply unreachable on a
          small screen, because the desktop row is hidden below the lg breakpoint. */}
      {mobileOpen && (
        <div className="lg:hidden border-t dark:border-gray-700 bg-white dark:bg-gray-800 glass:bg-[#131b2e]/90 glass:backdrop-blur-2xl glass:border-white/15">
          <div className="container mx-auto px-4 py-2 space-y-1">
            {navLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                onClick={() => setMobileOpen(false)}
                className={`block px-3 py-2.5 rounded-xl transition ${
                  isActive(link.path)
                    ? 'text-blue-600 dark:text-blue-400 font-medium bg-blue-50 dark:bg-gray-700 glass:bg-white/15 glass:text-white glass:border glass:border-white/20'
                    : 'text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 glass:text-white/80 glass:hover:bg-white/10 glass:hover:text-white'
                }`}
              >
                {link.name}
              </Link>
            ))}
          </div>
        </div>
      )}
    </nav>
  );
};

export default Navbar;
