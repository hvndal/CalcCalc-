import React, { createContext, useContext, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { colorways, geometry, themes, toolFills, type ColorwayId, type Theme, type ThemeId } from '../design/tokens';
import { useSettings } from '../state/settings';

export interface ResolvedTheme {
  themeId: ThemeId;
  /** The saved colourway. `fill` can be a tool's colour; gradients that follow the colourway read this. */
  colorwayId: ColorwayId;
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
    return { themeId, colorwayId: colorway in colorways ? colorway : 'zine', t: themes[themeId], fill: cw.fill, accent: cw.accent, accentInk: themeId === 'carbon' ? cw.accentInkNight : cw.accentInk };
  }, [theme, colorway, scheme]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** The tool whose screen we are inside, if any (set by `withTool`). */
const ToolCtx = createContext<string | null>(null);

/** A tool's own colour; the calculator (and anything unknown) takes the colourway's brand fill. */
export function toolFillOf(id: string, brandFill: string): string {
  return toolFills[id] ?? brandFill;
}

/**
 * Inside a tool's screen `fill` is that tool's colour, so every card and pill on the screen picks
 * it up without being told. Everywhere else (home, settings, paywall) it is the colourway's fill.
 */
export function useTheme(): ResolvedTheme {
  const v = useContext(Ctx);
  const tool = useContext(ToolCtx);
  if (!v) throw new Error('useTheme outside ThemeProvider');
  return useMemo(() => (tool ? { ...v, fill: toolFillOf(tool, v.fill) } : v), [v, tool]);
}

/** The colourway's fill, whatever screen we are on. */
export function useBrandFill(): string {
  const v = useContext(Ctx);
  if (!v) throw new Error('useBrandFill outside ThemeProvider');
  return v.fill;
}

/** Wraps a tool's route component so the whole screen is in that tool's colour. */
export function withTool<P extends object>(id: string, Component: React.ComponentType<P>) {
  function Tool(props: P) {
    return (
      <ToolCtx.Provider value={id}>
        <Component {...props} />
      </ToolCtx.Provider>
    );
  }
  Tool.displayName = `Tool(${id})`;
  return Tool;
}

export { geometry };
