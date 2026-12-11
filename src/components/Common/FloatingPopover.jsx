import { useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { computeFloatingPosition } from '../../utils/popoverPosition';

/**
 * Portaled floating popover anchored to `triggerRef` in `document.body`.
 * Escapes `.glass-surface` CSS stacking contexts (`backdrop-filter` / `transform`)
 * and paints above page cards (`z-15`), chrome (`z-40`), and modals (`z-50`).
 */
const FloatingPopover = ({
  open,
  onClose,
  triggerRef,
  panelWidth = 280,
  panelHeight = 320,
  align = 'left',
  offset = 8,
  className = '',
  role = 'dialog',
  ariaLabel,
  children,
}) => {
  const panelRef = useRef(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useLayoutEffect(() => {
    if (!open || typeof document === 'undefined') return undefined;

    const updatePosition = () => {
      const triggerEl = triggerRef?.current;
      const panelEl = panelRef.current;
      if (!triggerEl || !panelEl) return;

      const rect = triggerEl.getBoundingClientRect();
      const pos = computeFloatingPosition({
        triggerRect: rect,
        panelWidth,
        panelHeight,
        actualHeight: panelEl.offsetHeight || undefined,
        align,
        offset,
      });

      panelEl.style.top = `${pos.top}px`;
      panelEl.style.left = `${pos.left}px`;
      panelEl.style.width = `${pos.width}px`;
      panelEl.style.maxHeight = `${pos.maxHeight}px`;
      panelEl.dataset.placement = pos.placement;
    };

    updatePosition();

    const handlePointerDown = (event) => {
      const target = event.target;
      if (panelRef.current?.contains(target)) return;
      if (triggerRef?.current?.contains(target)) return;
      onCloseRef.current?.();
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onCloseRef.current?.();
        triggerRef?.current?.focus();
      }
    };

    const handleScroll = (event) => {
      if (panelRef.current?.contains(event.target)) return;
      const triggerEl = triggerRef?.current;
      if (!triggerEl) return;
      const rect = triggerEl.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > window.innerHeight) {
        onCloseRef.current?.();
        return;
      }
      updatePosition();
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', handleScroll, { capture: true, passive: true });

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', handleScroll, { capture: true });
    };
  }, [open, triggerRef, panelWidth, panelHeight, align, offset]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={panelRef}
      role={role}
      aria-label={ariaLabel}
      className={`fixed z-[60] glass-surface-elevated spring-pop border border-gray-200 dark:border-gray-700 glass:border-white/25 ${className}`}
    >
      {children}
    </div>,
    document.body
  );
};

export default FloatingPopover;
