/**
 * CalcCalc design tokens — single source of truth for colour, type, spacing and the
 * "handmade computing" look (hard ink shadows, 2px ink borders, checkered strip).
 *
 * Provenance: neutral/ink/paper/cream/mint/rose values were SAMPLED from the owner's
 * reference carousel (1170×2532 screenshots). The reference's dominant pink fill is
 * replaced by a blue tint (blue-first art direction); rose is kept only for
 * destructive / error / "falsified" states. The signature blue is the reference's
 * active-dot blue (#5465F6).
 *
 * Pure data: no React / React Native imports, so scripts (contrast check, brand
 * board, icon renderer) can import this file under plain Node.
 */

/** Raw palette (sampled). */
export const palette = {
  paper: '#F9F8F4',
  paperLift: '#FFFEFB', // keycaps / elevated
  ink: '#1C1B1A',
  inkSoft: '#55524C', // secondary text on paper
  cream: '#F9F2D3',
  mint: '#D4E7D9',
  rose: '#ECC7D1',
  roseInk: '#9A2A4B', // text on rose / paper for errors
  // signature blue family (blue-first)
  blueFill: '#C9D1FA', // card / strip fill (tint of signature blue)
  blue: '#5465F6', // signature blue — FILLS, dots, large display only (4.32:1 on paper)
  blueInk: '#3F4FE0', // blue TEXT on paper (5.80:1)
  blueDeep: '#2B37B8', // blue text on tinted fills
  // illustration extras (sampled from the reference illustrations)
  wood: '#BD7848',
  tan: '#D1A85B',
  dotInactive: '#DBDFE4',
} as const;

/** Surface themes (light "paper", dark "carbon"). */
export const themes = {
  paper: {
    id: 'paper',
    bg: palette.paper,
    surface: palette.paperLift,
    ink: palette.ink,
    inkSoft: palette.inkSoft,
    border: palette.ink,
    shadow: palette.ink,
    onAccent: palette.paper, // text on `accent` fill
    dotInactive: palette.dotInactive,
    danger: palette.rose,
    dangerInk: palette.roseInk,
  },
  carbon: {
    id: 'carbon',
    bg: '#141413',
    surface: '#1F1E1C',
    ink: '#F2EFE9',
    inkSoft: '#B5B0A6',
    border: '#F2EFE9',
    shadow: '#000000',
    onAccent: '#141413',
    dotInactive: '#3A3935',
    danger: '#5A2A3A',
    dangerInk: '#FFB3C6',
  },
} as const;

export type ThemeId = keyof typeof themes;
export type Theme = (typeof themes)[ThemeId];

/**
 * Colourways change the accent family only; ink/paper stay put so the look is
 * always recognisably CalcCalc. `fill` = card/strip fill, `accent` = fills & dots,
 * `accentInk` = TEXT in the accent hue (must pass AA on paper — see scripts/contrast).
 * Free: blueprint + (the Night theme). Pro: the rest.
 */
export const colorways = {
  blueprint: { id: 'blueprint', fill: '#C9D1FA', accent: '#5465F6', accentInk: '#3F4FE0', pro: false },
  strawberry: { id: 'strawberry', fill: '#ECC7D1', accent: '#D9577A', accentInk: '#B3335A', pro: true },
  mint: { id: 'mint', fill: '#D4E7D9', accent: '#3E9A6B', accentInk: '#1F6B45', pro: true },
  butter: { id: 'butter', fill: '#F9F2D3', accent: '#E5A000', accentInk: '#8B5000', pro: true },
  slate: { id: 'slate', fill: '#D9DEE4', accent: '#5B6B7F', accentInk: '#3B4A5C', pro: true },
} as const;

export type ColorwayId = keyof typeof colorways;
export const DEFAULT_COLORWAY: ColorwayId = 'blueprint';

/** The "handmade" geometry. */
export const geometry = {
  border: 2, // ink outline on cards, keys, pills (pt)
  borderThin: 1.5, // pills / tags
  shadow: { card: 5, key: 3, pill: 2 }, // hard offset, no blur
  radius: { card: 0, key: 0, pill: 999 }, // squares + pills, nothing in between
  strip: { cellWidth: 20, height: 16 }, // checkered header strip (ink / fill)
  hit: 44, // minimum touch target
} as const;

