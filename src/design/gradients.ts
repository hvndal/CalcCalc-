/**
 * CalcCalc gradients, as typed specs.
 *
 * Source: docs/design/gradients.json, bundled as ./gradients.json (a test keeps the two identical) (the Figma paint styles read back by the design review). The JSON covers the
 * zine colourway fully and the other five only in part, so every colourway-dependent spec here is a small PURE
 * function of the colourway's colours, and the tests check each function against the JSON entries that exist
 * (zine for all of them, the six `riso/<colourway>/linear` entries, the mint inline entries).
 *
 * Pure data and maths: no React / React Native imports, so the tests and the scripts can load it under plain Node.
 * Hard shadows and 2 pt ink borders are NOT gradients and are never touched here.
 */
import raw from './gradients.json';
import { contrast } from '../ui/paywallPlan';
import { colorways, palette, themes, toolFills, type ColorwayId, type ThemeId } from './tokens';

// ---------------------------------------------------------------------------------------------------------------
// types

export interface GradientStop { hex: string; alpha: number; pos: number }
/** A linear gradient in the CSS convention: 180 = top to bottom, 135 = top-left to bottom-right, 90 = left to right. */
export interface LinearSpec { angleDeg: number; stops: GradientStop[] }
export interface Point { x: number; y: number }
export interface AuroraBlob { hex: string; cx: number; cy: number; r: number }
/** Soft mesh: radial blobs over a solid page colour. `opacity` is the strength of every blob at its centre. */
export interface AuroraSpec { base: string; blobs: AuroraBlob[]; opacity: number }

interface RawEntry {
  name: string;
  type: string;
  angleDeg?: number;
  stops?: GradientStop[];
  base?: string;
  blobs?: AuroraBlob[];
  contrast?: { on: string; text?: string; backdropStops?: string[]; worstRatio?: number; required?: number; pass?: boolean; note?: string }[];
  svg?: { x1: number; y1: number; x2: number; y2: number };
}

/** Every entry of gradients.json. */
export const RAW_GRADIENTS = raw.gradients as unknown as RawEntry[];

/** One JSON entry by its Figma name; throws on a name that is not there, so a typo cannot silently fall back. */
export function rawGradient(name: string): RawEntry {
  const e = RAW_GRADIENTS.find((g) => g.name === name);
  if (!e) throw new Error(`gradients.json has no entry "${name}"`);
  return e;
}

function linearOf(name: string): LinearSpec {
  const e = rawGradient(name);
  if (e.type !== 'linear' || e.angleDeg === undefined || !e.stops) throw new Error(`"${name}" is not a linear gradient`);
  return { angleDeg: e.angleDeg, stops: e.stops.map((s) => ({ ...s })) };
}

// ---------------------------------------------------------------------------------------------------------------
// angle -> start / end

const r4 = (n: number) => Math.round(n * 1e4) / 1e4 + 0; // + 0 turns -0 into 0

/**
 * A CSS angle as the start and end points of a gradient line in unit-box coordinates (0..1, y pointing down), which is
 * what expo-linear-gradient (and SVG objectBoundingBox) take. The line is centred on the box and as long as the CSS
 * spec says (|sin| + |cos|), so the corners get exactly the first and last stop: 180 gives (.5,0)->(.5,1), 135 gives
 * (0,0)->(1,1), 90 gives (0,.5)->(1,.5).
 */
export function angleToPoints(angleDeg: number): { start: Point; end: Point } {
  const a = (angleDeg * Math.PI) / 180;
  const dx = Math.sin(a);
  const dy = -Math.cos(a);
  const half = (Math.abs(dx) + Math.abs(dy)) / 2;
  return {
    start: { x: r4(0.5 - dx * half), y: r4(0.5 - dy * half) },
    end: { x: r4(0.5 + dx * half), y: r4(0.5 + dy * half) },
  };
}

