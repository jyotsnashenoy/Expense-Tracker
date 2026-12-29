import { createContext, useContext, useEffect, useState } from 'react';
import { Appearance } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { lightColors, darkColors, fonts, TEXT_SCALES, scaleType } from '../../assets/theme';
import { setSetting } from '../db/queries';

const ThemeContext = createContext({
  mode: 'light',
  isDark: false,
  colors: lightColors,
  fonts,
  textSize: 'default',
  type: scaleType(1),
  setTheme: () => {},
  setTextSize: () => {},
});

const readSavedThemeSync = (db) => {
  try {
    const row = db.getFirstSync('SELECT value FROM settings WHERE key = ?', ['theme']);
    if (row?.value === 'dark' || row?.value === 'light') return row.value;
  } catch {}
  return 'light';
};

const readSavedTextSizeSync = (db) => {
  try {
    const row = db.getFirstSync('SELECT value FROM settings WHERE key = ?', ['textSize']);
    if (row?.value === 'small' || row?.value === 'default' || row?.value === 'large') return row.value;
  } catch {}
  return 'default';
};

export function ThemeProvider({ children }) {
  const db = useSQLiteContext();
  const [mode, setMode] = useState(() => {
    const initial = readSavedThemeSync(db);
    Appearance.setColorScheme(initial);
    return initial;
  });
  const [textSize, setTextSizeState] = useState(() => readSavedTextSizeSync(db));

  useEffect(() => {
    Appearance.setColorScheme(mode);
  }, [mode]);

  const setTheme = async (next) => {
    setMode(next);
    Appearance.setColorScheme(next);
    await setSetting(db, 'theme', next);
  };

  const setTextSize = async (next) => {
    setTextSizeState(next);
    await setSetting(db, 'textSize', next);
  };

  const isDark = mode === 'dark';
  const colors = isDark ? darkColors : lightColors;
  const type = scaleType(TEXT_SCALES[textSize] || 1);

  return (
    <ThemeContext.Provider value={{ mode, isDark, colors, fonts, textSize, type, setTheme, setTextSize }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
