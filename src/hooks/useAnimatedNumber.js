import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../utils/viewTransitions';

/**
 * Smoothly interpolates a numeric KPI value over `durationMs` using easeOutCubic.
 * Automatically snaps immediately when `prefers-reduced-motion: reduce` is active.
 */
export function useAnimatedNumber(targetValue, { durationMs = 280 } = {}) {
  const safeTarget = Number.isFinite(Number(targetValue)) ? Number(targetValue) : 0;
  const [displayValue, setDisplayValue] = useState(safeTarget);
  const currentRef = useRef(safeTarget);

  useEffect(() => {
    const startValue = currentRef.current;
    if (startValue === safeTarget) return undefined;

    if (typeof window === 'undefined' || prefersReducedMotion(window) || durationMs <= 0) {
      currentRef.current = safeTarget;
      const rafImmediate =
        typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function'
          ? window.requestAnimationFrame(() => setDisplayValue(safeTarget))
          : null;
      return () => {
        if (rafImmediate !== null) window.cancelAnimationFrame(rafImmediate);
      };
    }

    let rafId = null;
    const startTime = performance.now();

    const step = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = startValue + (safeTarget - startValue) * eased;
      currentRef.current = next;
      setDisplayValue(next);
      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        currentRef.current = safeTarget;
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [safeTarget, durationMs]);

  return displayValue;
}
