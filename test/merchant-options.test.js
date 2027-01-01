import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  normalizeMerchantListPayload,
  normalizeExpenseMerchantsPayload,
  fetchExpenseFormMerchants,
  getSelectedMerchantStatus,
  getMerchantHelperState,
} from '../src/utils/merchantOptions.js';

const readSrc = (rel) =>
  readFileSync(new URL(`../src/${rel}`, import.meta.url), 'utf8');

test('normalizeMerchantListPayload separates active and inactive merchants and deduplicates', () => {
  const { active, inactive } = normalizeMerchantListPayload([
    { id: 'm1', name: ' Swiggy ', isActive: true },
    { id: 'm2', name: 'swiggy', isActive: true },
    { id: 'm3', name: 'Amazon' }, // missing isActive defaults to active
    { id: 'm4', name: 'OldShop', isActive: false },
    { id: 'm5', name: '   ', isActive: true },
  ]);

  assert.deepEqual(
    active.map((m) => ({ id: m.id, name: m.name })),
    [
      { id: 'm1', name: 'Swiggy' },
      { id: 'm3', name: 'Amazon' },
    ]
  );
  assert.deepEqual(
    inactive.map((m) => ({ id: m.id, name: m.name, isActive: m.isActive })),
    [{ id: 'm4', name: 'OldShop', isActive: false }]
  );
});

test('normalizeExpenseMerchantsPayload converts /merchants rows and excludes deactivated names', () => {
  const result = normalizeExpenseMerchantsPayload(
    [
      { name: 'Swiggy', count: 12, lastDate: '2026-12-01T00:00:00.000Z' },
      { name: 'OldShop', count: 4, lastDate: '2026-11-01T00:00:00.000Z' },
      { name: 'swiggy', count: 2 },
      { name: 'Zomato', count: 7 },
    ],
    { excludeNames: ['oldshop'] }
  );

  assert.deepEqual(
    result.map((m) => ({ name: m.name, isActive: m.isActive, source: m.source })),
    [
      { name: 'Swiggy', isActive: true, source: 'expenses' },
      { name: 'Zomato', isActive: true, source: 'expenses' },
    ]
  );
});

test('fetchExpenseFormMerchants uses /merchant-list directly when active merchants exist', async () => {
  const calls = [];
  const apiClient = {
    async get(url, config) {
      calls.push({ url, config });
      if (url === '/merchant-list') {
        return {
          data: [
            { id: 'm1', name: 'Amazon', isActive: true },
            { id: 'm2', name: 'ClosedShop', isActive: false },
          ],
        };
      }
      throw new Error(`Unexpected request: ${url}`);
    },
  };

  const result = await fetchExpenseFormMerchants(apiClient);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, '/merchant-list');
  assert.equal(result.source, 'managed');
  assert.equal(result.error, null);
  assert.equal(result.usedFallback, false);
  assert.deepEqual(
    result.merchants.map((m) => m.name),
    ['Amazon']
  );
  assert.deepEqual(
    result.inactiveMerchants.map((m) => m.name),
    ['ClosedShop']
  );
});

test('fetchExpenseFormMerchants falls back to /merchants when /merchant-list is empty', async () => {
  const calls = [];
  const apiClient = {
    async get(url, config) {
      calls.push({ url, config });
      if (url === '/merchant-list') return { data: [] };
      if (url === '/merchants') {
        return {
          data: [
            { name: 'Swiggy', count: 9 },
            { name: 'Blinkit', count: 5 },
          ],
        };
      }
      throw new Error(`Unexpected request: ${url}`);
    },
  };

  const result = await fetchExpenseFormMerchants(apiClient);
  assert.deepEqual(
    calls.map((c) => c.url),
    ['/merchant-list', '/merchants']
  );
  assert.equal(result.source, 'expenses');
  assert.equal(result.usedFallback, true);
  assert.equal(result.error, null);
  assert.deepEqual(
    result.merchants.map((m) => m.name),
    ['Swiggy', 'Blinkit']
  );
});

test('fetchExpenseFormMerchants falls back when all saved merchants are inactive without resurrecting deactivated ones', async () => {
  const apiClient = {
    async get(url) {
      if (url === '/merchant-list') {
        return { data: [{ id: 'm1', name: 'OldShop', isActive: false }] };
      }
      if (url === '/merchants') {
        return {
          data: [
            { name: 'OldShop', count: 4 },
            { name: 'Swiggy', count: 3 },
          ],
        };
      }
      throw new Error(`Unexpected request: ${url}`);
    },
  };

  const result = await fetchExpenseFormMerchants(apiClient);
  assert.equal(result.source, 'expenses');
  assert.equal(result.usedFallback, true);
  assert.equal(result.error, null);
  assert.deepEqual(
    result.merchants.map((m) => m.name),
    ['Swiggy']
  );
  assert.equal(result.inactiveMerchants.length, 1);
});

