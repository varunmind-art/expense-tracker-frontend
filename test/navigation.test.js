import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PRIMARY_NAV_LINKS,
  SECONDARY_NAV_LINKS,
  MOBILE_SHEET_LINKS,
  isRouteActive,
  findActiveSecondaryLink,
  findActiveMobileSheetLink,
} from '../src/utils/navigation.js';

test('navigation defines 5 primary desktop links and 8 secondary More links with unique paths', () => {
  assert.equal(PRIMARY_NAV_LINKS.length, 5);
  assert.deepEqual(
    PRIMARY_NAV_LINKS.map((l) => l.name),
    ['Dashboard', 'Expenses', 'Accounts', 'Loans', 'Budgets']
  );

  assert.equal(SECONDARY_NAV_LINKS.length, 11);
  assert.deepEqual(
    SECONDARY_NAV_LINKS.map((l) => l.name),
    ['Copilot', 'Net Worth', 'Goals', 'Bill Calendar', 'Auto-Rules', 'Income', 'Recurring', 'Merchants', 'Categories', 'Pending', 'Settings']
  );

  const allPaths = [...PRIMARY_NAV_LINKS, ...SECONDARY_NAV_LINKS].map((l) => l.path);
  assert.equal(new Set(allPaths).size, 16);
});

test('MOBILE_SHEET_LINKS includes Accounts, Budgets, and all secondary links', () => {
  assert.equal(MOBILE_SHEET_LINKS.length, 13);
  assert.equal(MOBILE_SHEET_LINKS[0].path, '/accounts');
  assert.equal(MOBILE_SHEET_LINKS[1].path, '/budgets');
  for (const link of SECONDARY_NAV_LINKS) {
    assert.ok(MOBILE_SHEET_LINKS.some((m) => m.path === link.path));
  }
});

test('isRouteActive matches exact root and nested sub-routes', () => {
  assert.equal(isRouteActive('/', '/'), true);
  assert.equal(isRouteActive('/expenses', '/'), false);
  assert.equal(isRouteActive('/loans', '/loans'), true);
  assert.equal(isRouteActive('/loans/loan-123', '/loans'), true);
  assert.equal(isRouteActive('/loans/loan-123/edit', '/loans'), true);
  assert.equal(isRouteActive('', '/loans'), false);
});

test('findActiveSecondaryLink and findActiveMobileSheetLink identify active overflow routes', () => {
  assert.equal(findActiveSecondaryLink('/'), null);
  assert.equal(findActiveSecondaryLink('/loans/42'), null);
  assert.equal(findActiveSecondaryLink('/bills')?.name, 'Bill Calendar');
  assert.equal(findActiveSecondaryLink('/rules')?.name, 'Auto-Rules');
  assert.equal(findActiveSecondaryLink('/goals')?.name, 'Goals');
  assert.equal(findActiveSecondaryLink('/copilot')?.name, 'Copilot');
  assert.equal(findActiveSecondaryLink('/net-worth')?.name, 'Net Worth');
  assert.equal(findActiveSecondaryLink('/merchants')?.name, 'Merchants');
  assert.equal(findActiveSecondaryLink('/settings')?.name, 'Settings');

  assert.equal(findActiveMobileSheetLink('/accounts')?.name, 'Accounts');
  assert.equal(findActiveMobileSheetLink('/budgets')?.name, 'Budgets');
  assert.equal(findActiveMobileSheetLink('/bills')?.name, 'Bill Calendar');
  assert.equal(findActiveMobileSheetLink('/rules')?.name, 'Auto-Rules');
  assert.equal(findActiveMobileSheetLink('/pending')?.name, 'Pending');
  assert.equal(findActiveMobileSheetLink('/expenses'), null);
});
