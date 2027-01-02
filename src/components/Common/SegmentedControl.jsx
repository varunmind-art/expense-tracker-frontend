import { useLayoutEffect, useRef, useState } from 'react';

/**
 * Concentric Segmented Control with a smooth sliding active indicator (Morph + Spring).
 * Outer `12px` (`rounded-xl`) + `4px` (`p-1`) → Inner `8px` (`rounded-lg`) by default,
 * or `size="sm"`: Outer `8px` (`rounded-lg`) + `4px` (`p-1`) → Inner `6px` (`rounded-md`).
 */
const SegmentedControl = ({
  options = [],
  value,
  onChange,
  ariaLabel,
  size = 'md',
  fullWidth = false,
  className = '',
}) => {
  const containerRef = useRef(null);
  const itemRefs = useRef(new Map());
  const [indicator, setIndicator] = useState(null);

  const activeOption = options.find((opt) => opt.value === value);

  useLayoutEffect(() => {
    const update = () => {
      const container = containerRef.current;
      const activeEl = itemRefs.current.get(value);
      if (!container || !activeEl) {
        setIndicator(null);
        return;
      }
      setIndicator({
        left: activeEl.offsetLeft,
        width: activeEl.offsetWidth,
      });
    };

    update();
    if (typeof window === 'undefined') return undefined;
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [value, options]);

  const isSmall = size === 'sm';
  const outerCls = isSmall
    ? 'rounded-lg p-1 bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 glass:bg-white/[0.06] glass:border-white/15'
    : 'glass-tabs';

  const innerRadius = isSmall ? 'rounded-md' : 'rounded-lg';
  const buttonPadding = isSmall ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-1.5 text-sm';

  const indicatorTone =
    activeOption?.tone === 'emerald'
      ? 'bg-emerald-600 dark:bg-emerald-600 glass:bg-emerald-400 shadow-sm'
      : 'bg-white dark:bg-slate-700 glass:bg-white shadow-sm';

  return (
    <div
      ref={containerRef}
      role="group"
      aria-label={ariaLabel}
      className={`relative ${fullWidth ? 'flex w-full' : 'inline-flex w-fit'} items-center gap-1 ${outerCls} ${className}`}
    >
      {indicator && (
        <span
          aria-hidden="true"
          style={{
            width: `${indicator.width}px`,
            transform: `translateX(${indicator.left - 4}px)`,
            transition:
              'transform 220ms var(--ease-spring), width 220ms var(--ease-spring), background-color 180ms ease',
          }}
          className={`pointer-events-none absolute top-1 bottom-1 left-1 ${innerRadius} ${indicatorTone}`}
        />
      )}

      {options.map((opt) => {
        const active = opt.value === value;
        const Icon = opt.icon;
        const activeTextCls =
          opt.tone === 'emerald'
            ? 'text-white glass:text-slate-950'
            : 'text-slate-900 dark:text-white glass:text-slate-900';

        return (
          <button
            key={opt.value}
            ref={(el) => {
              if (el) itemRefs.current.set(opt.value, el);
              else itemRefs.current.delete(opt.value);
            }}
            type="button"
            disabled={opt.disabled}
            onClick={() => !opt.disabled && onChange?.(opt.value)}
            aria-pressed={active}
            title={opt.title}
            className={`relative z-10 inline-flex items-center justify-center gap-1.5 font-medium whitespace-nowrap transition-colors ${
              fullWidth ? 'flex-1' : ''
            } ${innerRadius} ${buttonPadding} ${
              active
                ? activeTextCls
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white glass:text-slate-300 glass:hover:text-white'
            } disabled:opacity-40`}
          >
            {Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
};

export default SegmentedControl;
