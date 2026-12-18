/**
 * Cancelling you can see: the data behind the picture (docs/design/calcCalc-design-brief.md section 7.2).
 *
 * Pure (no React, no Reanimated), so the factoring, the pairing, the strike order, the layout and the
 * wording inputs are unit-tested. The engine already decided that a fraction reduces (the `simplify` step of
 * fractionSteps carries the gcd); nothing here recomputes that. It only draws the same fact as tiles:
 * the unreduced numerator and denominator split into prime tiles, equal tiles above and below the line pair up,
 * and the pairs are what gets struck out. The product of the paired values must equal the engine's gcd and the
 * tiles left over must multiply to the reduced fraction; if either check fails the plan falls back to text, so
 * the picture can never disagree with the engine.
 */
import type { Frac } from '../engine/school';
import type { MotionMode } from '../ui/motionPlan';

/** Most tiles on one side of the line. More than this and the picture stops helping; the gcd is shown as text. */
export const MAX_TILES = 8;
/** Widest tile label (three digits). A prime factor above this falls back to text. */
export const TILE_MAX_VALUE = 999;

/** Shapes so equal values match by form as well as colour; the digit is printed in every tile as a third cue. */
export type TileShape = 'circle' | 'square' | 'triangle' | 'diamond' | 'hexagon';
const SHAPES: TileShape[] = ['circle', 'square', 'triangle', 'diamond', 'hexagon'];
/** Names of palette entries (src/design/tokens.ts), resolved by the component, so colours stay in the tokens. */
export type TileTone = 'sky' | 'peach' | 'sage' | 'lilac' | 'butter' | 'blush';
const TONES: TileTone[] = ['sky', 'peach', 'sage', 'lilac', 'butter', 'blush'];

export interface Tile { value: number; shape: TileShape; tone: TileTone }
export interface Pair { value: number; numIndex: number; denIndex: number }

/**
 * Prime factors in ascending order with repeats (12 -> 2, 2, 3; 1 -> none). Null when the number cannot be
 * shown as small tiles: zero or negative, above 2^53, more than MAX_TILES factors, or a prime factor above
 * TILE_MAX_VALUE.
 */
export function factorize(n: bigint): number[] | null {
  if (n < 1n || n > BigInt(Number.MAX_SAFE_INTEGER)) return null;
  let r = Number(n);
  const out: number[] = [];
  for (let d = 2; d <= TILE_MAX_VALUE && r > 1; d += d === 2 ? 1 : 2) {
    while (r % d === 0) {
      out.push(d);
      r /= d;
      if (out.length > MAX_TILES) return null;
    }
  }
  return r === 1 ? out : null;
}

export interface TilesPlan {
  kind: 'tiles';
  negative: boolean;
  num: Tile[];
  den: Tile[];
  /** In strike order: ascending value, the first matching tile on each side. */
  pairs: Pair[];
  /** Unreduced and reduced, as the engine gave them (digits only; the sign is `negative`). */
  from: { num: string; den: string };
  to: { num: string; den: string };
}

/**
 * What to draw for one simplify step.
 *  lowest  gcd 1: already in lowest terms, nothing to animate
 *  text    too big (or odd) for tiles: show the gcd as text
 *  tiles   the full picture
 */
export type CancelPlan =
  | { kind: 'lowest' }
  | { kind: 'text'; gcd: bigint; from: Frac; to: Frac }
  | TilesPlan;

const abs = (x: bigint) => (x < 0n ? -x : x);
const product = (xs: number[]) => xs.reduce((a, b) => a * BigInt(b), 1n);

