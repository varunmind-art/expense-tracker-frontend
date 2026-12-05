/**
 * Milestone 5 — Zero-dependency in-memory GET cache & in-flight deduplicator.
 *
 * Designed for personal-use SPA navigation speed:
 *   - Caches read-only JSON GET responses for a short TTL (default 30s)
 *   - Deduplicates concurrent identical GET calls into a single network request
 *   - Skips auth, export, blob, and explicitly uncached requests
 *   - Clears completely on any mutating request (POST/PUT/PATCH/DELETE) or logout
 */

const DEFAULT_TTL_MS = 30 * 1000;
const SKIP_PREFIXES = ['/auth/', '/export/', '/ping', '/health'];

const canonicalParams = (params) => {
  if (!params || typeof params !== 'object') return '';
  const entries = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .sort(([a], [b]) => a.localeCompare(b));
  if (entries.length === 0) return '';
  return JSON.stringify(entries);
};

export const buildCacheKey = (url, params) => `${url || ''}?${canonicalParams(params)}`;

export const shouldCacheGet = (url, config = {}) => {
  if (typeof url !== 'string' || !url) return false;
  if (config.skipCache) return false;
  if (config.responseType && config.responseType !== 'json') return false;
  const normalized = url.startsWith('/') ? url : `/${url}`;
  return !SKIP_PREFIXES.some((prefix) => normalized.startsWith(prefix));
};

export const isMutatingMethod = (method) => {
  if (typeof method !== 'string') return false;
  return ['post', 'put', 'patch', 'delete'].includes(method.toLowerCase());
};

export const createApiCache = ({ ttlMs = DEFAULT_TTL_MS, now = () => Date.now() } = {}) => {
  const entries = new Map();
  const inFlight = new Map();

  const clear = () => {
    entries.clear();
    inFlight.clear();
  };

  const cachedGet = (rawGet, url, config = {}) => {
    if (!shouldCacheGet(url, config)) {
      return rawGet(url, config);
    }

    const key = buildCacheKey(url, config.params);
    const cached = entries.get(key);
    if (cached && now() < cached.expiresAt) {
      return Promise.resolve(cached.response);
    }

    if (inFlight.has(key)) {
      return inFlight.get(key);
    }

    const promise = Promise.resolve()
      .then(() => rawGet(url, config))
      .then((response) => {
        entries.set(key, {
          response,
          expiresAt: now() + ttlMs,
        });
        return response;
      })
      .finally(() => {
        inFlight.delete(key);
      });

    inFlight.set(key, promise);
    return promise;
  };

  return {
    cachedGet,
    clear,
    size: () => entries.size,
  };
};
