export const THEMES = Object.freeze(['light', 'dark', 'glass']);
export const GLASS_PALETTES = Object.freeze(['aurora', 'fintech']);
export const DASHBOARD_LOOKS = Object.freeze(['new', 'classic']);

export const THEME_COLORS = Object.freeze({
  light: '#2563EB',
  dark: '#111827',
  glass: '#0b1326',
});

export function normalizeTheme(value) {
  if (typeof value === 'string') {
    const clean = value.trim().toLowerCase();
    if (THEMES.includes(clean)) return clean;
  }
  return 'light';
}

export function normalizeGlassPalette(value) {
  if (typeof value === 'string') {
    const clean = value.trim().toLowerCase();
    if (GLASS_PALETTES.includes(clean)) return clean;
  }
  return 'aurora';
}

export function normalizeDashboardLook(value) {
  if (typeof value === 'string') {
    const clean = value.trim().toLowerCase();
    if (clean === 'old' || clean === 'classic') return 'classic';
    if (clean === 'new' || clean === 'ledger') return 'new';
  }
  return 'new';
}

export function getNextTheme(current) {
  const normalized = normalizeTheme(current);
  const idx = THEMES.indexOf(normalized);
  return THEMES[(idx + 1) % THEMES.length];
}

export function getThemeDocumentState(theme, glassPalette, dashboardLook = 'new') {
  const resolvedTheme = normalizeTheme(theme);
  const resolvedPalette = normalizeGlassPalette(glassPalette);
  const resolvedLook = normalizeDashboardLook(dashboardLook);
  return {
    theme: resolvedTheme,
    glassPalette: resolvedPalette,
    dashboardLook: resolvedLook,
    isClassicLook: resolvedLook === 'classic',
    isDark: resolvedTheme !== 'light',
    isGlass: resolvedTheme === 'glass',
    themeColor: THEME_COLORS[resolvedTheme],
  };
}
