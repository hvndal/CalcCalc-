import React, { createContext, useContext, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { colorways, geometry, themes, type Theme, type ThemeId } from '../design/tokens';
import { useSettings } from '../state/settings';

export interface ResolvedTheme {
  themeId: ThemeId;
  t: Theme;
  fill: string;
  accent: string;
  accentInk: string;
}

const Ctx = createContext<ResolvedTheme | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const scheme = useColorScheme();
  const theme = useSettings((s) => s.theme);
  const colorway = useSettings((s) => s.colorway);
  const value = useMemo<ResolvedTheme>(() => {
    const themeId: ThemeId = theme === 'system' ? (scheme === 'dark' ? 'carbon' : 'paper') : theme;
    const cw = colorways[colorway] ?? colorways.zine;
    return { themeId, t: themes[themeId], fill: cw.fill, accent: cw.accent, accentInk: cw.accentInk };
  }, [theme, colorway, scheme]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useTheme(): ResolvedTheme {
  const v = useContext(Ctx);
  if (!v) throw new Error('useTheme outside ThemeProvider');
  return v;
}

export { geometry };