// ---------------------------------------------------------------------------------------------------------------
// colour maths (#rrggbb)

type Rgb = [number, number, number];
function toRgb(hex: string): Rgb {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
function toHex(c: Rgb): string {
  return '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();
}
/** `t` of the way from a to b. */
export function mix(a: string, b: string, t: number): string {
  const [x, y] = [toRgb(a), toRgb(b)];
  return toHex([0, 1, 2].map((i) => x[i] + (y[i] - x[i]) * t) as Rgb);
}
/** A colour at `alpha` painted over an opaque colour. */
export function over(fg: string, alpha: number, bg: string): string {
  return mix(bg, fg, alpha);
}
const WHITE = '#FFFFFF';

/** "#rrggbb" + alpha as the rgba() string expo-linear-gradient takes. */
export function rgba(hex: string, alpha: number): string {
  const [r, g, b] = toRgb(hex);
  return `rgba(${r},${g},${b},${Math.round(alpha * 1000) / 1000})`;
}

/** The arguments of expo-linear-gradient's <LinearGradient> for a spec. */
export function toLinearProps(spec: LinearSpec): { colors: [string, string, ...string[]]; locations: [number, number, ...number[]]; start: Point; end: Point } {
  const { start, end } = angleToPoints(spec.angleDeg);
  return {
    colors: spec.stops.map((s) => rgba(s.hex, s.alpha)) as [string, string, ...string[]],
    locations: spec.stops.map((s) => s.pos) as [number, number, ...number[]],
    start,
    end,
  };
}


// ---------------------------------------------------------------------------------------------------------------
// the colourway-dependent specs (version 2: "soft light")
//
// Rules every spec below follows (owner feedback, 2026-12-18): one hue per gradient (never pink into blue), mostly
// white / warm paper, at least three stops so nothing steps, and a tight range inside each hue.

/** The darker partner of a colourway's accent ink. The three the JSON states are used as drawn; the rest are the ink 40% darker. */
const DEEP_FROM_JSON: Partial<Record<ColorwayId, string>> = { zine: '#2B37B8', blueprint: '#2B37B8', mint: '#0F3D28' };
export function deepInk(cw: ColorwayId): string {
  return DEEP_FROM_JSON[cw] ?? mix(colorways[cw].accentInk, palette.ink, 0.4);
}

/** A slightly warmer, slightly deeper paper (oat): the colour the page settles into toward its bottom edge. */
export const OAT = '#E9E1CE';

/** n evenly spaced stops through the given colours (alphas optional); n >= 3 so no band shows. */
function ramp(colors: string[], alphas?: number[]): GradientStop[] {
  return colors.map((hex, i) => ({ hex, alpha: alphas ? alphas[i] : 1, pos: Math.round((i / (colors.length - 1)) * 1000) / 1000 }));
}

/** Operator keys: the colourway fill, lifted a little toward white at the top-left. One hue, tight range. */
export function opKey(fill: string): LinearSpec {
  return { angleDeg: 160, stops: ramp([mix(fill, WHITE, 0.4), mix(fill, WHITE, 0.18), fill]) };
}

/** Rotate a colour's hue by `deg` degrees (keeps saturation and lightness). */
function shiftHue(hex: string, deg: number): string {
  const [r, g, b] = toRgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (d === 0) return hex;
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + deg + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r1, g1, b1] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return toHex([(r1 + m) * 255, (g1 + m) * 255, (b1 + m) * 255]);
}

/**
 * The = key, the buy button: the one key meant to be pressed, so it is the most colourful thing on the page. A
 * diagonal sweep through three neighbouring hues of the colourway's accent (zine: azure, blue, violet), each pulled
 * toward the deep ink only as far as the paper text needs for 4.5:1. The hues stay close (about 50 degrees in all):
 * vivid, but still one family, never pink into blue. Night: the same hues lifted toward white until the dark text of
 * that theme reads at 4.5:1.
 */