export function cancelPlan(step: { from: Frac; gcd: bigint; to: Frac }): CancelPlan {
  const { from, gcd, to } = step;
  if (gcd <= 1n) return { kind: 'lowest' };
  const text: CancelPlan = { kind: 'text', gcd, from, to };
  const nf = factorize(abs(from.num));
  const df = factorize(abs(from.den));
  if (!nf || !df) return text;

  // style by value across both sides, so equal values always look alike
  const distinct = Array.from(new Set([...nf, ...df])).sort((a, b) => a - b);
  const tile = (value: number): Tile => {
    const i = distinct.indexOf(value);
    return { value, shape: SHAPES[i % SHAPES.length], tone: TONES[i % TONES.length] };
  };

  const pairs: Pair[] = [];
  const usedN = new Set<number>();
  const usedD = new Set<number>();
  for (const v of distinct) {
    const ni = nf.map((x, i) => (x === v ? i : -1)).filter((i) => i >= 0);
    const di = df.map((x, i) => (x === v ? i : -1)).filter((i) => i >= 0);
    const k = Math.min(ni.length, di.length);
    for (let j = 0; j < k; j++) {
      pairs.push({ value: v, numIndex: ni[j], denIndex: di[j] });
      usedN.add(ni[j]);
      usedD.add(di[j]);
    }
  }

  // the picture must agree with the engine: paired product is the gcd, what is left is the reduced fraction
  if (pairs.length === 0 || product(pairs.map((p) => p.value)) !== gcd) return text;
  if (product(nf.filter((_, i) => !usedN.has(i))) !== abs(to.num)) return text;
  if (product(df.filter((_, i) => !usedD.has(i))) !== abs(to.den)) return text;

  return {
    kind: 'tiles',
    negative: from.num < 0n,
    num: nf.map(tile),
    den: df.map(tile),
    pairs,
    from: { num: abs(from.num).toString(), den: abs(from.den).toString() },
    to: { num: abs(to.num).toString(), den: abs(to.den).toString() },
  };
}

// ---- time: beats (animated, one tap per pair) and panels (Reduce Motion) ----

/** What is on show: how many pair lines are drawn, how many pairs are struck out, and whether the tiles have closed up. */
export interface CancelView { paired: number; struck: number; closed: boolean }

/** Beat 0 is the factored fraction; beat k (1..pairs) pairs and strikes pair k; the last beat closes up. */
export function lastBeat(plan: TilesPlan): number { return plan.pairs.length + 1; }

export function clampBeat(plan: TilesPlan, beat: number): number {
  return Math.min(Math.max(Math.trunc(beat), 0), lastBeat(plan));
}

export function beatView(plan: TilesPlan, beat: number): CancelView {
  const b = clampBeat(plan, beat);
  const p = plan.pairs.length;
  if (b >= p + 1) return { paired: p, struck: p, closed: true };
  return { paired: b, struck: b, closed: false };
}

/** The four frames of the brief, as static panels: factor, pair, cut, close up. */
export const PANEL_COUNT = 4;

export function panelView(plan: TilesPlan, panel: number): CancelView {
  const p = plan.pairs.length;
  const i = Math.min(Math.max(Math.trunc(panel), 0), PANEL_COUNT - 1);
  if (i === 0) return { paired: 0, struck: 0, closed: false };
  if (i === 1) return { paired: p, struck: 0, closed: false };
  if (i === 2) return { paired: p, struck: p, closed: false };
  return { paired: p, struck: p, closed: true };
}

export type TileState = 'live' | 'paired' | 'struck';

/** Per tile: struck pairs first, then paired, otherwise live. Index-aligned with plan.num and plan.den. */
export function tileStates(plan: TilesPlan, view: CancelView): { num: TileState[]; den: TileState[] } {
  const num: TileState[] = plan.num.map(() => 'live');
  const den: TileState[] = plan.den.map(() => 'live');
  plan.pairs.forEach((p, i) => {
    const s: TileState = i < view.struck ? 'struck' : i < view.paired ? 'paired' : 'live';
    num[p.numIndex] = s;
    den[p.denIndex] = s;
  });
  return { num, den };
}

export type Presentation = 'auto' | 'step' | 'panels' | 'still';

/**
 * How the cancelling is shown. Full motion plays itself ('auto') or goes one tap per pair ('step') when reading
 * steps is on. Reduce Motion and the calm view show four static panels the reader steps through. Screenshot builds
 * show the end state.
 */
export function presentation(mode: MotionMode, readingSteps: boolean): Presentation {
  if (mode === 'shot') return 'still';
  if (mode === 'reduced' || mode === 'calm') return 'panels';
  return readingSteps ? 'step' : 'auto';
}

/** Milliseconds between beats when it plays through, and before the first one when it starts by itself. */
export const BEAT_MS = 560;
export const AUTO_START_MS = 700;

// ---- space ----

export interface RowLayout { x0: number[]; x1: number[] }
export interface CancelLayout { size: number; gap: number; width: number; height: number; rowTop: number; barTop: number; denTop: number; num: RowLayout; den: RowLayout; barFrom: number; barTo: number }

export const TILE_BAR = 3;
export const TILE_ROW_GAP = 10;

