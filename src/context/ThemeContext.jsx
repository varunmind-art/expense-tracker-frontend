import { createContext, useState, useEffect, useContext } from 'react';
import {
  normalizeTheme,
  normalizeGlassPalette,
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

  const docState = getThemeDocumentState(theme, glassPalette);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', docState.isDark);
    root.classList.toggle('glass', docState.isGlass);
    root.dataset.glassPalette = docState.glassPalette;

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', docState.themeColor);
    }

    writeStorage('theme', docState.theme);
    writeStorage('glassPalette', docState.glassPalette);
  }, [docState.isDark, docState.isGlass, docState.glassPalette, docState.theme, docState.themeColor]);

  const setTheme = (nextTheme) => setThemeState(normalizeTheme(nextTheme));
  const setGlassPalette = (nextPalette) => setGlassPaletteState(normalizeGlassPalette(nextPalette));
  const toggleTheme = () => setThemeState((current) => getNextTheme(current));

  return (
    <ThemeContext.Provider
      value={{
        theme: docState.theme,
        setTheme,
        darkMode: docState.isDark,
        isGlass: docState.isGlass,
        glassPalette: docState.glassPalette,
        setGlassPalette,
        toggleTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useTheme = () => useContext(ThemeContext);
