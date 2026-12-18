import { Rat, gcd } from '../engine/rat';
import { formatFeetInches, parseLength, type FeetInches } from '../engine/length';
import type { NumberSyntax } from '../engine/numberSyntax';
import type { Precision } from './build';

/**
 * The maths behind the living ruler (docs/design/calcCalc-design-brief.md 7.1). Everything here is plain numbers and
 * exact Rat values: no React, no Reanimated, so it runs under jest. All rounding goes through the engine's
 * formatFeetInches (nearest, ties away from zero); nothing here rounds a length by itself.
 */

/** Ticks drawn across the window at most (about 40 elements). */
export const TICK_BUDGET = 40;
/** The finest tick drawn. At 1/64 the cursor still snaps to 1/64; the ticks stop at 1/32. */
export const MAX_TICK_DEN = 32;
/** The window never spans more than a foot, however coarse the precision. */
export const MAX_SPAN_INCHES = 12;
/** At most about 20 selection haptics a second while dragging. */
export const MIN_BUZZ_GAP_MS = 50;

/** The finest tick denominator drawn for a precision. */
export function tickDen(den: Precision): number {
  return Math.min(den, MAX_TICK_DEN);
}

/** How many tick steps the window spans: 40 ticks, or a foot when that is fewer. */
export function windowSteps(den: Precision): number {
  return Math.min(TICK_BUDGET, MAX_SPAN_INCHES * tickDen(den));
}

// ---------------------------------------------------------------- snapping (engine rounding)

/** The nearest 1/den inch, by the engine's rounding. Computed as value + the engine's own error, not re-rounded here. */
export function snapped(value: Rat, den: Precision): Rat {
  return value.add(formatFeetInches(value, den).error);
}

/** True when the exact value falls between two ticks of the chosen precision (the "rounded to" arrow shows). */
export function betweenTicks(value: Rat, den: Precision): boolean {
  return !formatFeetInches(value, den).exact;
}

/** A float count of inches (from a finger position) as an exact Rat, on a grid of 1/4096 inch. Non-finite becomes 0. */
export function inchesToRat(x: number): Rat {
  const K = 4096;
  if (!Number.isFinite(x)) return Rat.ZERO;
  const scaled = Math.max(-1e12, Math.min(1e12, Math.round(x * K)));
  return Rat.of(scaled, K);
}

/** Where a finger at `inches` snaps to at this precision (engine rounding). */
export function snapInches(inches: number, den: Precision): Rat {
  return snapped(inchesToRat(inches), den);
}

/** A value as a (float) count of 1/`perInch` steps from zero. Used for positions; exactness is not needed here. */
export function unitsOf(value: Rat, perInch: number): number {
  return value.mul(Rat.of(perInch)).toNumber();
}

/** The whole number of 1/`den` steps in a value that already sits on the grid. */
export function gridUnits(value: Rat, den: number): number {
  return Number(value.mul(Rat.of(den)).round('half-away'));
}

// ---------------------------------------------------------------- ticks

export interface Tick { units: number; level: number }

/** 0 for a whole inch, 1 for a half, 2 for a quarter, and so on: the smallest fraction that lands on this tick. */
export function tickLevel(units: number, perInch: number): number {
  const g = Number(gcd(BigInt(Math.abs(units)), BigInt(perInch)));
  return Math.round(Math.log2(perInch / g));
}

/** The ticks of a window: `steps + 1` of them, from `startUnits`. Never walks from zero, so a mile is as cheap as an inch. */
export function visibleTicks(startUnits: number, steps: number, perInch: number): Tick[] {
  const out: Tick[] = [];
  for (let i = 0; i <= steps; i++) {
    const units = startUnits + i;
    out.push({ units, level: tickLevel(units, perInch) });
  }
  return out;
}

/** Tick heights in points by level, whole inch first. Larger fractions are taller. */
export const TICK_HEIGHTS = [26, 19, 14, 10, 7, 5] as const;
export function tickHeight(level: number): number {
  return TICK_HEIGHTS[Math.min(level, TICK_HEIGHTS.length - 1)];
}

/**
 * Where the window starts, in tick steps. `points` are the places that should be on screen, the first one being the
 * one that matters most (the end of the bracket). The window keeps its place while those points stay inside it (so
 * typing does not make the ruler jump); otherwise it re-centres, showing zero when everything fits from zero.
 */
export function pickWindowStart(prev: number | null, points: number[], steps: number): number {
  const m = Math.max(1, Math.round(steps * 0.06));
  const focus = points[0] ?? 0;
  if (prev !== null && points.every((p) => p >= prev && p <= prev + steps - m)) return prev;
  const lo = Math.min(...points);
  const hi = Math.max(...points);
  const fromZeroLo = Math.min(0, lo);
  if (hi - fromZeroLo <= steps - 2 * m) return fromZeroLo - m;
  if (hi - lo <= steps - 2 * m) return lo - m;
  return Math.floor(focus - steps + 2 * m); // too wide to show together: the bracket end stays, zero is off to the left
}

/** Which ticks carry a number: the finest step whose labels are at least `minGapPx` apart. Returns that step in tick steps. */
export function labelStep(perInch: number, pxPerStep: number, minGapPx = 44): number {
  const ladder: number[] = [];
  for (let s = 1; s <= perInch; s *= 2) ladder.push(s);
  for (const k of [2, 3, 6, 12, 24, 60]) ladder.push(perInch * k);
  return ladder.find((s) => s * pxPerStep >= minGapPx) ?? ladder[ladder.length - 1];
}

