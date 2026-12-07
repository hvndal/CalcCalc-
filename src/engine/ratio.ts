// Exact ratios a:b(:c…) and proportional scaling. Bad input never throws: every function returns null instead.
import { Rat, gcd, lcm } from './rat';
import { EN } from './numberSyntax';
import type { NumberSyntax } from './numberSyntax';
import { formatInteger, formatValue, parseNumber } from './format';

export const MIN_RATIO_TERMS = 2;
export const MAX_RATIO_TERMS = 6;
export const MAX_EQUIVALENT_RATIOS = 100;

export interface Ratio { terms: Rat[] }
/** Terms may be given as exact rationals or as whole bigints (what simplifyRatio returns). */
export type RatioTerm = Rat | bigint;

/** A valid ratio has 2 to 6 terms, none negative, not all zero. Returns the terms as Rats, or null. */
function valid(terms: readonly RatioTerm[]): Rat[] | null {
  if (!Array.isArray(terms) || terms.length < MIN_RATIO_TERMS || terms.length > MAX_RATIO_TERMS) return null;
  const out: Rat[] = [];
  let any = false;
  for (const t of terms) {
    const r = typeof t === 'bigint' ? Rat.of(t) : t;
    if (!(r instanceof Rat) || r.n < 0n) return null;
    if (r.n > 0n) any = true;
    out.push(r);
  }
  return any ? out : null;
}

const sum = (terms: readonly Rat[]): Rat => terms.reduce((a, b) => a.add(b), Rat.ZERO);

/**
 * "3:5", "3 : 5 : 2", "1/2 : 3/4", "1.5:2", "½:¼", "1 1/2 : 2"; the separator is ':' or '∶' (U+2236). Each term
 * is read by parseNumber, so the decimal mark and digits follow `syntax`. Null unless there are 2 to 6 terms, all
 * of them numbers ≥ 0 and not all zero.
 */
export function parseRatio(text: string, syntax: NumberSyntax = EN): Ratio | null {
  if (typeof text !== 'string' || text.length > 1000) return null;
  const parts = text.split(/[:∶]/);
  if (parts.length < MIN_RATIO_TERMS || parts.length > MAX_RATIO_TERMS) return null;
  const terms: Rat[] = [];
  for (const p of parts) {
    const r = parseNumber(p, syntax);
    if (r === null) return null;
    terms.push(r);
  }
  const ok = valid(terms);
  return ok ? { terms: ok } : null;
}

export interface SimplifiedRatio {
  /** Smallest whole numbers in the same ratio. */
  terms: bigint[];
  /** Least common multiple of the denominators: every term was multiplied by it. */
  lcm: bigint;
  /** Greatest common divisor of the whole numbers that gave: every term was then divided by it. */
  gcd: bigint;
  /** The common factor: each original term = simplified term × factor (= gcd / lcm). */
  factor: Rat;
}

/** 6:9:12 → 2:3:4 (factor 3); 1/2:3/4 → 2:3 (factor 1/4); 0:5 → 0:1. */
export function simplifyRatio(terms: readonly RatioTerm[]): SimplifiedRatio | null {
  const t = valid(terms);
  if (!t) return null;
  const l = t.reduce((a, r) => lcm(a, r.d), 1n);
  const whole = t.map((r) => r.n * (l / r.d));
  const g = whole.reduce((a, n) => gcd(a, n), 0n);
  return { terms: whole.map((n) => n / g), lcm: l, gcd: g, factor: Rat.of(g, l) };
}

/** Each term's share of the total: 3:5 → 3/8, 5/8. */
export function ratioToFractions(terms: readonly RatioTerm[]): Rat[] | null {
  const t = valid(terms);
  if (!t) return null;
  const total = sum(t);
  return t.map((r) => r.div(total));
}

export type RatioLock = { index: number; value: Rat } | { total: Rat };
export interface ScaledRatio { terms: Rat[]; total: Rat; /** scaled term = original term × factor */ factor: Rat }

