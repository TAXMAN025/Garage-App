import { type ColorScheme, type SemanticColors, semanticColors } from '@garage/ui-tokens';
import { createContext, type ReactNode, useContext, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';

export type SchemeOverride = ColorScheme | null;

interface ThemeValue {
  scheme: ColorScheme;
  colors: SemanticColors;
  /** null = follow the system. Used by the dev UI Kit screen. */
  override: SchemeOverride;
  setOverride: (scheme: SchemeOverride) => void;
}

const ThemeContext = createContext<ThemeValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  // Light by default: the design is built light-first; Settings can switch to dark or system.
  const [override, setOverride] = useState<SchemeOverride>('light');
  const scheme: ColorScheme = override ?? (system === 'dark' ? 'dark' : 'light');

  const value = useMemo<ThemeValue>(
    () => ({ scheme, colors: semanticColors[scheme], override, setOverride }),
    [scheme, override],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useTheme must be used inside <ThemeProvider>');
  return value;
}
