import { createContext, useContext, useEffect, useState } from 'react';
import { Appearance } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { lightColors, darkColors } from '../../assets/theme';
import { setSetting } from '../db/queries';

const ThemeContext = createContext({
  mode: 'light',
  isDark: false,
  colors: lightColors,
  setTheme: () => {},
});

const readSavedThemeSync = (db) => {
  try {
    const row = db.getFirstSync('SELECT value FROM settings WHERE key = ?', ['theme']);
    if (row?.value === 'dark' || row?.value === 'light') return row.value;
  } catch {}
  return 'light';
};

export function ThemeProvider({ children }) {
  const db = useSQLiteContext();
  const [mode, setMode] = useState(() => {
    const initial = readSavedThemeSync(db);
    Appearance.setColorScheme(initial);
    return initial;
  });

  useEffect(() => {
    Appearance.setColorScheme(mode);
  }, [mode]);

  const setTheme = async (next) => {
    setMode(next);
    Appearance.setColorScheme(next);
    await setSetting(db, 'theme', next);
  };

  const isDark = mode === 'dark';
  const colors = isDark ? darkColors : lightColors;

  return (
    <ThemeContext.Provider value={{ mode, isDark, colors, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
