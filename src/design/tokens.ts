/**
 * CalcCalc design tokens — single source of truth for colour, type, spacing and the
 * "handmade computing" look (hard ink shadows, 2px ink borders, checkered strip).
 *
 * Provenance: neutral/ink/paper/cream/mint/rose values were SAMPLED from the owner's
 * reference carousel (1170×2532 screenshots). The base is that carousel's trio —
 * pink (`rose`), cream, mint — on paper with ink outlines. The signature blue is the
 * reference's active-dot blue (#5465F6) and is the single accent. Errors use coral,
 * so pink stays a friendly base colour.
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
  rose: '#ECC7D1', // the reference pink: base card fill + checker strip
  roseInk: '#9A2A4B', // pink-family text on paper
  brandRose: '#E46F93', // the logo's small "c" (fills only)
  coral: '#F6C4B5', // error / destructive fill
  coralInk: '#A3271B', // error text on paper
  // signature blue family (the one accent)
  blueFill: '#C9D1FA', // card / strip fill (tint of signature blue)
  blue: '#5465F6', // signature blue — FILLS, dots, large display only (4.32:1 on paper)
  blueInk: '#3F4FE0', // blue TEXT on paper (5.80:1)
  blueDeep: '#2B37B8', // blue text on tinted fills
  // illustration extras (sampled from the reference illustrations)
  wood: '#BD7848',
  tan: '#D1A85B',
  dotInactive: '#DBDFE4',
  // tool colours: one pastel per tool, so a tool is recognisable by colour before its name is read.
  // All sit at the same lightness as the trio above (ink >= 11:1, soft ink >= 5:1 on each).
  sky: '#C5E3F6',
  lilac: '#DDD0F5',
  peach: '#FAD4B4',
  butter: '#F7E08A',
  sage: '#CFE3B4',
  aqua: '#BFE8DF',
  blush: '#F9C9C0',
  orchid: '#EFCDEF',
  sand: '#E8DCC3',
  lime: '#E4EDA6',
  apricot: '#F0C987',
  teal: '#9FD3D0',
  iris: '#CDBFEF',
  khaki: '#D9D09A',
} as const;

/**
 * One fixed fill per tool. The same colour is used on the tool's home tile, its row chip, its own
 * screen and its share card, so colour works as a landmark ("money is the green one").
 *
 * `null` = the brand fill of the chosen colourway (pink by default). The calculator is the app's
 * home tool, so it is the one tool that follows the colourway; a colourway also sets the accent
 * (links, the selected pill, the = key) and the fill of everything that is not a tool (the Pro
 * card, settings). No tool colour here is also a colourway fill, so the calculator never ends up
 * the same colour as its neighbour, whichever colourway is on.
 *
 * Keys are module ids (see registry.ts); tests check every module has an entry and that all tools
 * differ in every colourway.
 */
export const toolFills: Record<string, string | null> = {
  calculator: null,
  cooking: palette.peach,
  build: palette.sky,
  money: palette.sage,
  school: palette.butter,
  fractions: palette.lilac,
  lab: palette.aqua,
  discrete: palette.orchid,
  calc101: palette.blush,
  calc102: palette.sand,
  calc103: palette.lime,
  loans: palette.apricot,
  dates: palette.teal,
  health: palette.iris,
  grades: palette.khaki,
};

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
    danger: palette.coral,
    dangerInk: palette.coralInk,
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
 * `accentInkNight` = the same on the night theme: a light tint, readable on carbon as text and as a fill under dark ink.
 * Free: zine + (the Night theme). Pro: the rest.
 */
export const colorways = {
  zine: { id: 'zine', fill: '#ECC7D1', accent: '#5465F6', accentInk: '#3F4FE0', accentInkNight: '#9AA5FF', pro: false },
  blueprint: { id: 'blueprint', fill: '#C9D1FA', accent: '#5465F6', accentInk: '#3F4FE0', accentInkNight: '#9AA5FF', pro: true },
  strawberry: { id: 'strawberry', fill: '#ECC7D1', accent: '#D9577A', accentInk: '#B3335A', accentInkNight: '#FF9BB6', pro: true },
  mint: { id: 'mint', fill: '#D4E7D9', accent: '#3E9A6B', accentInk: '#1F6B45', accentInkNight: '#7FD3A6', pro: true },
  butter: { id: 'butter', fill: '#F9F2D3', accent: '#E5A000', accentInk: '#8B5000', accentInkNight: '#F0B840', pro: true },
  slate: { id: 'slate', fill: '#D9DEE4', accent: '#5B6B7F', accentInk: '#3B4A5C', accentInkNight: '#AEBCD0', pro: true },
} as const;

export type ColorwayId = keyof typeof colorways;
export const DEFAULT_COLORWAY: ColorwayId = 'zine';

/** The "handmade" geometry. */
export const geometry = {
  border: 2, // ink outline on cards, keys, pills (pt)
  borderThin: 1.5, // pills / tags
  shadow: { card: 5, key: 3, pill: 2 }, // hard offset, no blur
  radius: { card: 0, key: 0, pill: 999, sheet: 28 }, // squares + pills; a sheet's top corners are the one iOS shape
  strip: { cellWidth: 20, height: 16 }, // checkered header strip (ink / pink)
  hit: 44, // minimum touch target
} as const;

export const spacing = { 0: 0, 1: 4, 2: 8, 3: 12, 4: 16, 5: 24, 6: 32, 7: 48 } as const;