/** The number written under a tick: "63", "63 3/8", "3/8". Uses the engine's split into feet, inches and a fraction. */
export function tickLabel(units: number, perInch: number): string {
  const fi = formatFeetInches(Rat.of(units, perInch), perInch as Precision);
  const whole = Number(fi.feet * 12n + fi.inches);
  const frac = fi.num > 0n ? `${fi.num}/${fi.den}` : '';
  const body = whole > 0 || !frac ? `${whole}${frac ? ' ' : ''}${frac}` : frac;
  return `${fi.negative ? '-' : ''}${body}`;
}

// ---------------------------------------------------------------- text in, text out

/** A length as text the engine parses back: 5' 3 3/8", 3/8", 5', 0". Snaps to 1/den first. */
export function lengthText(value: Rat, den: Precision): string {
  const fi = formatFeetInches(value, den);
  return fiText(fi);
}

function fiText(fi: FeetInches): string {
  const sign = fi.negative ? '-' : '';
  const parts: string[] = [];
  if (fi.feet > 0n) parts.push(`${fi.feet}'`);
  if (fi.inches > 0n || fi.num > 0n || fi.feet === 0n) {
    const inch = fi.inches > 0n || fi.num === 0n ? String(fi.inches) : '';
    const frac = fi.num > 0n ? `${fi.num}/${fi.den}` : '';
    parts.push(`${inch}${inch && frac ? ' ' : ''}${frac}"`);
  }
  return sign + parts.join(' ');
}

/** The readout in words, for the screen reader and the share card: "5 ft 3 3/8 in". */
export function readoutText(fi: FeetInches, units: { ft: string; in: string }): string {
  const parts: string[] = [];
  if (fi.feet > 0n) parts.push(`${fi.feet} ${units.ft}`);
  const frac = fi.num > 0n ? `${fi.num}/${fi.den}` : '';
  if (fi.inches > 0n || fi.num > 0n || fi.feet === 0n) {
    const inch = fi.inches > 0n || !frac ? String(fi.inches) : '';
    parts.push(`${inch}${inch && frac ? ' ' : ''}${frac} ${units.in}`);
  }
  return (fi.negative ? '-' : '') + parts.join(' ');
}

/** The two lengths as exact values: `a`, and `b` with the operator folded in (so the total is a + b). */
export function readSegments(aText: string, bText: string, op: '+' | '-', syntax?: NumberSyntax): { a: Rat; b: Rat | null; total: Rat } | null {
  const ta = aText.trim();
  const tb = bText.trim();
  const a = ta ? parseLength(ta, syntax) : Rat.ZERO;
  if (!a) return null;
  if (!tb) return { a, b: null, total: a };
  const rb = parseLength(tb, syntax);
  if (!rb) return null;
  const b = op === '+' ? rb : rb.neg();
  return { a, b, total: a.add(b) };
}

/**
 * Dragging the cursor sets the end of the bracket (the total). With one length typed it rewrites that length; with two
 * it rewrites the second so that a ± b lands on the cursor. Returns the field to change and its new text, or null when
 * a field cannot be read.
 */
export function retarget(o: { aText: string; bText: string; op: '+' | '-'; target: Rat; den: Precision; syntax?: NumberSyntax }): { field: 'a' | 'b'; text: string } | null {
  const target = snapped(o.target, o.den);
  if (!o.bText.trim()) return { field: 'a', text: lengthText(target, o.den) };
  const ta = o.aText.trim();
  const a = ta ? parseLength(ta, o.syntax) : Rat.ZERO;
  if (!a) return null;
  const b = o.op === '+' ? target.sub(a) : a.sub(target);
  return { field: 'b', text: lengthText(b, o.den) };
}

/** Types a mark into a field's text at the selection (the quote and foot keys). `cursor` is where the caret goes. */
export function insertAt(text: string, sel: { start: number; end: number }, mark: string): { text: string; cursor: number } {
  const start = Math.max(0, Math.min(sel.start, text.length));
  const end = Math.max(start, Math.min(sel.end, text.length));
  return { text: text.slice(0, start) + mark + text.slice(end), cursor: start + mark.length };
}

// ---------------------------------------------------------------- feel while dragging

export interface BuzzState { units: number; lastMs: number }

/**
 * One selection haptic per tick crossed, at most one every `minGapMs`. A fast drag that crosses several ticks inside
 * the gap buzzes once. `units` always follows the cursor, so the next buzz is measured from where it is now.
 */
export function stepBuzz(state: BuzzState, nextUnits: number, nowMs: number, minGapMs = MIN_BUZZ_GAP_MS): { buzz: boolean; state: BuzzState } {
  if (nextUnits === state.units) return { buzz: false, state };
  const buzz = nowMs - state.lastMs >= minGapMs;
  return { buzz, state: { units: nextUnits, lastMs: buzz ? nowMs : state.lastMs } };
}

// ---------------------------------------------------------------- motion

export type RulerMotionMode = 'full' | 'calm' | 'reduced' | 'shot';
export interface RulerPlan {
  /** 'draw': ticks then bracket in about 300 ms (tier 3). 'fade': a short fade, no travel. 'none': the end state at once. */
  appear: 'draw' | 'fade' | 'none';
  /** The second segment slides to join the first. */
  slide: boolean;
  /** The bracket end follows value changes with a settle spring; otherwise it jumps. */
  follow: 'spring' | 'jump';
}

/** What moves in each motion mode. The cursor drag is direct tracking and is always allowed. */
export function rulerPlan(mode: RulerMotionMode): RulerPlan {
  if (mode === 'full') return { appear: 'draw', slide: true, follow: 'spring' };
  if (mode === 'reduced') return { appear: 'fade', slide: false, follow: 'jump' };
  return { appear: 'none', slide: false, follow: 'jump' };
}
