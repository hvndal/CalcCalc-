/**
 * Shared helpers + colour contract for ALL CalcCalc illustrations.
 *
 * Illustrations are PURE FUNCTIONS that return an SVG **string** (framework-agnostic):
 *  - the app renders them with react-native-svg's <SvgXml xml={...} />
 *  - Playwright/brand-board renders the same string in a browser
 * They take resolved colours (`ArtColors`) so they follow the active theme + colourway.
 * No React / React Native imports here — keep it that way.
 */
import { colorways, DEFAULT_COLORWAY, palette, themes, type ColorwayId, type ThemeId } from '../tokens.ts';

export interface ArtColors {
  ink: string; // outlines + hard shadows
  paper: string; // lightest surface
  fill: string; // colourway fill (pink by default)
  accent: string; // colourway accent (fills only)
  accentInk: string; // colourway text accent
  cream: string;
  mint: string;
  rose: string;
  wood: string;
  tan: string;
  shadow: string; // hard-shadow colour
}

export function artColors(themeId: ThemeId = 'paper', colorwayId: ColorwayId = DEFAULT_COLORWAY): ArtColors {
  const t = themes[themeId];
  const c = colorways[colorwayId];
  return {
    ink: t.ink === palette.ink ? palette.ink : t.border,
    paper: themeId === 'paper' ? palette.paper : t.surface,
    fill: c.fill,
    accent: c.accent,
    accentInk: c.accentInk,
    cream: palette.cream,
    mint: palette.mint,
    rose: palette.rose,
    wood: palette.wood,
    tan: palette.tan,
    shadow: t.shadow,
  };
}

/** Stroke width for outlines in the default 240-unit artboard (≈2 pt when drawn at 120 pt). */
export const STROKE = 4;
/** Hard offset shadow in artboard units (no blur, ever). */
export const SHADOW = 8;

/** Wrap artwork in an <svg>. Default artboard is 240×240; pass other w/h for non-square art. */
export function svg(body: string, w = 240, h = 240): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" fill="none" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;
}

/**
 * Draw `shape` (an SVG fragment such as `<path d="…"/>` — WITHOUT fill/stroke attrs) with
 * the CalcCalc look: flat fill, ink outline, hard ink offset shadow.
 */
export function solid(
  shape: string,
  c: Pick<ArtColors, 'ink' | 'shadow'>,
  fill: string,
  opts: { shadow?: boolean; stroke?: number; dx?: number; dy?: number } = {},
): string {
  const { shadow = true, stroke = STROKE, dx = SHADOW, dy = SHADOW } = opts;
  const sh = shadow ? `<g transform="translate(${dx} ${dy})" fill="${c.shadow}" stroke="${c.shadow}" stroke-width="${stroke}">${shape}</g>` : '';
  return `${sh}<g fill="${fill}" stroke="${c.ink}" stroke-width="${stroke}">${shape}</g>`;
}

/** Unicode-free fraction label helper for art captions (e.g. 1/3 → "1/3"). */
export const fracLabel = (num: number, den: number) => (den === 1 ? `${num}` : `${num}/${den}`);

/** The kinds of ingredient the cooking art knows how to colour/texture. */
export type IngredientKind =
  | 'water'
  | 'milk'
  | 'flour'
  | 'sugar'
  | 'butter'
  | 'oil'
  | 'honey'
  | 'rice'
  | 'cocoa'
  | 'generic';

export function ingredientColor(kind: IngredientKind, c: ArtColors): string {
  switch (kind) {
    case 'water': return c.fill;
    case 'milk': return c.paper;
    case 'flour': return c.cream;
    case 'sugar': return c.paper;
    case 'butter': return '#F5D86B';
    case 'oil': return c.tan;
    case 'honey': return '#E5A000';
    case 'rice': return c.paper;
    case 'cocoa': return '#8A5A44';
    default: return c.mint;
  }
}

/** Every illustration module exports functions of this general shape. */
export type Art<O = object> = (opts: O & { colors: ArtColors }) => string;
