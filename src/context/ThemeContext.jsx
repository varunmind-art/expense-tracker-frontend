import { createContext, useState, useEffect, useContext } from 'react';
import {
  normalizeTheme,
  normalizeGlassPalette,
  normalizeDashboardLook,
  getNextTheme,
  getThemeDocumentState,
} from '../utils/theme';

const ThemeContext = createContext();

const readStorage = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const writeStorage = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota / private-browsing errors.
  }
};

export const ThemeProvider = ({ children }) => {
  const [theme, setThemeState] = useState(() => normalizeTheme(readStorage('theme')));
  const [glassPalette, setGlassPaletteState] = useState(() =>
    normalizeGlassPalette(readStorage('glassPalette'))
  );
  const [dashboardLook, setDashboardLookState] = useState(() =>
    normalizeDashboardLook(readStorage('dashboardLook'))
  );
  const [livePulse, setLivePulseState] = useState(() => {
    const stored = readStorage('livePulse');
    return stored === null ? true : stored === 'true';
  });
  const [energyMood, setEnergyMood] = useState('neutral');

  const docState = getThemeDocumentState(theme, glassPalette, dashboardLook);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', docState.isDark);
    root.classList.toggle('glass', docState.isGlass);
    root.classList.toggle('ui-classic', docState.isClassicLook);
    root.dataset.glassPalette = docState.glassPalette;
    root.dataset.uiLook = docState.dashboardLook;
    root.dataset.livePulse = livePulse ? 'on' : 'off';
    root.dataset.energyMood = energyMood;

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', docState.themeColor);
    }

    writeStorage('theme', docState.theme);
    writeStorage('glassPalette', docState.glassPalette);
    writeStorage('dashboardLook', docState.dashboardLook);
    writeStorage('livePulse', String(livePulse));
  }, [
    docState.isDark,
    docState.isGlass,
    docState.isClassicLook,
    docState.glassPalette,
    docState.dashboardLook,
    docState.theme,
    docState.themeColor,
    livePulse,
    energyMood,
  ]);

  const setTheme = (nextTheme) => setThemeState(normalizeTheme(nextTheme));
  const setGlassPalette = (nextPalette) => setGlassPaletteState(normalizeGlassPalette(nextPalette));
  const setDashboardLook = (nextLook) => setDashboardLookState(normalizeDashboardLook(nextLook));
  const toggleDashboardLook = () =>
    setDashboardLookState((current) => (normalizeDashboardLook(current) === 'classic' ? 'new' : 'classic'));
  const toggleTheme = () => setThemeState((current) => getNextTheme(current));
  const setLivePulse = (next) => setLivePulseState(Boolean(next));
  const toggleLivePulse = () => setLivePulseState((current) => !current);

  return (
    <ThemeContext.Provider
      value={{
        theme: docState.theme,
        setTheme,
        darkMode: docState.isDark,
        isGlass: docState.isGlass,
        glassPalette: docState.glassPalette,
        setGlassPalette,
        dashboardLook: docState.dashboardLook,
        isClassicLook: docState.isClassicLook,
        setDashboardLook,
        toggleDashboardLook,
        toggleTheme,
        livePulse,
        setLivePulse,
        toggleLivePulse,
        energyMood,
        setEnergyMood,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useTheme = () => useContext(ThemeContext);
