/**
 * Numeracy Assist: a rough answer and where it sits on a number line, shown next to the exact
 * answer so a result that is ten times too big is visible at a glance. Display only.
 */

/** Rounds to one leading digit (437 -> 400), or two when the leading digit is 1 (1,437 -> 1,400). */
export function ballpark(x: number): number {
  if (!Number.isFinite(x) || x === 0) return 0;
  const abs = Math.abs(x);
  const exp = Math.floor(Math.log10(abs));
  const lead = abs / 10 ** exp;
  const keep = lead < 2 ? 1 : 0; // keep one more digit for 1x so 1,437 does not collapse to 1,000
  const unit = 10 ** (exp - keep);
  // toPrecision clears float dust such as 0.30000000000000004
  const rounded = Number((Math.round(abs / unit) * unit).toPrecision(12));
  return x < 0 ? -rounded : rounded;
}

/**
 * The ballpark worth showing, or null when it adds nothing: the value is already that round,
 * or it is a small whole number that needs no estimate.
 */
export function ballparkIfUseful(x: number): number | null {
  if (!Number.isFinite(x)) return null;
  if (Number.isInteger(x) && Math.abs(x) <= 20) return null;
  const b = ballpark(x);
  return b === x ? null : b;
}

export interface NumberLine {
  min: number;
  max: number;
  /** Position of the value between min and max, 0..1. */
  at: number;
  /** Labelled marks: both ends and the middle. */
  ticks: [number, number, number];
}

/**
 * A line from 0 to the next power of ten (437 -> 0..1,000), mirrored for negatives (-437 -> -1,000..1,000).
 * Values between 0 and 1 sit on 0..1. null for anything that is not a finite number.
 */
export function numberLine(x: number): NumberLine | null {
  if (!Number.isFinite(x)) return null;
  const abs = Math.abs(x);
  let max = 1;
  if (abs > 1) {
    max = 10 ** Math.ceil(Math.log10(abs));
    if (max < abs) max *= 10; // guards log10 rounding
  }
  const min = x < 0 ? -max : 0;
  const at = (x - min) / (max - min);
  return { min, max, at: Math.min(1, Math.max(0, at)), ticks: [min, (min + max) / 2, max] };
}