export const spacing = { 0: 0, 1: 4, 2: 8, 3: 12, 4: 16, 5: 24, 6: 32, 7: 48 } as const;

/**
 * Type. Display = Pixelify Sans, body = Courier Prime, script hints = Caveat.
 * Numerals in the calculator display use `mono` (verified fixed-width face — see
 * docs/font-coverage.md); never a proportional face.
 */
export const fonts = {
  display: { regular: 'PixelifySans_500Medium', bold: 'PixelifySans_700Bold' },
  body: { regular: 'CourierPrime_400Regular', bold: 'CourierPrime_700Bold' },
  script: { regular: 'Caveat_500Medium' },
  mono: { regular: 'CourierPrime_400Regular', bold: 'CourierPrime_700Bold' },
} as const;

export const typeScale = {
  hero: { family: fonts.display.bold, size: 40, line: 44 },
  h1: { family: fonts.display.bold, size: 32, line: 36 },
  h2: { family: fonts.display.bold, size: 24, line: 28 },
  h3: { family: fonts.display.bold, size: 18, line: 22 },
  body: { family: fonts.body.regular, size: 15, line: 22 },
  bodyBold: { family: fonts.body.bold, size: 15, line: 22 },
  small: { family: fonts.body.regular, size: 13, line: 18 },
  micro: { family: fonts.body.regular, size: 11, line: 14 },
  key: { family: fonts.display.bold, size: 22, line: 26 },
  digits: { family: fonts.mono.bold, size: 44, line: 50 },
  digitsSmall: { family: fonts.mono.regular, size: 22, line: 28 },
  script: { family: fonts.script.regular, size: 20, line: 22 },
} as const;

/** Motion + haptics vocabulary (kept here so web preview and native agree). */
export const motion = {
  press: { translate: 3, durationMs: 70 }, // key moves into its shadow
  spring: { damping: 14, stiffness: 220, mass: 0.8 },
  confettiPixels: 36,
} as const;

/** Pairs the app actually uses — scripts/contrast.mjs asserts these (WCAG AA). */
export const contrastPairs: Array<{ name: string; fg: string; bg: string; min: number }> = [
  { name: 'ink on paper', fg: palette.ink, bg: palette.paper, min: 7 },
  { name: 'inkSoft on paper', fg: palette.inkSoft, bg: palette.paper, min: 4.5 },
  { name: 'ink on blueFill', fg: palette.ink, bg: palette.blueFill, min: 7 },
  { name: 'ink on cream', fg: palette.ink, bg: palette.cream, min: 7 },
  { name: 'ink on mint', fg: palette.ink, bg: palette.mint, min: 7 },
  { name: 'ink on rose', fg: palette.ink, bg: palette.rose, min: 7 },
  { name: 'blueInk on paper (text)', fg: palette.blueInk, bg: palette.paper, min: 4.5 },
  { name: 'blueInk on paperLift (text)', fg: palette.blueInk, bg: palette.paperLift, min: 4.5 },
  { name: 'blueDeep on blueFill (text)', fg: palette.blueDeep, bg: palette.blueFill, min: 4.5 },
  { name: 'paper on blue (large keys, >=3)', fg: palette.paper, bg: palette.blue, min: 3 },
  { name: 'roseInk on paper (errors)', fg: palette.roseInk, bg: palette.paper, min: 4.5 },
  { name: 'carbon ink on bg', fg: themes.carbon.ink, bg: themes.carbon.bg, min: 7 },
  { name: 'carbon inkSoft on bg', fg: themes.carbon.inkSoft, bg: themes.carbon.bg, min: 4.5 },
  { name: 'carbon ink on surface', fg: themes.carbon.ink, bg: themes.carbon.surface, min: 7 },
  ...Object.values(colorways).map((c) => ({
    name: `colorway ${c.id}: accentInk on paper`,
    fg: c.accentInk,
    bg: palette.paper,
    min: 4.5,
  })),
  ...Object.values(colorways).map((c) => ({
    name: `colorway ${c.id}: ink on fill`,
    fg: palette.ink,
    bg: c.fill,
    min: 7,
  })),
];
