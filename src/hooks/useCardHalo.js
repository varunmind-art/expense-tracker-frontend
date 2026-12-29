import { useEffect } from 'react';
import { useTheme } from '../context/ThemeContext';

// Pointer-reactive luminous halo is active only when the user opts into the Classic look.
export function useCardHalo() {
  const { isClassicLook } = useTheme();

  useEffect(() => {
    if (!isClassicLook || typeof window === 'undefined' || typeof document === 'undefined') {
      return undefined;
    }
    if (window.matchMedia && !window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      return undefined;
    }

    let rafId = 0;
    let lastTarget = null;
    let lastX = 0;
    let lastY = 0;

    const flush = () => {
      rafId = 0;
      if (!lastTarget) return;
      const rect = lastTarget.getBoundingClientRect();
      lastTarget.style.setProperty('--halo-x', `${Math.round(lastX - rect.left)}px`);
      lastTarget.style.setProperty('--halo-y', `${Math.round(lastY - rect.top)}px`);
    };

    const onPointerMove = (event) => {
      const card = event.target?.closest?.('.glass-surface, .glass-surface-dense');
      if (!card) return;
      lastTarget = card;
      lastX = event.clientX;
      lastY = event.clientY;
      if (!rafId) {
        rafId = window.requestAnimationFrame(flush);
      }
    };

    document.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => {
      document.removeEventListener('pointermove', onPointerMove);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [isClassicLook]);
}
