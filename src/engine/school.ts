import { Rat, gcd, lcm } from './rat';

export interface Frac { num: bigint; den: bigint } // NOT reduced

export type FracStep =
  | { kind: 'lcd'; dens: [bigint, bigint]; lcd: bigint }
  | { kind: 'convert'; from: Frac; to: Frac; factor: bigint }
  | { kind: 'flip'; from: Frac; to: Frac }
  | { kind: 'combine'; op: '+' | '-' | '×' | '÷'; left: Frac; right: Frac; result: Frac }
  | { kind: 'simplify'; from: Frac; gcd: bigint; to: Frac }
  | { kind: 'mixed'; whole: bigint; num: bigint; den: bigint };

const abs = (x: bigint) => (x < 0n ? -x : x);

/** Moves the sign to the numerator so the denominator is positive. Throws on a zero denominator. */
function normal(f: Frac): Frac {
  if (f.den === 0n) throw new RangeError('zero denominator');
  return f.den < 0n ? { num: -f.num, den: -f.den } : { num: f.num, den: f.den };
}

/**
 * Worked steps for a ± × ÷ b, as data only (the UI writes the words). No-op steps are omitted: no lcd step when the
 * denominators already match, no convert when the factor is 1, no simplify when already in lowest terms, and a
 * mixed-number step only for improper results that are not whole numbers. Division emits a flip, then a × combine.
 * In a mixed step the sign (if negative) is carried by `whole`.
 */
export function fractionSteps(a: Frac, op: '+' | '-' | '×' | '÷', b: Frac): { result: Rat; steps: FracStep[] } {
  let left = normal(a);
  let right = normal(b);
  const steps: FracStep[] = [];
  let combined: Frac;

  if (op === '+' || op === '-') {
    if (left.den !== right.den) {
      const lcd = lcm(left.den, right.den);
      steps.push({ kind: 'lcd', dens: [left.den, right.den], lcd });
      const convertTo = (f: Frac): Frac => {
        const factor = lcd / f.den;
        const to = { num: f.num * factor, den: lcd };
        if (factor !== 1n) steps.push({ kind: 'convert', from: f, to, factor });
        return to;
      };
      left = convertTo(left);
      right = convertTo(right);
    }
    combined = { num: op === '+' ? left.num + right.num : left.num - right.num, den: left.den };
    steps.push({ kind: 'combine', op, left, right, result: combined });
  } else {
    if (op === '÷') {
      if (right.num === 0n) throw new RangeError('division by zero');
      const flipped = normal({ num: right.den, den: right.num });
      steps.push({ kind: 'flip', from: right, to: flipped });
      right = flipped;
    }
    combined = { num: left.num * right.num, den: left.den * right.den };
    steps.push({ kind: 'combine', op: '×', left, right, result: combined });
  }

  const g = gcd(combined.num, combined.den);
  let reduced = combined;
  if (g > 1n) {
    reduced = { num: combined.num / g, den: combined.den / g };
    steps.push({ kind: 'simplify', from: combined, gcd: g, to: reduced });
  }
  if (reduced.den > 1n && abs(reduced.num) > reduced.den) {
    const whole = abs(reduced.num) / reduced.den;
    steps.push({ kind: 'mixed', whole: reduced.num < 0n ? -whole : whole, num: abs(reduced.num) % reduced.den, den: reduced.den });
  }
  return { result: Rat.of(reduced.num, reduced.den), steps };
}

/**
 * Converts 0.int(frac)(repeat) to a fraction by the classic subtraction method. `steps` are keys for the UI:
 * 'x' (name the number), 'tenPowers' (multiply by 10^m and 10^(m+k)), 'subtract', 'solve', and 'simplify' when
 * the result needed reducing. A terminating decimal (empty repeat) yields ['x', 'solve', 'simplify'?].
 */
export function repeatingToFraction(int: string, frac: string, repeat: string): { result: Rat; steps: string[] } {
  let sign = 1n;
  if (int.startsWith('-')) { sign = -1n; int = int.slice(1); }
  const clean = (s: string) => { if (!/^\d*$/.test(s)) throw new RangeError('digits only'); return s; };
  int = clean(int) || '0'; frac = clean(frac); repeat = clean(repeat);
  const m = frac.length, k = repeat.length;
  let num: bigint, den: bigint;
  const steps: string[] = ['x'];
  if (k === 0) {
    num = BigInt(int + frac);
    den = 10n ** BigInt(m);
    steps.push('solve');
  } else {
    // 10^(m+k)x - 10^m x = (int frac repeat) - (int frac)  as integers
    num = BigInt(int + frac + repeat) - BigInt(int + frac);
    den = 10n ** BigInt(m) * (10n ** BigInt(k) - 1n);
    steps.push('tenPowers', 'subtract', 'solve');
  }
  const result = Rat.of(sign * num, den);
  if (result.d !== den) steps.push('simplify');
  return { result, steps };
}

export function toMixed(r: Rat): { negative: boolean; whole: bigint; num: bigint; den: bigint } {
  const n = abs(r.n);
  return { negative: r.n < 0n, whole: n / r.d, num: n % r.d, den: r.d };
}

export function compareFractions(a: Rat, b: Rat): -1 | 0 | 1 {
  return a.cmp(b);
}