export function equals(cw: ColorwayId, themeId: ThemeId): LinearSpec {
  const { accent } = colorways[cw];
  const fg = themes[themeId].onAccent;
  const hues = [shiftHue(accent, -16), accent, shiftHue(accent, 40)];
  if (themeId === 'carbon') {
    const fit = (hex: string) => {
      let t = 0;
      while (t < 1 && contrast(mix(hex, WHITE, t), fg) < 4.6) t += 0.02;
      return mix(hex, WHITE, Math.min(1, t + 0.04));
    };
    return { angleDeg: 150, stops: ramp(hues.map(fit)) };
  }
  const deep = deepInk(cw);
  const fit = (hex: string) => {
    let t = 0;
    while (t < 1 && contrast(mix(hex, deep, t), fg) < 4.6) t += 0.02;
    return mix(hex, deep, t);
  };
  return { angleDeg: 150, stops: ramp(hues.map(fit)) };
}
/** The text colour that goes on `equals`. */
export function equalsText(themeId: ThemeId): string {
  return themes[themeId].onAccent;
}

/** A selected pill: the colourway's rose (or its own fill) into a slightly lighter one. Ink text. */
export function pillFill(fill: string): LinearSpec {
  return { angleDeg: 180, stops: ramp([fill, mix(fill, WHITE, 0.14), mix(fill, WHITE, 0.28)]) };
}

/**
 * Result card: near-white paper at the top (the faint white sheen), settling into a barely warmer paper that carries a
 * whisper (about 20-30%) of the colourway's one fill hue. Ink and the hero number sit on it.
 */
export function resultSheen(cw: ColorwayId): LinearSpec {
  const fill = colorways[cw].fill;
  return { angleDeg: 170, stops: [
    { hex: palette.paperLift, alpha: 1, pos: 0 },
    { hex: mix(palette.paperLift, fill, 0.1), alpha: 1, pos: 0.35 },
    { hex: mix(palette.paper, fill, 0.2), alpha: 1, pos: 0.7 },
    { hex: mix(palette.paper, fill, 0.3), alpha: 1, pos: 1 },
  ] };
}
/** The hero number is a solid ink: gradient text needs a masked view, which this app does not carry. It is the deep ink of the colourway. */
export function heroNumberColor(cw: ColorwayId): string {
  return deepInk(cw);
}

/**
 * Paywall hero: richer than the page but still soft and mostly white, one hue family: white, then the accent washed to
 * 14%, 30% and 40%. The title sits on it in the deep ink.
 */
export function paywallHero(cw: ColorwayId): LinearSpec {
  const a = colorways[cw].accent;
  return { angleDeg: 160, stops: [
    { hex: palette.paperLift, alpha: 1, pos: 0 },
    { hex: mix(palette.paperLift, a, 0.14), alpha: 1, pos: 0.4 },
    { hex: mix(palette.paperLift, a, 0.3), alpha: 1, pos: 0.75 },
    { hex: mix(palette.paperLift, a, 0.4), alpha: 1, pos: 1 },
  ] };
}

/** A rule or stroke in one hue: accent ink, softer toward both ends. Graphics only (3:1 on paper). */
export function hairline(cw: ColorwayId): LinearSpec {
  const a = colorways[cw].accentInk;
  const soft = mix(a, palette.paper, 0.12);
  return { angleDeg: 90, stops: ramp([soft, mix(soft, a, 0.5), a, mix(soft, a, 0.5), soft]) };
}

/** Tool tiles on Home: the tool's own colour at the bottom-right (so it stays the landmark), a lighter wash of the same colour at the top-left. */
export function tile(fill: string): LinearSpec {
  return { angleDeg: 150, stops: ramp([mix(fill, palette.paperLift, 0.5), mix(fill, palette.paperLift, 0.22), fill]) };
}

