import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react';

const ConfirmDialog = ({
  isOpen,
  title = 'Are you sure?',
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  busy = false,
  onConfirm,
  onClose,
}) => {
  const confirmClasses =
    variant === 'danger'
      ? 'bg-red-600 hover:bg-red-700 text-white glass:bg-rose-500/90 glass:hover:bg-rose-500 glass:rounded-xl'
      : 'glass-btn-primary';

  return (
    <Dialog open={isOpen} onClose={busy ? () => {} : onClose} className="relative z-50">
      <div className="fixed inset-0 bg-black/50 glass:bg-[#060e20]/65 glass:backdrop-blur-sm" aria-hidden="true" />
      <div className="fixed inset-0 flex items-center justify-center p-4">
        <DialogPanel className="max-w-md w-full glass-surface-elevated p-6 space-y-4">
          <DialogTitle className="text-lg font-bold text-gray-800 dark:text-white glass:text-white">
            {title}
          </DialogTitle>
          {message && (
            <p className="text-sm text-gray-600 dark:text-gray-300 glass:text-glass-on-surface-variant">
              {message}
            </p>
          )}
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium glass-btn-ghost disabled:opacity-50"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onConfirm}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition disabled:opacity-50 ${confirmClasses}`}
            >
              {busy ? 'Working...' : confirmLabel}
            </button>
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
};

export default ConfirmDialog;
