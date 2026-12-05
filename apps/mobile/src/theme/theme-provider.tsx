'use client';

import { createContext, useContext, useState, type PropsWithChildren } from 'react';
import { useColorScheme } from 'react-native';
import { palettes, resolveColorMode, type ColorMode, type Palette, type ThemePreference } from './tokens';

interface ThemeContextValue {
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
  mode: ColorMode;
  colors: Palette;
}
const ThemeContext = createContext<ThemeContextValue | null>(null);

export function AppThemeProvider({ children }: PropsWithChildren) {
  const [preference, setPreference] = useState<ThemePreference>('system');
  const system = useColorScheme();
  const mode = resolveColorMode(preference, system);
  return <ThemeContext.Provider value={{ preference, setPreference, mode, colors: palettes[mode] }}>
    {children}
  </ThemeContext.Provider>;
}

export function useAppTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('AppThemeProvider is required.');
  return context;
}
