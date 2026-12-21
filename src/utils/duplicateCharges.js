const STORAGE_PREFIX = 'expense_tracker_dismissed_duplicates_v1';

export const buildDuplicateChargeKeyFromIds = (ids = []) => {
  const clean = Array.from(ids || [])
    .filter((id) => typeof id === 'string' && id.trim())
    .map((id) => id.trim())
    .sort();
  if (clean.length === 2) {
    return `pair:${clean[0]}|${clean[1]}`;
  }
  return '';
};

export const buildDuplicateChargeKey = (dup) => {
  if (!dup || typeof dup !== 'object') return '';
  const pairKey = buildDuplicateChargeKeyFromIds([dup.firstExpense?.id, dup.secondExpense?.id]);
  if (pairKey) {
    return pairKey;
  }
  const merchant = String(dup.merchant || '').trim().toLowerCase();
  const amount = Number(dup.amount || 0).toFixed(2);
  const firstDate = String(dup.firstExpense?.date || dup.firstExpense?.dateKey || '').trim();
  const secondDate = String(dup.secondExpense?.date || dup.secondExpense?.dateKey || '').trim();
  return `fallback:${merchant}|${amount}|${firstDate}|${secondDate}`;
};

export const buildDuplicateInspectUrl = (dup) => {
  const params = new URLSearchParams();
  if (dup?.merchant) {
    params.set('search', String(dup.merchant));
  }
  const ids = [dup?.firstExpense?.id, dup?.secondExpense?.id].filter(
    (id) => typeof id === 'string' && id.trim()
  );
  if (ids.length > 0) {
    params.set('highlight', ids.join(','));
  }
  const qs = params.toString();
  return qs ? `/expenses?${qs}` : '/expenses';
};

export const parseHighlightIds = (rawParam) => {
  if (typeof rawParam !== 'string' || !rawParam.trim()) return new Set();
  return new Set(
    rawParam
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  );
};

export const getDismissedStorageKey = (userId) =>
  `${STORAGE_PREFIX}:${userId ? String(userId) : 'default'}`;

const resolveStorage = (storage) => {
  if (storage) return storage;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
};

export const loadDismissedDuplicateKeys = (userId, storage = null) => {
  const store = resolveStorage(storage);
  if (!store) return new Set();
  try {
    const raw = store.getItem(getDismissedStorageKey(userId));
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((item) => typeof item === 'string' && item.trim()));
  } catch {
    return new Set();
  }
};

export const saveDismissedDuplicateKeys = (userId, keys, storage = null) => {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    const list = Array.from(keys || []).filter((item) => typeof item === 'string' && item.trim());
    store.setItem(getDismissedStorageKey(userId), JSON.stringify(list));
  } catch {
    // Ignore storage quota / private mode failures gracefully
  }
};

export const filterVisibleDuplicateCharges = (duplicateCharges = [], dismissedKeys = new Set()) => {
  if (!Array.isArray(duplicateCharges)) return [];
  const keySet = dismissedKeys instanceof Set ? dismissedKeys : new Set(dismissedKeys || []);
  return duplicateCharges.filter((dup) => {
    const key = buildDuplicateChargeKey(dup);
    return !key || !keySet.has(key);
  });
};
