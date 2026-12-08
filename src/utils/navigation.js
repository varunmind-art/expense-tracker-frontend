/**
 * Single source of truth for primary desktop navigation, secondary "More"
 * routes, and mobile bottom dock structure.
 */

export const PRIMARY_NAV_LINKS = Object.freeze([
  { name: 'Dashboard', path: '/' },
  { name: 'Expenses', path: '/expenses' },
  { name: 'Accounts', path: '/accounts' },
  { name: 'Loans', path: '/loans' },
  { name: 'Budgets', path: '/budgets' },
]);

export const SECONDARY_NAV_LINKS = Object.freeze([
  { name: 'Copilot', path: '/copilot', description: 'Ask Your Money & loan what-if simulator' },
  { name: 'Net Worth', path: '/net-worth', description: 'Assets, MF/EPF/FD & CAMS CAS import' },
  { name: 'Goals', path: '/goals', description: 'Sinking funds & savings targets' },
  { name: 'Bill Calendar', path: '/bills', description: 'Upcoming EMIs, card bills & subscription radar' },
  { name: 'Auto-Rules', path: '/rules', description: 'Smart categorization rules & merchant defaults' },
  { name: 'Income', path: '/income', description: 'Salary, dividends & monthly inflows' },
  { name: 'Recurring', path: '/recurring', description: 'Automated SIPs, rent & subscriptions' },
  { name: 'Merchants', path: '/merchants', description: 'Brand spend, aliases & frequency' },
  { name: 'Categories', path: '/categories', description: 'Expense & savings categories' },
  { name: 'Pending', path: '/pending', description: 'Review Gmail receipt imports' },
  { name: 'Settings', path: '/settings', description: 'Theme, Gmail, password & backups' },
]);

export const MOBILE_SHEET_LINKS = Object.freeze([
  { name: 'Accounts', path: '/accounts', description: 'Bank accounts & credit card statements' },
  { name: 'Budgets', path: '/budgets', description: 'Monthly & weekly category caps' },
  ...SECONDARY_NAV_LINKS,
]);

export function isRouteActive(pathname, linkPath) {
  if (!pathname) return false;
  return linkPath === '/' ? pathname === '/' : pathname.startsWith(linkPath);
}

export function findActiveSecondaryLink(pathname) {
  return SECONDARY_NAV_LINKS.find((link) => isRouteActive(pathname, link.path)) || null;
}

export function findActiveMobileSheetLink(pathname) {
  return MOBILE_SHEET_LINKS.find((link) => isRouteActive(pathname, link.path)) || null;
}