/**
 * The ratio scaler strip: keep the ratio, fix one term or the total, get everything else exactly.
 * 3:5 with term 0 set to 12 → 12, 20 (total 32); with the total set to 40 → 15, 25.
 * Null when it cannot be done: the locked term is 0, the index is out of range, or the value is negative.
 */
export function scaleRatio(terms: readonly RatioTerm[], lock: RatioLock): ScaledRatio | null {
  const t = valid(terms);
  if (!t || typeof lock !== 'object' || lock === null) return null;
  let target: unknown, base: Rat;
  if ('total' in lock) { target = lock.total; base = sum(t); }
  else {
    if (!Number.isInteger(lock.index) || lock.index < 0 || lock.index >= t.length) return null;
    target = lock.value; base = t[lock.index];
  }
  if (!(target instanceof Rat) || target.n < 0n || base.n === 0n) return null;
  const factor = target.div(base);
  const scaled = t.map((r) => r.mul(factor));
  return { terms: scaled, total: sum(scaled), factor };
}

/**
 * A fraction as a two-term ratio. 'quotient' (default) reads n/d as n:d (3/5 → 3:5). 'share' reads it as a part
 * of the whole, the inverse of ratioToFractions (3/8 → 3:5), and needs 0 ≤ r ≤ 1. Negative fractions give null.
 */
export function fractionToRatio(r: Rat, mode: 'quotient' | 'share' = 'quotient'): Ratio | null {
  if (!(r instanceof Rat) || r.n < 0n) return null;
  if (mode === 'share') return r.n > r.d ? null : { terms: [Rat.of(r.n), Rat.of(r.d - r.n)] };
  return { terms: [Rat.of(r.n), Rat.of(r.d)] };
}

/** The first `count` (1 to 100) whole-number ratios equal to this one: 3:5 → 3:5, 6:10, 9:15, … */
export function equivalentRatios(terms: readonly RatioTerm[], count: number): bigint[][] | null {
  const s = simplifyRatio(terms);
  if (!s || !Number.isInteger(count) || count < 1 || count > MAX_EQUIVALENT_RATIOS) return null;
  return Array.from({ length: count }, (_, k) => s.terms.map((n) => n * BigInt(k + 1)));
}

/** "3:5"; whole terms through formatInteger, others as fraction text ("1/2:3/4"). Formats whatever it is given. */
export function formatRatio(terms: readonly RatioTerm[], syntax: NumberSyntax = EN): string {
  if (!Array.isArray(terms)) return '';
  return terms.map((t) => {
    if (typeof t === 'bigint') return formatInteger(t, syntax);
    if (!(t instanceof Rat)) return '';
    return t.isInt() ? formatInteger(t.n, syntax) : formatValue({ kind: 'rat', r: t }, syntax).plain;
  }).join(':');
}

/** Simplification as data (the UI writes the words). No-op steps are omitted. */
export type RatioStep =
  | { kind: 'clear'; lcm: bigint; from: Rat[]; to: bigint[] } // multiply every term by the lcm of the denominators
  | { kind: 'divide'; gcd: bigint; from: bigint[]; to: bigint[] }; // divide every term by their gcd

/** 1/2:3/4 → clear (×4 → 2:3). 6:9:12 → divide (÷3 → 2:3:4). 1/2:1 1/2 → clear (×2 → 1:3). 3/2:9/4 → clear (×4 → 6:9), divide (÷3 → 2:3). */
export function ratioSteps(terms: readonly RatioTerm[]): { result: bigint[]; steps: RatioStep[] } | null {
  const t = valid(terms);
  const s = t && simplifyRatio(t);
  if (!t || !s) return null;
  const steps: RatioStep[] = [];
  const whole = t.map((r) => r.n * (s.lcm / r.d));
  if (s.lcm !== 1n) steps.push({ kind: 'clear', lcm: s.lcm, from: t, to: whole });
  if (s.gcd !== 1n) steps.push({ kind: 'divide', gcd: s.gcd, from: whole, to: s.terms });
  return { result: s.terms, steps };
}
