import { useEffect } from 'react';
import { prefersReducedMotion } from '../utils/viewTransitions';

const HALO_SELECTOR = '.glass-surface, .glass-surface-dense';

/**
 * Lightweight pointer-reactive halo tracker.
 *
 * Updates `--halo-x` and `--halo-y` on whichever `.glass-surface` /
 * `.glass-surface-dense` section is currently under a fine pointer (mouse),
 * throttled to one update per animation frame. Disabled automatically on touch
 * devices and when the user prefers reduced motion.
 */
export function useCardHalo() {
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return undefined;
    if (prefersReducedMotion(window)) return undefined;
    if (typeof window.matchMedia === 'function' && !window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      return undefined;
    }

    let rafId = null;
    let lastEvent = null;

    const flush = () => {
      rafId = null;
      const event = lastEvent;
      if (!event || !event.target || typeof event.target.closest !== 'function') return;
      const card = event.target.closest(HALO_SELECTOR);
      if (!card) return;
      const rect = card.getBoundingClientRect();
      const x = Math.round(event.clientX - rect.left);
      const y = Math.round(event.clientY - rect.top);
      card.style.setProperty('--halo-x', `${x}px`);
      card.style.setProperty('--halo-y', `${y}px`);
    };

    const onPointerMove = (event) => {
      if (event.pointerType && event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
      lastEvent = event;
      if (rafId === null) {
        rafId = window.requestAnimationFrame(flush);
      }
    };

    document.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => {
      document.removeEventListener('pointermove', onPointerMove);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);
}
