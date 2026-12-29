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
  { name: 'Copilot', path: '/copilot', group: 'Planning & Wealth', description: 'Ask Your Money & loan what-if simulator' },
  { name: 'Net Worth', path: '/net-worth', group: 'Planning & Wealth', description: 'Assets, MF/EPF/FD & CAMS CAS import' },
  { name: 'Goals', path: '/goals', group: 'Planning & Wealth', description: 'Sinking funds & savings targets' },
  { name: 'Bill Calendar', path: '/bills', group: 'Tracking & Automation', description: 'Upcoming EMIs, card bills & subscription radar' },
  { name: 'Auto-Rules', path: '/rules', group: 'Tracking & Automation', description: 'Smart categorization rules & merchant defaults' },
  { name: 'Income', path: '/income', group: 'Tracking & Automation', description: 'Salary, dividends & monthly inflows' },
  { name: 'Recurring', path: '/recurring', group: 'Tracking & Automation', description: 'Automated SIPs, rent & subscriptions' },
  { name: 'Merchants', path: '/merchants', group: 'Workspace', description: 'Brand spend, aliases & frequency' },
  { name: 'Categories', path: '/categories', group: 'Workspace', description: 'Expense & savings categories' },
  { name: 'Pending', path: '/pending', group: 'Workspace', description: 'Review Gmail receipt imports' },
  { name: 'Settings', path: '/settings', group: 'Workspace', description: 'Theme, Gmail, password & backups' },
]);

export const MOBILE_SHEET_LINKS = Object.freeze([
  { name: 'Accounts', path: '/accounts', group: 'Core Ledgers', description: 'Bank accounts & credit card statements' },
  { name: 'Budgets', path: '/budgets', group: 'Core Ledgers', description: 'Monthly & weekly category caps' },
  ...SECONDARY_NAV_LINKS,
]);

export function groupNavLinks(links) {
  const groups = [];
  const byName = new Map();
  for (const link of links) {
    const label = link.group || 'More';
    if (!byName.has(label)) {
      const entry = { group: label, items: [] };
      byName.set(label, entry);
      groups.push(entry);
    }
    byName.get(label).items.push(link);
  }
  return groups;
}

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
