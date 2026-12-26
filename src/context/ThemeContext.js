import { createContext, useContext, useEffect, useState } from 'react';
import { Appearance } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { lightColors, darkColors } from '../../assets/theme';
import { getSetting, setSetting } from '../db/queries';

const ThemeContext = createContext({
  mode: 'light',
  isDark: false,
  colors: lightColors,
  setTheme: () => {},
});

export function ThemeProvider({ children }) {
  const db = useSQLiteContext();
  const [mode, setMode] = useState('light');

  useEffect(() => {
    Appearance.setColorScheme('light');
    getSetting(db, 'theme').then((saved) => {
      if (saved === 'dark' || saved === 'light') {
        setMode(saved);
        Appearance.setColorScheme(saved);
      }
    });
  }, [db]);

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
