/**
 * Compute viewport-clamped fixed coordinates and dimensions for floating popovers.
 * Prevents off-screen clipping on mobile viewports and flips above the trigger
 * when insufficient vertical room remains below.
 */
export function computeFloatingPosition({
  triggerRect,
  panelWidth = 280,
  panelHeight = 320,
  actualHeight,
  viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1280,
  viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 800,
  align = 'left',
  offset = 8,
  margin = 12,
  preferredPlacement = 'bottom',
} = {}) {
  const safeWidth = Math.round(Math.min(panelWidth, Math.max(160, viewportWidth - margin * 2)));

  if (!triggerRect) {
    return {
      top: margin,
      left: margin,
      width: safeWidth,
      maxHeight: Math.round(panelHeight),
      placement: 'bottom',
    };
  }

  const spaceBelow = viewportHeight - triggerRect.bottom - offset - margin;
  const spaceAbove = triggerRect.top - offset - margin;

  let placement;
  if (preferredPlacement === 'top') {
    placement = spaceAbove >= Math.min(panelHeight, 220) || spaceAbove >= spaceBelow ? 'top' : 'bottom';
  } else {
    placement = spaceBelow >= Math.min(panelHeight, 220) || spaceBelow >= spaceAbove ? 'bottom' : 'top';
  }

  const chosenSpace = placement === 'bottom' ? spaceBelow : spaceAbove;
  const maxHeight = Math.round(Math.max(140, Math.min(panelHeight, Math.max(140, chosenSpace))));
  const renderedHeight = Math.min(actualHeight != null ? actualHeight : panelHeight, maxHeight);

  const top =
    placement === 'bottom'
      ? Math.round(
          Math.max(
            margin,
            Math.min(triggerRect.bottom + offset, viewportHeight - margin - Math.min(renderedHeight, 140))
          )
        )
      : Math.round(Math.max(margin, triggerRect.top - offset - renderedHeight));

  const rawLeft = align === 'right' ? triggerRect.right - safeWidth : triggerRect.left;
  const maxLeft = Math.max(margin, viewportWidth - safeWidth - margin);
  const left = Math.round(Math.min(Math.max(margin, rawLeft), maxLeft));

  return {
    top,
    left,
    width: safeWidth,
    maxHeight,
    placement,
  };
}