/**
 * Type. Display = Pixelify Sans, body = Courier Prime, script hints = Caveat.
 * Numerals in the calculator display use `mono` (verified fixed-width face — see
 * docs/font-coverage.md); never a proportional face.
 */
export const fonts = {
  // Regular on purpose, for both names: in the bold weight the opening of C, c and e closes to a hairline and
  // "calcCalc" reads as "oaloOalo". Never set digits in this face either (its 2 reads as 8).
  display: { regular: 'PixelifySans_400Regular', bold: 'PixelifySans_400Regular' },
  body: { regular: 'CourierPrime_400Regular', bold: 'CourierPrime_700Bold' },
  script: { regular: 'Caveat_500Medium' },
  mono: { regular: 'CourierPrime_400Regular', bold: 'CourierPrime_700Bold' },
  /** Logic and calculus symbols (¬ ∧ ∨ → ↔ ∫ ∂): none of the three faces above has them. */
  symbol: { bold: 'JetBrainsMono_700Bold' },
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
  // The house style: short, stepped, hard stops. Things click into place like print, they do not float.
  press: { translate: 3, durationMs: 50, nudge: 2, bounce: 0.25 }, // a face moves into its shadow; bounce = overshoot on the way back
  release: { durationMs: 90, settleMs: 60 },
  enter: { rise: 10, durationMs: 160, staggerMs: 45, maxStagger: 8 }, // things arriving on a screen
  land: { scale: 1.08, durationMs: 180 }, // an answer arriving
  wobble: { degrees: 3, everyMs: 2600 }, // drawings shift like a two-frame flipbook
  spring: { damping: 14, stiffness: 220, mass: 0.8 }, // legacy; nothing new should use it, use `settle` or `tell`
  confettiPixels: 36,

  // ---- Three tiers of motion (docs/design/calcCalc-design-brief.md section 5) ----
  /** Tier 1, instant: digit / operator / delete keys. A press state only, 3 pt in 50 ms, no spring, no bounce. */
  tier1: { translate: 3, durationMs: 50 },
  /**
   * Tier 2, settle: state changes (pills, tabs, knobs, swatches, steppers): one spring, bounce at most 0.15, about 200 ms.
   * The spring numbers (Reanimated mass / stiffness / damping) are set BY HAND as a starting point. They are NOT derived
   * from Apple's duration-and-bounce scale (no verified conversion exists) and are NOT yet tuned on a device.
   */
  settle: { mass: 1, stiffness: 400, damping: 34, bounce: 0.15, approxMs: 200 },
  /**
   * Tier 3, tell: results, sheets, teaching moments: bounce up to 0.3, 250 to 450 ms, may travel, always skippable.
   * Same note as `settle`: set by hand, not derived, not yet tuned on a device.
   */
  tell: { mass: 1, stiffness: 250, damping: 22, bounce: 0.3, approxMs: 360 },
  /**
   * The hard shadow offset (pt). It never blurs. A key rests at 3 and drops to 0 when pressed; a card rests at 5 and
   * lifts to 8 when picked up; the face moves so the shadow stays anchored to the table.
   */
  shadow: { rest: { card: 5, key: 3, pill: 2 }, lift: { card: 8, key: 5 } },
} as const;

/** Pairs the app actually uses — scripts/contrast.mjs asserts these (WCAG AA). */
export const contrastPairs: { name: string; fg: string; bg: string; min: number }[] = [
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
  { name: 'roseInk on paper', fg: palette.roseInk, bg: palette.paper, min: 4.5 },
  { name: 'coralInk on paper (errors)', fg: palette.coralInk, bg: palette.paper, min: 4.5 },
  { name: 'ink on coral', fg: palette.ink, bg: palette.coral, min: 7 },
  { name: 'carbon ink on bg', fg: themes.carbon.ink, bg: themes.carbon.bg, min: 7 },
  { name: 'carbon inkSoft on bg', fg: themes.carbon.inkSoft, bg: themes.carbon.bg, min: 4.5 },
  { name: 'carbon ink on surface', fg: themes.carbon.ink, bg: themes.carbon.surface, min: 7 },
  ...[...new Set(Object.values(toolFills).filter((f): f is string => f !== null))].flatMap((bg) => [
    { name: `tool fill ${bg}: ink`, fg: palette.ink, bg, min: 7 },
    { name: `tool fill ${bg}: soft ink`, fg: palette.inkSoft, bg, min: 4.5 },
  ]),
  ...Object.values(colorways).map((c) => ({
    name: `colorway ${c.id}: accentInk on paper`,
    fg: c.accentInk,
    bg: palette.paper,
    min: 4.5,
  })),
  ...Object.values(colorways).flatMap((c) => [
    { name: `colorway ${c.id}: night accent text on bg`, fg: c.accentInkNight, bg: themes.carbon.bg, min: 4.5 },
    { name: `colorway ${c.id}: night accent text on surface`, fg: c.accentInkNight, bg: themes.carbon.surface, min: 4.5 },
    { name: `colorway ${c.id}: night label on accent button`, fg: themes.carbon.onAccent, bg: c.accentInkNight, min: 4.5 },
  ]),
  ...Object.values(colorways).map((c) => ({
    name: `colorway ${c.id}: ink on fill`,
    fg: palette.ink,
    bg: c.fill,
    min: 7,
  })),
];
