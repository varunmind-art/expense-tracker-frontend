import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCacheKey,
  createApiCache,
  isMutatingMethod,
  shouldCacheGet,
} from '../src/api/cache.js';

test('buildCacheKey normalizes query param order and omits empty values', () => {
  const k1 = buildCacheKey('/expenses', { type: 'EXPENSE', month: '2026-10', empty: '' });
  const k2 = buildCacheKey('/expenses', { month: '2026-10', type: 'EXPENSE', skip: undefined });
  assert.equal(k1, k2);
  assert.notEqual(k1, buildCacheKey('/expenses', { month: '2026-09', type: 'EXPENSE' }));
});

test('shouldCacheGet excludes auth, export, blob, and skipCache requests', () => {
  assert.equal(shouldCacheGet('/categories'), true);
  assert.equal(shouldCacheGet('/expenses', { params: { month: '2026-10' } }), true);
  assert.equal(shouldCacheGet('/auth/gmail/status'), false);
  assert.equal(shouldCacheGet('/export/csv', { responseType: 'blob' }), false);
  assert.equal(shouldCacheGet('/export/json'), false);
  assert.equal(shouldCacheGet('/expenses', { skipCache: true }), false);
  assert.equal(shouldCacheGet('/expenses', { responseType: 'blob' }), false);
});

test('createApiCache serves cached response within TTL, expires after TTL, and deduplicates in-flight calls', async () => {
  let clock = 1000;
  let networkCalls = 0;
  const cache = createApiCache({ ttlMs: 10_000, now: () => clock });

  const slowGet = async (url) => {
    networkCalls += 1;
    await new Promise((r) => setTimeout(r, 15));
    return { data: { url, call: networkCalls } };
  };

  // Two concurrent calls share one network request
  const [r1, r2] = await Promise.all([
    cache.cachedGet(slowGet, '/categories'),
    cache.cachedGet(slowGet, '/categories'),
  ]);
  assert.equal(networkCalls, 1);
  assert.deepEqual(r1, r2);

  // Within TTL: served from cache
  clock += 5000;
  const r3 = await cache.cachedGet(slowGet, '/categories');
  assert.equal(networkCalls, 1);
  assert.equal(r3.data.call, 1);

  // After TTL: re-fetches
  clock += 6000;
  const r4 = await cache.cachedGet(slowGet, '/categories');
  assert.equal(networkCalls, 2);
  assert.equal(r4.data.call, 2);

  // Explicit clear forces fresh fetch
  cache.clear();
  const r5 = await cache.cachedGet(slowGet, '/categories');
  assert.equal(networkCalls, 3);
  assert.equal(r5.data.call, 3);
});

test('isMutatingMethod detects POST, PUT, PATCH, DELETE and ignores GET', () => {
  assert.equal(isMutatingMethod('post'), true);
  assert.equal(isMutatingMethod('PUT'), true);
  assert.equal(isMutatingMethod('patch'), true);
  assert.equal(isMutatingMethod('DELETE'), true);
  assert.equal(isMutatingMethod('GET'), false);
  assert.equal(isMutatingMethod(undefined), false);
});
