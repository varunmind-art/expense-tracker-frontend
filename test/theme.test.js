import test from 'node:test';
import assert from 'node:assert/strict';
import {
  THEMES,
  GLASS_PALETTES,
  DASHBOARD_LOOKS,
  normalizeTheme,
  normalizeGlassPalette,
  normalizeDashboardLook,
  getNextTheme,
  getThemeDocumentState,
} from '../src/utils/theme.js';
import { getChartTheme, GLASS_EXPENSE_COLORS } from '../src/utils/chartTheme.js';

test('normalizeTheme accepts light, dark, glass and falls back to light', () => {
  assert.deepEqual(THEMES, ['light', 'dark', 'glass']);
  assert.equal(normalizeTheme('light'), 'light');
  assert.equal(normalizeTheme('DARK'), 'dark');
  assert.equal(normalizeTheme(' glass '), 'glass');
  assert.equal(normalizeTheme('invalid'), 'light');
  assert.equal(normalizeTheme(null), 'light');
});

test('normalizeGlassPalette accepts aurora and fintech and falls back to aurora', () => {
  assert.deepEqual(GLASS_PALETTES, ['aurora', 'fintech']);
  assert.equal(normalizeGlassPalette('aurora'), 'aurora');
  assert.equal(normalizeGlassPalette('FINTECH'), 'fintech');
  assert.equal(normalizeGlassPalette('unknown'), 'aurora');
  assert.equal(normalizeGlassPalette(undefined), 'aurora');
});

test('getNextTheme cycles light -> dark -> glass -> light', () => {
  assert.equal(getNextTheme('light'), 'dark');
  assert.equal(getNextTheme('dark'), 'glass');
  assert.equal(getNextTheme('glass'), 'light');
  assert.equal(getNextTheme('unknown'), 'dark');
});

test('getThemeDocumentState enables dark fallback alongside glass mode and sets themeColor', () => {
  const light = getThemeDocumentState('light', 'fintech');
  assert.equal(light.isDark, false);
  assert.equal(light.isGlass, false);
  assert.equal(light.themeColor, '#2563EB');

  const dark = getThemeDocumentState('dark', 'aurora');
  assert.equal(dark.isDark, true);
  assert.equal(dark.isGlass, false);
  assert.equal(dark.themeColor, '#111827');

  const glass = getThemeDocumentState('glass', 'fintech');
  assert.equal(glass.isDark, true);
  assert.equal(glass.isGlass, true);
  assert.equal(glass.glassPalette, 'fintech');
  assert.equal(glass.themeColor, '#0b1326');
});

test('getChartTheme returns frosted glass tooltip and palette-aware accent colors', () => {
  assert.ok(GLASS_EXPENSE_COLORS.length >= 8);

  const aurora = getChartTheme({ isGlass: true, darkMode: true, glassPalette: 'aurora' });
  const fintech = getChartTheme({ isGlass: true, darkMode: true, glassPalette: 'fintech' });
  const light = getChartTheme({ isGlass: false, darkMode: false });

  assert.equal(aurora.tooltipStyle.backdropFilter, 'blur(16px)');
  assert.notEqual(aurora.accentStart, fintech.accentStart);
  assert.equal(light.tooltipStyle.backgroundColor, '#FFFFFF');
});

test('normalizeDashboardLook accepts new/classic/old and falls back to new', () => {
  assert.deepEqual(DASHBOARD_LOOKS, ['new', 'classic']);
  assert.equal(normalizeDashboardLook('new'), 'new');
  assert.equal(normalizeDashboardLook('classic'), 'classic');
  assert.equal(normalizeDashboardLook('OLD'), 'classic');
  assert.equal(normalizeDashboardLook('ledger'), 'new');
  assert.equal(normalizeDashboardLook('unknown'), 'new');
  assert.equal(normalizeDashboardLook(null), 'new');

  const classicState = getThemeDocumentState('glass', 'aurora', 'classic');
  assert.equal(classicState.dashboardLook, 'classic');
  assert.equal(classicState.isClassicLook, true);

  const newState = getThemeDocumentState('light', 'aurora', 'new');
  assert.equal(newState.dashboardLook, 'new');
  assert.equal(newState.isClassicLook, false);

  const classicChart = getChartTheme({ isGlass: false, darkMode: false, uiLook: 'classic' });
  const newChart = getChartTheme({ isGlass: false, darkMode: false, uiLook: 'new' });
  assert.notEqual(classicChart.accentStroke, newChart.accentStroke);
});
