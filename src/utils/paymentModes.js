/**
 * Pure payment-mode catalog, curated icon/color palettes, and display resolvers.
 * Kept React-free so both UI components and Node unit tests can import directly.
 */

export const PAYMENT_MODE_COLORS = Object.freeze([
  { hex: '#38bdf8', classic: '#0284c7', name: 'Sky' },
  { hex: '#a78bfa', classic: '#7c3aed', name: 'Violet' },
  { hex: '#34d399', classic: '#16a34a', name: 'Emerald' },
  { hex: '#60a5fa', classic: '#2563eb', name: 'Blue' },
  { hex: '#f472b6', classic: '#db2777', name: 'Pink' },
  { hex: '#fbbf24', classic: '#d97706', name: 'Amber' },
  { hex: '#2dd4bf', classic: '#0d9488', name: 'Teal' },
  { hex: '#fb7185', classic: '#e11d48', name: 'Rose' },
  { hex: '#fb923c', classic: '#ea580c', name: 'Orange' },
  { hex: '#818cf8', classic: '#4f46e5', name: 'Indigo' },
]);

export const PAYMENT_MODE_ICONS = Object.freeze([
  '⚡', '💳', '🏧', '🏦', '👛', '💵', '🧾', '📱',
  '🍱', '🎁', '🔄', '🪙', '🪪', '✈️', '⛽', '🏷️',
]);

const CLASSIC_BY_HEX = new Map(
  PAYMENT_MODE_COLORS.map((c) => [c.hex.toLowerCase(), c.classic])
);

export const DEFAULT_PAYMENT_MODES = Object.freeze([
  { code: 'UPI', label: 'UPI', icon: '⚡', color: '#38bdf8', classicColor: '#2563eb', isDigital: true, isDefault: true, sortOrder: 1 },
  { code: 'CARD', label: 'Credit Card', icon: '💳', color: '#a78bfa', classicColor: '#7c3aed', isDigital: true, isDefault: true, sortOrder: 2 },
  { code: 'DEBIT_CARD', label: 'Debit Card', icon: '🏧', color: '#34d399', classicColor: '#16a34a', isDigital: true, isDefault: true, sortOrder: 3 },
  { code: 'BANK_TRANSFER', label: 'Bank Transfer', icon: '🏦', color: '#60a5fa', classicColor: '#0284c7', isDigital: true, isDefault: true, sortOrder: 4 },
  { code: 'WALLET', label: 'Wallet', icon: '👛', color: '#f472b6', classicColor: '#db2777', isDigital: true, isDefault: true, sortOrder: 5 },
  { code: 'CASH', label: 'Cash', icon: '💵', color: '#fbbf24', classicColor: '#d97706', isDigital: false, isDefault: true, sortOrder: 6 },
  { code: 'OTHER', label: 'Other', icon: '🧾', color: '#2dd4bf', classicColor: '#0d9488', isDigital: true, isDefault: true, sortOrder: 7 },
]);

export const UNSPECIFIED_PAYMENT_MODE = Object.freeze({
  code: 'UNSPECIFIED',
  label: 'Unspecified',
  shortLabel: 'Unspecified',
  icon: '•',
  color: '#94a3b8',
  classicColor: '#6b7280',
  isDigital: false,
});

const DEFAULT_BY_CODE = new Map(
  DEFAULT_PAYMENT_MODES.map((m) => [m.code, m])
);

/**
 * Humanize an arbitrary paymentChannel code such as "PLUXEE_MEAL_CARD" into
 * "Pluxee Meal Card" so deleted custom modes still read cleanly on old expenses.
 */
export function formatPaymentModeCode(code) {
  if (!code || typeof code !== 'string') return 'Unspecified';
  const trimmed = code.trim();
  if (!trimmed) return 'Unspecified';
  const builtin = DEFAULT_BY_CODE.get(trimmed.toUpperCase());
  if (builtin) return builtin.label;
  return trimmed
    .toLowerCase()
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function getClassicColorForHex(hex, fallback = '#2563eb') {
  if (!hex || typeof hex !== 'string') return fallback;
  const lower = hex.trim().toLowerCase();
  return CLASSIC_BY_HEX.get(lower) || lower;
}

/**
 * Build a lookup map keyed by uppercase paymentChannel code.
 * Saved user modes override default labels/icons/colors while preserving
 * fallback metadata for any default code the user deleted from their dropdown.
 */
export function buildPaymentModeMap(modes = []) {
  const map = new Map();
  for (const def of DEFAULT_PAYMENT_MODES) {
    map.set(def.code, {
      ...def,
      shortLabel: def.label,
    });
  }
  if (Array.isArray(modes)) {
    for (const mode of modes) {
      if (!mode || !mode.code) continue;
      const code = String(mode.code).trim().toUpperCase();
      if (!code) continue;
      const color = mode.color || '#38bdf8';
      const base = DEFAULT_BY_CODE.get(code);
      map.set(code, {
        ...base,
        ...mode,
        code,
        label: mode.label || base?.label || formatPaymentModeCode(code),
        shortLabel: mode.label || base?.label || formatPaymentModeCode(code),
        icon: mode.icon || base?.icon || '💳',
        color,
        classicColor: mode.classicColor || getClassicColorForHex(color, base?.classicColor || color),
        isDigital: mode.isDigital !== undefined ? Boolean(mode.isDigital) : base ? base.isDigital : true,
      });
    }
  }
  return map;
}

/**
 * Resolve display metadata (label, icon, color, isDigital) for any paymentChannel code.
 */
export function resolveModeDisplay(code, modeMap) {
  if (!code || typeof code !== 'string' || !code.trim()) {
    return UNSPECIFIED_PAYMENT_MODE;
  }
  const key = code.trim().toUpperCase();
  const lookup = modeMap instanceof Map ? modeMap : buildPaymentModeMap(modeMap);
  const found = lookup.get(key);
  if (found) return found;

  const label = formatPaymentModeCode(key);
  return {
    code: key,
    label,
    shortLabel: label,
    icon: '🏷️',
    color: '#94a3b8',
    classicColor: '#64748b',
    isDigital: true,
  };
}
