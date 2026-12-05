export const THEMES = Object.freeze(['light', 'dark', 'glass']);
export const GLASS_PALETTES = Object.freeze(['aurora', 'fintech']);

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

export function getNextTheme(current) {
  const normalized = normalizeTheme(current);
  const idx = THEMES.indexOf(normalized);
  return THEMES[(idx + 1) % THEMES.length];
}

export function getThemeDocumentState(theme, glassPalette) {
  const resolvedTheme = normalizeTheme(theme);
  const resolvedPalette = normalizeGlassPalette(glassPalette);
  return {
    theme: resolvedTheme,
    glassPalette: resolvedPalette,
    isDark: resolvedTheme !== 'light',
    isGlass: resolvedTheme === 'glass',
    themeColor: THEME_COLORS[resolvedTheme],
  };
}
