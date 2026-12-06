import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../api/client';
import { useAuth } from './AuthContext';
import {
  DEFAULT_PAYMENT_MODES,
  buildPaymentModeMap,
  resolveModeDisplay,
} from '../utils/paymentModes';

const PaymentModesContext = createContext(null);

export const PaymentModesProvider = ({ children }) => {
  const { token } = useAuth();
  const [modes, setModes] = useState(DEFAULT_PAYMENT_MODES);
  const [loadedToken, setLoadedToken] = useState(null);
  const [isFallback, setIsFallback] = useState(false);

  const refreshPaymentModes = useCallback(async () => {
    if (!token) return DEFAULT_PAYMENT_MODES;
    try {
      const res = await api.get('/payment-modes');
      const list = Array.isArray(res.data) && res.data.length > 0 ? res.data : DEFAULT_PAYMENT_MODES;
      setModes(list);
      setIsFallback(false);
      setLoadedToken(token);
      return list;
    } catch {
      setModes(DEFAULT_PAYMENT_MODES);
      setIsFallback(true);
      setLoadedToken(token);
      return DEFAULT_PAYMENT_MODES;
    }
  }, [token]);

  useEffect(() => {
    if (!token) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const res = await api.get('/payment-modes');
        if (cancelled) return;
        const list =
          Array.isArray(res.data) && res.data.length > 0 ? res.data : DEFAULT_PAYMENT_MODES;
        setModes(list);
        setIsFallback(false);
        setLoadedToken(token);
      } catch {
        if (cancelled) return;
        setModes(DEFAULT_PAYMENT_MODES);
        setIsFallback(true);
        setLoadedToken(token);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const activeModes = token ? modes : DEFAULT_PAYMENT_MODES;
  const loading = Boolean(token) && loadedToken !== token;

  const createPaymentMode = useCallback(async (payload) => {
    const res = await api.post('/payment-modes', payload);
    const created = res.data;
    setModes((prev) => {
      const base = prev.filter((m) => m.id !== created.id && m.code !== created.code);
      return [...base, created];
    });
    setIsFallback(false);
    return created;
  }, []);

  const updatePaymentMode = useCallback(async (id, payload) => {
    const res = await api.put(`/payment-modes/${id}`, payload);
    const updated = res.data;
    setModes((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
    return updated;
  }, []);

  const deletePaymentMode = useCallback(async (id) => {
    await api.delete(`/payment-modes/${id}`);
    setModes((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const modeMap = useMemo(() => buildPaymentModeMap(activeModes), [activeModes]);

  const getModeDisplay = useCallback(
    (code) => resolveModeDisplay(code, modeMap),
    [modeMap]
  );

  const value = useMemo(
    () => ({
      paymentModes: activeModes,
      modeMap,
      getModeDisplay,
      loading,
      isFallback,
      refreshPaymentModes,
      createPaymentMode,
      updatePaymentMode,
      deletePaymentMode,
    }),
    [
      activeModes,
      modeMap,
      getModeDisplay,
      loading,
      isFallback,
      refreshPaymentModes,
      createPaymentMode,
      updatePaymentMode,
      deletePaymentMode,
    ]
  );

  return (
    <PaymentModesContext.Provider value={value}>
      {children}
    </PaymentModesContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const usePaymentModes = () => {
  const ctx = useContext(PaymentModesContext);
  if (!ctx) {
    const fallbackMap = buildPaymentModeMap(DEFAULT_PAYMENT_MODES);
    return {
      paymentModes: DEFAULT_PAYMENT_MODES,
      modeMap: fallbackMap,
      getModeDisplay: (code) => resolveModeDisplay(code, fallbackMap),
      loading: false,
      isFallback: true,
      refreshPaymentModes: async () => DEFAULT_PAYMENT_MODES,
      createPaymentMode: async () => {
        throw new Error('PaymentModesProvider is not mounted.');
      },
      updatePaymentMode: async () => {
        throw new Error('PaymentModesProvider is not mounted.');
      },
      deletePaymentMode: async () => {
        throw new Error('PaymentModesProvider is not mounted.');
      },
    };
  }
  return ctx;
};
