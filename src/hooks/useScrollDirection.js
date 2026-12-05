import { useEffect, useState } from 'react';

/**
 * Tracks whether the user is scrolling down past a threshold so persistent
 * chrome (top bar / mobile dock) can move smoothly out of the way while reading
 * and spring back on the first upward flick.
 *
 * Clamps rubber-band overscroll per GoogleChrome/modern-web-guidance.
 */
export function useScrollDirection({ threshold = 64, disabled = false } = {}) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if (disabled || typeof window === 'undefined') {
      return undefined;
    }

    let lastY = Math.max(0, window.scrollY || 0);
    let ticking = false;

    const update = () => {
      ticking = false;
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const y = Math.max(0, Math.min(window.scrollY || 0, maxScroll));
      if (Math.abs(y - lastY) < 6) return;

      if (y <= threshold) {
        setHidden(false);
      } else if (y > lastY) {
        setHidden(true);
      } else {
        setHidden(false);
      }
      lastY = y;
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [threshold, disabled]);

  return disabled ? false : hidden;
}