/** The 4 pt light band across the top edge of a key face (gradients.json key/highlight). Night: the same band, quieter. */
export const KEY_HIGHLIGHT_HEIGHT = 4;
export function keyHighlight(themeId: ThemeId): LinearSpec {
  const g = linearOf('key/highlight');
  if (themeId === 'carbon') for (const s of g.stops) s.alpha = Math.round(s.alpha * 0.25 * 100) / 100;
  return g;
}

/**
 * The page: warm paper with diffused light. A soft white glow from the top (60% fading to nothing), a gentle oat
 * vignette toward the bottom edge, and one whisper of the colourway's fill in a top corner (10%, a very large soft
 * radius). Night: the same shapes, quieter, over carbon. No grain (it needs an image asset and a native dependency).
 */
export interface BackgroundSpec {
  base: string;
  /** over the top of the page, 180 degrees */
  glow: LinearSpec;
  /** over the bottom of the page, 180 degrees */
  vignette: LinearSpec;
  /** how much of the page each layer covers, 0..1 */
  glowReach: number;
  vignetteReach: number;
  whisper: { hex: string; cx: number; cy: number; r: number; alpha: number };
}
export const WHISPER_ALPHA = { paper: 0.1, carbon: 0.14 } as const;
export function background(cw: ColorwayId, themeId: ThemeId): BackgroundSpec {
  const carbon = themeId === 'carbon';
  const glowTop = carbon ? 0.07 : 0.6;
  const fade = (hex: string, top: number): GradientStop[] => [
    { hex, alpha: top, pos: 0 }, { hex, alpha: Math.round(top * 0.5 * 1000) / 1000, pos: 0.35 },
    { hex, alpha: Math.round(top * 0.2 * 1000) / 1000, pos: 0.7 }, { hex, alpha: 0, pos: 1 },
  ];
  const vigMax = carbon ? 0.4 : 0.34;
  const vigHex = carbon ? '#000000' : OAT;
  return {
    base: themes[themeId].bg,
    glow: { angleDeg: 180, stops: fade(WHITE, glowTop) },
    glowReach: 0.5,
    vignette: { angleDeg: 180, stops: [0, 0.3, 0.65, 1].map((pos, k) => ({ hex: vigHex, alpha: Math.round(vigMax * [0, 0.2, 0.5, 1][k] * 1000) / 1000, pos })) },
    vignetteReach: 0.4,
    whisper: { hex: carbon ? deepInk(cw) : colorways[cw].fill, cx: 0.95, cy: 0.0, r: 0.95, alpha: carbon ? WHISPER_ALPHA.carbon : WHISPER_ALPHA.paper },
  };
}

/** The page at the points where its layers are strongest (and every stack of them), as #rrggbb: what text has to read on. */
export function backgroundWorstColors(b: BackgroundSpec): string[] {
  const glow = over(b.glow.stops[0].hex, b.glow.stops[0].alpha, b.base);
  const vig = over(b.vignette.stops[b.vignette.stops.length - 1].hex, b.vignette.stops[b.vignette.stops.length - 1].alpha, b.base);
  const whisper = over(b.whisper.hex, b.whisper.alpha, b.base);
  return [b.base, glow, vig, whisper, over(b.whisper.hex, b.whisper.alpha, glow), over(b.whisper.hex, b.whisper.alpha, vig)];
}

