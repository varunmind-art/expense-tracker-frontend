import { createContext, useCallback, useContext, useRef, useState } from 'react';
import ConfirmDialog from '../components/Common/ConfirmDialog';

const ConfirmContext = createContext(null);

/**
 * Global promise-based confirmation dialog backed by our themed ConfirmDialog + Scrim.
 * Replaces native browser `window.confirm()` dialogs across the application.
 */
export const ConfirmProvider = ({ children }) => {
  const [dialogState, setDialogState] = useState(null);
  const resolverRef = useRef(null);

  const confirm = useCallback((options) => {
    const normalized =
      typeof options === 'string'
        ? { title: 'Confirm action', message: options }
        : options || {};

    return new Promise((resolve) => {
      resolverRef.current = resolve;
      setDialogState({
        title: normalized.title || 'Are you sure?',
        message: normalized.message || '',
        confirmLabel: normalized.confirmLabel || 'Confirm',
        cancelLabel: normalized.cancelLabel || 'Cancel',
        variant: normalized.variant || 'danger',
      });
    });
  }, []);

  const finish = useCallback((result) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setDialogState(null);
    resolve?.(result);
  }, []);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <ConfirmDialog
        isOpen={Boolean(dialogState)}
        title={dialogState?.title}
        message={dialogState?.message}
        confirmLabel={dialogState?.confirmLabel}
        cancelLabel={dialogState?.cancelLabel}
        variant={dialogState?.variant}
        onConfirm={() => finish(true)}
        onClose={() => finish(false)}
      />
    </ConfirmContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useConfirm = () => {
  const ctx = useContext(ConfirmContext);
  if (!ctx) {
    throw new Error('useConfirm must be used within a ConfirmProvider');
  }
  return ctx;
};
