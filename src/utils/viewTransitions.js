/**
 * Progressive-enhancement wrapper around the Same-Document View Transitions API.
 *
 * - Degrades immediately to a synchronous update when unsupported or when the
 *   user prefers reduced motion.
 * - Supports mandatory accessible focus routing (`focusSelector`) once the new
 *   view is mounted / transition completes.
 */

export function prefersReducedMotion(win = typeof window !== 'undefined' ? window : undefined) {
  if (!win || typeof win.matchMedia !== 'function') return false;
  try {
    return win.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function supportsViewTransitions(
  doc = typeof document !== 'undefined' ? document : undefined,
  win = typeof window !== 'undefined' ? window : undefined
) {
  return Boolean(doc && typeof doc.startViewTransition === 'function' && !prefersReducedMotion(win));
}

export function focusElement(selector, doc = typeof document !== 'undefined' ? document : undefined) {
  if (!selector || !doc || typeof doc.querySelector !== 'function') return;
  const target = doc.querySelector(selector);
  if (!target || typeof target.focus !== 'function') return;
  if (!target.hasAttribute('tabindex')) {
    target.setAttribute('tabindex', '-1');
  }
  target.focus({ preventScroll: true });
}

export function runViewTransition(
  updateFn,
  {
    focusSelector = null,
    onFinished = null,
    doc = typeof document !== 'undefined' ? document : undefined,
    win = typeof window !== 'undefined' ? window : undefined,
  } = {}
) {
  if (!supportsViewTransitions(doc, win)) {
    updateFn();
    if (focusSelector) focusElement(focusSelector, doc);
    onFinished?.();
    return null;
  }

  const transition = doc.startViewTransition(() => {
    updateFn();
  });

  if (transition?.finished && typeof transition.finished.finally === 'function') {
    transition.finished.finally(() => {
      if (focusSelector) focusElement(focusSelector, doc);
      onFinished?.();
    });
  } else {
    if (focusSelector) focusElement(focusSelector, doc);
    onFinished?.();
  }

  return transition;
}