/** Smaller tiles when a row is long, so eight tiles still fit a phone-width card. */
export function tileSize(maxCount: number): number { return maxCount > 6 ? 30 : 40; }

/** Left edge of tile `index` in a row of `count` tiles centred in `width`. */
export function rowX(count: number, index: number, size: number, gap: number, width: number): number {
  const w = count * size + Math.max(count - 1, 0) * gap;
  return (width - w) / 2 + index * (size + gap);
}

/**
 * Where every tile sits before (x0) and after closing up (x1). Struck tiles do not move; live ones slide together
 * into a centred row. `barTo` is the bar width once closed (never narrower than one tile).
 */
export function cancelLayout(plan: TilesPlan): CancelLayout {
  const size = tileSize(Math.max(plan.num.length, plan.den.length));
  const gap = Math.round(size / 6);
  const maxCount = Math.max(plan.num.length, plan.den.length, 1);
  const width = maxCount * size + (maxCount - 1) * gap;
  const struckN = new Set(plan.pairs.map((p) => p.numIndex));
  const struckD = new Set(plan.pairs.map((p) => p.denIndex));
  const row = (count: number, struck: Set<number>): RowLayout => {
    const left = count - struck.size;
    let k = 0;
    const x0: number[] = [];
    const x1: number[] = [];
    for (let i = 0; i < count; i++) {
      const a = rowX(count, i, size, gap, width);
      x0.push(a);
      x1.push(struck.has(i) ? a : rowX(Math.max(left, 1), left === 0 ? 0 : k++, size, gap, width));
    }
    return { x0, x1 };
  };
  const remain = Math.max(plan.num.length - struckN.size, plan.den.length - struckD.size, 1);
  const barTo = remain * size + (remain - 1) * gap;
  const barTop = size + TILE_ROW_GAP;
  return {
    size,
    gap,
    width,
    height: size * 2 + TILE_ROW_GAP * 2 + TILE_BAR,
    rowTop: 0,
    barTop,
    denTop: barTop + TILE_BAR + TILE_ROW_GAP,
    num: row(plan.num.length, struckN),
    den: row(plan.den.length, struckD),
    barFrom: width,
    barTo,
  };
}

// ---- the pen ----

/** A small deterministic pseudo-random number in [-1, 1] from an integer seed (no Math.random, so it never changes between renders). */
export function wobble(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

/**
 * A hand-drawn slash across a tile centred at (cx, cy): three points with a small kink, so it reads as a pen stroke
 * and every stroke differs. `length` is the exact path length, for the draw-on animation.
 */
export function penStroke(cx: number, cy: number, size: number, seed: number): { d: string; length: number } {
  const r = size * 0.56;
  const j = size * 0.09;
  const p0 = { x: cx - r + wobble(seed) * j, y: cy + r + wobble(seed + 1) * j };
  const p1 = { x: cx + wobble(seed + 2) * j * 1.6, y: cy + wobble(seed + 3) * j * 1.6 };
  const p2 = { x: cx + r + wobble(seed + 4) * j, y: cy - r + wobble(seed + 5) * j };
  const len = Math.hypot(p1.x - p0.x, p1.y - p0.y) + Math.hypot(p2.x - p1.x, p2.y - p1.y);
  const f = (n: number) => n.toFixed(1);
  return { d: `M${f(p0.x)} ${f(p0.y)} L${f(p1.x)} ${f(p1.y)} L${f(p2.x)} ${f(p2.y)}`, length: len };
}

// ---- words ----

/** "2", "2 and 5", "2, 3 and 5" (the word for "and" comes from the caller, so it is translated). */
export function joinList(items: (string | number)[], and: string): string {
  const s = items.map(String);
  if (s.length <= 1) return s.join('');
  return `${s.slice(0, -1).join(', ')} ${and} ${s[s.length - 1]}`;
}

/** The numbers a screen reader needs for "10 over 20 simplifies to 1 over 2 by cancelling 2 and 5". */
export function spokenParts(plan: TilesPlan): { a: string; b: string; c: string; d: string; values: number[] } {
  const sign = plan.negative ? '−' : '';
  return {
    a: `${sign}${plan.from.num}`,
    b: plan.from.den,
    c: `${sign}${plan.to.num}`,
    d: plan.to.den,
    values: plan.pairs.map((p) => p.value),
  };
}
