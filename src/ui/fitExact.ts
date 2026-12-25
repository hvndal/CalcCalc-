/**
 * Choosing a digit size so an answer fits its box instead of being cut off.
 *
 * Pure arithmetic on the typewriter face (every glyph is 0.6 em wide), so it gives the same answer
 * on the phone and in tests, and nothing has to be measured on screen first.
 */
import type { ExactForm } from '../engine/format';

/** Width of one typewriter glyph, as a share of the font size. */
const GLYPH = 0.6;
/** Fractions are drawn at this share of the surrounding size (see `ExactView`). */
const STACK = 0.8;
/** Points taken by the margins around a stacked fraction, whatever the size. */
const STACK_MARGIN = 8;

const stack = (num: string, den: string) => Math.max(num.length, den.length) * GLYPH * STACK;
/** The number in front of √ or π: stacked when it is a fraction, on the line (full size, no margins) when whole. */
const coefWidth = (c: { num: string; den: string } | null) => (!c ? { ems: 0, fixed: 0 } : c.den ? { ems: stack(c.num, c.den), fixed: STACK_MARGIN } : { ems: c.num.length * GLYPH, fixed: 0 });

/** How wide the answer is, in font sizes ("ems"), plus the fixed points its fraction margins take. */
export function exactWidth(form: ExactForm): { ems: number; fixed: number } {
  switch (form.type) {
    case 'integer':
    case 'approx':
      return { ems: form.text.length * GLYPH, fixed: 0 };
    case 'fraction':
      return { ems: (form.negative ? GLYPH : 0) + stack(form.num, form.den), fixed: STACK_MARGIN };
    case 'mixed':
      return { ems: (form.negative ? GLYPH : 0) + form.whole.length * GLYPH + stack(form.num, form.den), fixed: STACK_MARGIN };
    case 'surd':
      return { ems: (form.negative ? GLYPH : 0) + coefWidth(form.coef).ems + (1 + form.radicand.length) * GLYPH, fixed: coefWidth(form.coef).fixed };
    case 'pi':
      return { ems: (form.negative ? GLYPH : 0) + coefWidth(form.coef).ems + GLYPH, fixed: coefWidth(form.coef).fixed };
  }
}

/** The largest whole size, between `min` and `base`, at which `chars` typewriter glyphs fit in `available` points. */
export function fitChars(chars: number, base: number, available: number, min = 16): number {
  if (chars <= 0) return base;
  return Math.max(min, Math.min(base, Math.floor(available / (chars * GLYPH))));
}

/**
 * The largest whole size, between `min` and `base`, at which the answer fits in `available` points.
 * At `min` a very long answer may still be wider than the box; the caller lets it scroll or wrap,
 * it is never clipped.
 */
export function fitExactSize(form: ExactForm, base: number, available: number, min = 16): number {
  const { ems, fixed } = exactWidth(form);
  if (ems <= 0) return base;
  return Math.max(min, Math.min(base, Math.floor((available - fixed) / ems)));
}