/** Every linear spec of version 2 for every colourway, by the name it has in gradients.json "soft". Keys are not per fill here: the zine fill stands for them. */
export function softSpecs(): { name: string; spec: LinearSpec }[] {
  const out: { name: string; spec: LinearSpec }[] = [];
  for (const cw of Object.keys(colorways) as ColorwayId[]) {
    const c = colorways[cw];
    out.push(
      { name: `soft/${cw}/op-key`, spec: opKey(c.fill) },
      { name: `soft/${cw}/pill-selected`, spec: pillFill(c.fill) },
      { name: `soft/${cw}/tile`, spec: tile(c.fill) },
      { name: `soft/${cw}/equals`, spec: equals(cw, 'paper') },
      { name: `soft/${cw}/equals-night`, spec: equals(cw, 'carbon') },
      { name: `soft/${cw}/result-sheen`, spec: resultSheen(cw) },
      { name: `soft/${cw}/paywall-hero`, spec: paywallHero(cw) },
      { name: `soft/${cw}/hairline`, spec: hairline(cw) },
      { name: `soft/${cw}/page-glow`, spec: background(cw, 'paper').glow },
      { name: `soft/${cw}/page-vignette`, spec: background(cw, 'paper').vignette },
    );
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// every text-on-gradient pairing the app draws

export interface Pairing {
  /** where it is drawn */
  name: string;
  fg: string;
  /** the colours under the text, worst of them decides; alpha stops already composited */
  backdrop: string[];
  /** WCAG minimum: 4.5, or 3 for large text and graphics */
  min: number;
}

const stopColors = (s: LinearSpec) => s.stops.map((x) => x.hex);
/** Worst (lowest) contrast of `fg` over a set of backdrop colours. */
export function worstContrast(fg: string, backdrop: string[]): number {
  return Math.min(...backdrop.map((b) => contrast(fg, b)));
}

/** Tool fills plus every colourway fill: everything a key, tile or card can sit on. */
export function allFills(): string[] {
  return [...new Set([...Object.values(colorways).map((c) => c.fill), ...Object.values(toolFills).filter((f): f is string => f !== null)])];
}

export function textPairings(): Pairing[] {
  const out: Pairing[] = [];
  const add = (name: string, fg: string, backdrop: string[], min: number) => out.push({ name, fg, backdrop, min });
  const cws = Object.keys(colorways) as ColorwayId[];
  for (const cw of cws) {
    const c = colorways[cw];
    for (const fill of allFills()) {
      const k = stopColors(opKey(fill));
      add(`${cw}: ink on operator key over ${fill}`, palette.ink, k, 7);
      add(`${cw}: ink word (11 px) on operator key over ${fill}`, palette.ink, k, 7);
      const t = stopColors(tile(fill));
      add(`${cw}: ink on tile ${fill}`, palette.ink, t, 7);
      add(`${cw}: inkSoft on tile ${fill}`, palette.inkSoft, t, 4.5);
      const p = stopColors(pillFill(fill));
      add(`${cw}: ink on selected pill ${fill}`, palette.ink, p, 7);
    }
    const sheen = stopColors(resultSheen(cw));
    add(`${cw}: ink on result sheen`, palette.ink, sheen, 7);
    add(`${cw}: inkSoft on result sheen`, palette.inkSoft, sheen, 4.5);
    add(`${cw}: hero number on result sheen`, heroNumberColor(cw), sheen, 4.5);
    const hero = stopColors(paywallHero(cw));
    add(`${cw}: deep ink title on paywall hero`, deepInk(cw), hero, 4.5);
    add(`${cw}: ink on paywall hero`, palette.ink, hero, 7);
    add(`${cw}: hairline on paper`, c.accentInk, [palette.paper], 3);
    for (const th of ['paper', 'carbon'] as ThemeId[]) {
      const T = themes[th];
      add(`${cw}/${th}: label on equals`, equalsText(th), stopColors(equals(cw, th)), 4.5);
      const bg = backgroundWorstColors(background(cw, th));
      add(`${cw}/${th}: ink on page`, T.ink, bg, 7);
      add(`${cw}/${th}: inkSoft on page`, T.inkSoft, bg, 4.5);
      add(`${cw}/${th}: danger ink on page`, T.dangerInk, bg, 4.5);
      if (contrast(c.accentInk, T.bg) >= 4.5) add(`${cw}/${th}: accent ink on page`, c.accentInk, bg, 4.5);
    }
  }
  return out;
}