test('fetchExpenseFormMerchants falls back to /merchants on /merchant-list error while surfacing error for retry', async () => {
  const apiClient = {
    async get(url) {
      if (url === '/merchant-list') {
        const err = new Error('Server error');
        err.response = { status: 500, data: { error: 'Failed to fetch merchant list.' } };
        throw err;
      }
      if (url === '/merchants') {
        return { data: [{ name: 'Uber', count: 6 }] };
      }
      throw new Error(`Unexpected request: ${url}`);
    },
  };

  const result = await fetchExpenseFormMerchants(apiClient);
  assert.equal(result.source, 'expenses');
  assert.equal(result.usedFallback, true);
  assert.equal(result.error, 'Failed to fetch merchant list.');
  assert.deepEqual(
    result.merchants.map((m) => m.name),
    ['Uber']
  );
});

test('fetchExpenseFormMerchants reports error and forwards skipCache on retry when both endpoints fail', async () => {
  const configs = [];
  const apiClient = {
    async get(url, config) {
      configs.push({ url, config });
      throw new Error('Network Error');
    },
  };

  const result = await fetchExpenseFormMerchants(apiClient, { skipCache: true });
  assert.equal(result.merchants.length, 0);
  assert.equal(result.source, 'none');
  assert.equal(result.usedFallback, false);
  assert.equal(result.error, 'Network Error');
  assert.deepEqual(configs, [
    { url: '/merchant-list', config: { skipCache: true } },
    { url: '/merchants', config: { skipCache: true } },
  ]);
});

test('getSelectedMerchantStatus distinguishes active, inactive, and unknown merchants', () => {
  const active = [{ id: '1', name: 'Amazon' }];
  const inactive = [{ id: '2', name: 'OldShop' }];

  assert.deepEqual(getSelectedMerchantStatus('', active, inactive), {
    inList: true,
    isInactive: false,
  });
  assert.deepEqual(getSelectedMerchantStatus('Amazon', active, inactive), {
    inList: true,
    isInactive: false,
  });
  assert.deepEqual(getSelectedMerchantStatus('OldShop', active, inactive), {
    inList: false,
    isInactive: true,
  });
  assert.deepEqual(getSelectedMerchantStatus('LocalCafe', active, inactive), {
    inList: false,
    isInactive: false,
  });
});

test('getMerchantHelperState covers loading, normal, fallback, inactive, empty, and error states with Manage always shown', () => {
  const loadingState = getMerchantHelperState({ loading: true });
  assert.equal(loadingState.text, 'Loading saved merchants…');
  assert.equal(loadingState.showRetry, false);
  assert.equal(loadingState.showManage, true);

  const singleSaved = getMerchantHelperState({
    merchants: [{ id: '1', name: 'Amazon' }],
    source: 'managed',
  });
  assert.equal(singleSaved.text, '1 saved merchant');
  assert.equal(singleSaved.showManage, true);

  const fallbackAfterError = getMerchantHelperState({
    error: 'Failed',
    usedFallback: true,
    source: 'expenses',
    merchants: [{ id: '1', name: 'Swiggy' }, { id: '2', name: 'Zomato' }],
  });
  assert.equal(fallbackAfterError.tone, 'warning');
  assert.equal(fallbackAfterError.showRetry, true);
  assert.equal(fallbackAfterError.showManage, true);
  assert.match(fallbackAfterError.text, /2 recent merchants/);

  const fullError = getMerchantHelperState({
    error: 'Network Error',
    merchants: [],
  });
  assert.equal(fullError.tone, 'error');
  assert.equal(fullError.showRetry, true);
  assert.equal(fullError.showManage, true);

  const allInactive = getMerchantHelperState({
    merchants: [],
    inactiveMerchants: [{ id: '1', name: 'OldShop' }, { id: '2', name: 'Legacy' }],
    source: 'managed',
  });
  assert.equal(allInactive.text, '0 active saved merchants (2 inactive)');
  assert.equal(allInactive.showManage, true);

  const empty = getMerchantHelperState({ merchants: [], inactiveMerchants: [] });
  assert.equal(empty.text, 'No saved merchants yet');
  assert.equal(empty.showManage, true);
});

test('ExpenseForm decouples merchant loading from tags/goals, removes silent swallow, and keeps Manage visible', () => {
  const src = readSrc('components/Expenses/ExpenseForm.jsx');

  assert.doesNotMatch(src, /Promise\.all\s*\(/);
  assert.doesNotMatch(src, /\/merchant-list['"]\)\.catch/);
  assert.match(src, /fetchExpenseFormMerchants/);
  assert.match(src, /handleRetryMerchants/);
  assert.match(src, /skipCache:\s*true/);
  assert.match(src, /to="\/merchants"/);
  assert.doesNotMatch(src, /managedMerchants\.length > 0 && !isAddingNew/);
});
