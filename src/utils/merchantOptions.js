/**
 * Pure helpers for loading and normalizing saved merchant dropdown options in ExpenseForm.
 *
 * Keeps /merchant-list decoupled from /tags and /goals, handles inactive saved merchants,
 * avoids silent error swallowing, and falls back to /merchants (expense history) when
 * /merchant-list fails or returns no active merchants.
 */

const extractArray = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.merchants)) return payload.merchants;
  return [];
};

export const extractMerchantErrorMessage = (
  error,
  fallback = "Couldn't load saved merchants"
) => {
  const apiError = error?.response?.data?.error;
  if (typeof apiError === 'string' && apiError.trim()) {
    return apiError.trim();
  }
  if (typeof error?.message === 'string' && error.message.trim()) {
    return error.message.trim();
  }
  return fallback;
};

export const normalizeMerchantListPayload = (payload) => {
  const rows = extractArray(payload);
  const seen = new Set();
  const active = [];
  const inactive = [];

  for (const row of rows) {
    const name = typeof row?.name === 'string' ? row.name.trim() : '';
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const isActive = row?.isActive !== false;
    const normalized = {
      id: row?.id || `managed:${name}`,
      name,
      isActive,
      source: 'managed',
    };

    if (isActive) {
      active.push(normalized);
    } else {
      inactive.push(normalized);
    }
  }

  return { active, inactive };
};

export const normalizeExpenseMerchantsPayload = (payload, { excludeNames = [] } = {}) => {
  const rows = extractArray(payload);
  const excluded = new Set(
    excludeNames
      .map((name) => (typeof name === 'string' ? name.trim().toLowerCase() : ''))
      .filter(Boolean)
  );
  const seen = new Set();
  const merchants = [];

  for (const row of rows) {
    const rawName = typeof row === 'string' ? row : row?.name;
    const name = typeof rawName === 'string' ? rawName.trim() : '';
    if (!name) continue;
    const key = name.toLowerCase();
    if (excluded.has(key) || seen.has(key)) continue;
    seen.add(key);

    merchants.push({
      id: `expense:${name}`,
      name,
      isActive: true,
      count: Number(row?.count) || 0,
      source: 'expenses',
    });
  }

  return merchants;
};

export const fetchExpenseFormMerchants = async (apiClient, { skipCache = false } = {}) => {
  const requestConfig = skipCache ? { skipCache: true } : undefined;

  try {
    const managedRes = await apiClient.get('/merchant-list', requestConfig);
    const { active, inactive } = normalizeMerchantListPayload(managedRes?.data);

    if (active.length > 0) {
      return {
        merchants: active,
        inactiveMerchants: inactive,
        source: 'managed',
        error: null,
        usedFallback: false,
      };
    }

    // Managed merchant table is empty (or all saved entries are inactive) —
    // fall back to merchants seen in recorded expenses while respecting
    // explicitly deactivated names.
    try {
      const fallbackRes = await apiClient.get('/merchants', requestConfig);
      const fallbackMerchants = normalizeExpenseMerchantsPayload(fallbackRes?.data, {
        excludeNames: inactive.map((m) => m.name),
      });

      return {
        merchants: fallbackMerchants,
        inactiveMerchants: inactive,
        source: fallbackMerchants.length > 0 ? 'expenses' : 'managed',
        error: null,
        usedFallback: fallbackMerchants.length > 0,
      };
    } catch (fallbackErr) {
      return {
        merchants: [],
        inactiveMerchants: inactive,
        source: inactive.length > 0 ? 'managed' : 'none',
        error: extractMerchantErrorMessage(fallbackErr),
        usedFallback: false,
      };
    }
  } catch (managedErr) {
    const errorMessage = extractMerchantErrorMessage(managedErr);

    try {
      const fallbackRes = await apiClient.get('/merchants', requestConfig);
      const fallbackMerchants = normalizeExpenseMerchantsPayload(fallbackRes?.data);

      return {
        merchants: fallbackMerchants,
        inactiveMerchants: [],
        source: fallbackMerchants.length > 0 ? 'expenses' : 'none',
        error: errorMessage,
        usedFallback: fallbackMerchants.length > 0,
      };
    } catch {
      return {
        merchants: [],
        inactiveMerchants: [],
        source: 'none',
        error: errorMessage,
        usedFallback: false,
      };
    }
  }
};

export const getSelectedMerchantStatus = (
  selectedMerchant,
  merchants = [],
  inactiveMerchants = []
) => {
  if (!selectedMerchant) {
    return { inList: true, isInactive: false };
  }
  if (merchants.some((m) => m.name === selectedMerchant)) {
    return { inList: true, isInactive: false };
  }
  if (inactiveMerchants.some((m) => m.name === selectedMerchant)) {
    return { inList: false, isInactive: true };
  }
  return { inList: false, isInactive: false };
};

export const getMerchantHelperState = ({
  loading = false,
  error = null,
  merchants = [],
  inactiveMerchants = [],
  source = 'managed',
  usedFallback = false,
} = {}) => {
  if (loading) {
    return {
      tone: 'neutral',
      text: 'Loading saved merchants…',
      showRetry: false,
      showManage: true,
    };
  }

  const activeCount = merchants.length;
  const inactiveCount = inactiveMerchants.length;

  if (error && usedFallback && activeCount > 0) {
    return {
      tone: 'warning',
      text: `Saved list unavailable — showing ${activeCount} recent merchant${activeCount === 1 ? '' : 's'}`,
      showRetry: true,
      showManage: true,
    };
  }

  if (error) {
    return {
      tone: 'error',
      text:
        inactiveCount > 0
          ? `0 active saved merchants (${inactiveCount} inactive)`
          : "Couldn't load saved merchants",
      showRetry: true,
      showManage: true,
    };
  }

  if (source === 'managed' && activeCount > 0) {
    return {
      tone: 'neutral',
      text: `${activeCount} saved merchant${activeCount === 1 ? '' : 's'}`,
      showRetry: false,
      showManage: true,
    };
  }

  if (source === 'expenses' && activeCount > 0) {
    return {
      tone: 'neutral',
      text:
        inactiveCount > 0
          ? `${activeCount} recent merchant${activeCount === 1 ? '' : 's'} (${inactiveCount} saved inactive)`
          : `${activeCount} recent merchant${activeCount === 1 ? '' : 's'} from expenses`,
      showRetry: false,
      showManage: true,
    };
  }

  if (inactiveCount > 0) {
    return {
      tone: 'neutral',
      text: `0 active saved merchants (${inactiveCount} inactive)`,
      showRetry: false,
      showManage: true,
    };
  }

  return {
    tone: 'neutral',
    text: 'No saved merchants yet',
    showRetry: false,
    showManage: true,
  };
};
