import axios from 'axios';
import { createApiCache, isMutatingMethod } from './cache';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

const apiCache = createApiCache({ ttlMs: 30 * 1000 });
const rawGet = api.get.bind(api);

api.get = (url, config) => apiCache.cachedGet(rawGet, url, config);
api.clearCache = () => apiCache.clear();

api.interceptors.response.use(
  (res) => {
    if (isMutatingMethod(res.config?.method)) {
      apiCache.clear();
    }
    return res;
  },
  (err) => {
    if (err.response?.status === 401) {
      apiCache.clear();
      localStorage.removeItem('token');
      localStorage.removeItem('user');

      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }

    return Promise.reject(err);
  }
);

export default api;
