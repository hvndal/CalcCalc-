// Exact arithmetic and elementary functions on Value. Everything throws CalcError (caught by calculate()).
import { Rat, gcd } from './rat';
import type { CalcErrorCode, Value } from './value';
import { bigSqrtNumber, toApprox } from './value';

export class CalcError extends Error {
  readonly isCalcError = true;
  constructor(readonly code: CalcErrorCode, readonly pos?: number) {
    super(code);
  }
}
export const isCalcError = (e: unknown): e is CalcError => typeof e === 'object' && e !== null && (e as { isCalcError?: boolean }).isCalcError === true;
const fail = (code: CalcErrorCode): never => { throw new CalcError(code); };

export const MAX_EXP = 10000;
export const MAX_FACTORIAL = 1000;
/**
 * Size limits (bits of numerator / denominator). Rat normalises with a quadratic gcd, so true fractions get a
 * much lower cap than integers; the contract's 2^10000 and 1000! sit far below both.
 */
export const BIT_CAP = 200_000;
export const BIT_CAP_FRAC = 40_000;

const bitLen = (x: bigint): number => {
  if (x < 0n) x = -x;
  if (x < 0x10000000000000000n) return x.toString(2).length;
  return x.toString(16).length * 4; // within 3 bits; plenty for a cap
};
const checked = (r: Rat): Rat => {
  const cap = r.d === 1n ? BIT_CAP : BIT_CAP_FRAC;
  if (bitLen(r.n) > cap || bitLen(r.d) > cap) fail('overflow');
  return r;
};
/** Rough cost of producing a value (quadratic in the size of a fraction); calculate() budgets the total. */
export function workOf(v: Value): number {
  const r = v.kind === 'approx' ? null : v.kind === 'rat' ? v.r : v.coef;
  if (!r || r.d === 1n) return 0;
  const b = Math.max(bitLen(r.n), bitLen(r.d));
  return b * b;
}

export const ratV = (r: Rat): Value => ({ kind: 'rat', r: checked(r) });
export const intV = (n: bigint | number): Value => ({ kind: 'rat', r: Rat.of(n) });
export const ZERO: Value = { kind: 'rat', r: Rat.ZERO };
export const ONE: Value = { kind: 'rat', r: Rat.ONE };

/** Finite approx only: Infinity is an overflow, NaN a domain error. */
export function approxV(x: number): Value {
  if (Number.isNaN(x)) return fail('domain');
  if (!Number.isFinite(x)) return fail('overflow');
  return { kind: 'approx', x: x === 0 ? 0 : x };
}
export function surdV(coef: Rat, radicand: bigint): Value {
  if (coef.n === 0n) return ZERO;
  if (radicand === 1n) return ratV(coef);
  return { kind: 'surd', coef: checked(coef), radicand };
}
export function piV(coef: Rat): Value {
  return coef.n === 0n ? ZERO : { kind: 'pi', coef: checked(coef) };
}

export const isZero = (v: Value): boolean => (v.kind === 'rat' ? v.r.n === 0n : v.kind === 'approx' ? v.x === 0 : false);
export const isInt = (v: Value): v is { kind: 'rat'; r: Rat } => v.kind === 'rat' && v.r.isInt();

// ---------- integer roots, squarefree decomposition ----------

export function isqrt(n: bigint): bigint {
  if (n < 2n) return n;
  let x = 1n << BigInt((n.toString(2).length + 1) >> 1); // >= √n
  for (;;) {
    const y = (x + n / x) >> 1n;
    if (y >= x) return x;
    x = y;
  }
}

/** floor(n^(1/k)) for n >= 0, k >= 2 (Newton from above). */
export function iroot(n: bigint, k: number): bigint {
  if (n < 2n) return n;
  const K = BigInt(k);
  let x = 1n << BigInt(Math.ceil(n.toString(2).length / k));
  for (;;) {
    const y = ((K - 1n) * x + n / x ** (K - 1n)) / K;
    if (y >= x) return x;
    x = y;
  }
}

const TRIAL_LIMIT = 300_000;
/**
 * m = k²·rest with rest squarefree, or null when m has an unfactored large part we cannot certify.
 * Trial division stops once p³ > remainder: the remainder then has at most two prime factors, so it is
 * squarefree unless it is a perfect square.
 */
export function splitSquare(m: bigint): { k: bigint; rest: bigint } | null {
  let k = 1n, rest = 1n, rem = m;
  let e = 0n;
  while ((rem & 1n) === 0n) { rem >>= 1n; e++; }
  if (e > 0n) { k <<= e >> 1n; if (e & 1n) rest <<= 1n; }
  const limit = Math.min(TRIAL_LIMIT, Math.floor(2e8 / (rem.toString(16).length * 4 / 64 + 1)));
  let bound = iroot(rem, 3); // primes up to ∛rem are tried; recomputed whenever rem shrinks
  let p = 3n;
  for (let i = 0; i < limit; i++, p += 2n) {
    if (p > bound) {
      const s = isqrt(rem);
      if (s * s === rem) { k *= s; } else rest *= rem;
      return { k, rest };
    }
    if (rem % p === 0n) {
      let c = 0n;
      do { rem /= p; c++; } while (rem % p === 0n);
      k *= p ** (c >> 1n);
      if (c & 1n) rest *= p;
      bound = iroot(rem, 3);
    }
  }
  return null;
}

export function sqrtRat(r: Rat): Value {
  if (r.n < 0n) return fail('domain');
  if (r.n === 0n) return ZERO;
  // √(n/d) = √(n·d) / d
  const sp = splitSquare(r.n * r.d);
  if (!sp) return approxV(bigSqrtNumber(r.n) / bigSqrtNumber(r.d));
  return surdV(Rat.of(sp.k, r.d), sp.rest);
}

// ---------- arithmetic ----------

export function neg(v: Value): Value {
  switch (v.kind) {
    case 'rat': return { kind: 'rat', r: v.r.neg() };
    case 'surd': return { kind: 'surd', coef: v.coef.neg(), radicand: v.radicand };
    case 'pi': return { kind: 'pi', coef: v.coef.neg() };
    case 'approx': return approxV(-v.x);
  }
}

export function add(a: Value, b: Value): Value {
  if (a.kind === 'rat' && b.kind === 'rat') return ratV(a.r.add(b.r));
  if (isZero(a) && a.kind === 'rat') return b;
  if (isZero(b) && b.kind === 'rat') return a;
  if (a.kind === 'surd' && b.kind === 'surd' && a.radicand === b.radicand) return surdV(a.coef.add(b.coef), a.radicand);
  if (a.kind === 'pi' && b.kind === 'pi') return piV(a.coef.add(b.coef));
  return approxV(toApprox(a) + toApprox(b));
}
export const sub = (a: Value, b: Value): Value => add(a, neg(b));

export function mul(a: Value, b: Value): Value {
  if (a.kind === 'rat' && b.kind === 'rat') return ratV(a.r.mul(b.r));
  if ((a.kind === 'rat' && a.r.n === 0n) || (b.kind === 'rat' && b.r.n === 0n)) return ZERO;
  if (a.kind === 'rat') {
    if (b.kind === 'surd') return surdV(a.r.mul(b.coef), b.radicand);
    if (b.kind === 'pi') return piV(a.r.mul(b.coef));
  } else if (b.kind === 'rat') {
    if (a.kind === 'surd') return surdV(b.r.mul(a.coef), a.radicand);
    if (a.kind === 'pi') return piV(b.r.mul(a.coef));
  } else if (a.kind === 'surd' && b.kind === 'surd' && a.radicand === b.radicand) {
    return ratV(a.coef.mul(b.coef).mul(Rat.of(a.radicand)));
  }
  return approxV(toApprox(a) * toApprox(b));
}

export function div(a: Value, b: Value): Value {
  if (isZero(b)) return fail('divByZero');
  if (a.kind === 'rat' && b.kind === 'rat') return ratV(a.r.div(b.r));
  if (a.kind === 'rat' && a.r.n === 0n) return ZERO;
  if (b.kind === 'rat') {
    if (a.kind === 'surd') return surdV(a.coef.div(b.r), a.radicand);
    if (a.kind === 'pi') return piV(a.coef.div(b.r));
  } else if (a.kind === 'rat' && b.kind === 'surd') {
    // r / (c√n) = (r / (c·n))·√n
    return surdV(a.r.div(b.coef.mul(Rat.of(b.radicand))), b.radicand);
  } else if (a.kind === 'surd' && b.kind === 'surd' && a.radicand === b.radicand) {
    return ratV(a.coef.div(b.coef));
  } else if (a.kind === 'pi' && b.kind === 'pi') {
    return ratV(a.coef.div(b.coef));
  }
  return approxV(toApprox(a) / toApprox(b));
}

export function mod(a: Value, b: Value): Value {
  if (isZero(b)) return fail('divByZero');
  if (a.kind === 'rat' && b.kind === 'rat') {
    const q = a.r.div(b.r).floor();
    return ratV(a.r.sub(b.r.mul(Rat.of(q))));
  }
  const x = toApprox(a), y = toApprox(b);
  return approxV(x - y * Math.floor(x / y));
}

/** Integer power of a value, |e| <= MAX_EXP. */
function powInt(a: Value, e: number): Value {
  if (Math.abs(e) > MAX_EXP) return fail('overflow');
  if (e === 0) return ONE;
  switch (a.kind) {
    case 'rat': {
      if (a.r.n === 0n) return e < 0 ? fail('divByZero') : ZERO;
      if (Math.abs(e) * Math.max(bitLen(a.r.n), bitLen(a.r.d)) > (a.r.d === 1n ? BIT_CAP : BIT_CAP_FRAC)) return fail('overflow');
      return ratV(a.r.pow(e));
    }
    case 'surd': {
      const k = Math.abs(e);
      if (k * (bitLen(a.coef.n) + bitLen(a.coef.d) + bitLen(a.radicand)) > BIT_CAP_FRAC) return fail('overflow');
      const c = a.coef.pow(k).mul(Rat.of(a.radicand ** BigInt(k >> 1)));
      const p = k % 2 === 0 ? ratV(c) : surdV(c, a.radicand);
      return e < 0 ? div(ONE, p) : p;
    }
    case 'pi':
      return e === 1 ? a : approxV(Math.pow(toApprox(a), e));
    case 'approx':
      return approxV(Math.pow(a.x, e));
  }
}

export function pow(a: Value, b: Value): Value {
  if (b.kind === 'rat') {
    const r = b.r;
    if (r.isInt()) {
      if (r.n > BigInt(MAX_EXP) || r.n < -BigInt(MAX_EXP)) return fail('overflow');
      return powInt(a, Number(r.n));
    }
    if (a.kind === 'rat' && a.r.n === 0n) return r.n < 0n ? fail('divByZero') : ZERO;
    if (r.d === 2n) { // x^(p/2) = (√x)^p, exact
      if (r.n > BigInt(MAX_EXP) || r.n < -BigInt(MAX_EXP)) return fail('overflow');
      const root = a.kind === 'rat' ? sqrtRat(a.r) : sqrtV(a);
      return powInt(root, Number(r.n));
    }
    const x = toApprox(a), y = r.toNumber();
    if (x < 0) { // real root of a negative base only for odd denominators
      if (r.d % 2n === 0n) return fail('domain');
      const m = Math.pow(-x, y);
      return approxV(r.n % 2n === 0n ? m : -m);
    }
    return approxV(Math.pow(x, y));
  }
  const x = toApprox(a), y = toApprox(b);
  if (x === 0) return y < 0 ? fail('divByZero') : y === 0 ? ONE : ZERO;
  if (x < 0) return fail('domain');
  return approxV(Math.pow(x, y));
}

export function factorial(v: Value): Value {
  if (!isInt(v)) return fail('domain');
  if (v.r.n < 0n) return fail('domain');
  if (v.r.n > BigInt(MAX_FACTORIAL)) return fail('overflow');
  let f = 1n;
  for (let i = 2n; i <= v.r.n; i++) f *= i;
  return ratV(Rat.of(f));
}

// ---------- functions ----------

export function sqrtV(v: Value): Value {
  if (v.kind === 'rat') return sqrtRat(v.r);
  const x = toApprox(v);
  if (x < 0) return fail('domain');
  return approxV(Math.sqrt(x));
}

export function cbrtV(v: Value): Value {
  if (v.kind === 'rat') {
    const neg_ = v.r.n < 0n;
    const n = neg_ ? -v.r.n : v.r.n;
    const cn = iroot(n, 3), cd = iroot(v.r.d, 3);
    if (cn ** 3n === n && cd ** 3n === v.r.d) return ratV(Rat.of(neg_ ? -cn : cn, cd));
  }
  return approxV(Math.cbrt(toApprox(v)));
}

export function absV(v: Value): Value {
  switch (v.kind) {
    case 'rat': return { kind: 'rat', r: v.r.abs() };
    case 'surd': return { kind: 'surd', coef: v.coef.abs(), radicand: v.radicand };
    case 'pi': return { kind: 'pi', coef: v.coef.abs() };
    case 'approx': return approxV(Math.abs(v.x));
  }
}

const bigToRat = (x: number): Rat => Rat.of(BigInt(x)); // x must be an integer-valued finite double
export function roundingV(v: Value, mode: 'floor' | 'ceil' | 'round', digits = 0): Value {
  if (!Number.isInteger(digits) || digits < 0 || digits > 100) return fail('domain');
  const scale = Rat.of(10).pow(digits);
  if (v.kind === 'rat') {
    const s = v.r.mul(scale);
    const n = mode === 'floor' ? s.floor() : mode === 'ceil' ? s.ceil() : s.round();
    return ratV(Rat.of(n).div(scale));
  }
  const x = toApprox(v) * Number(scale.n);
  const n = mode === 'floor' ? Math.floor(x) : mode === 'ceil' ? Math.ceil(x) : Math.sign(x) * Math.round(Math.abs(x));
  return ratV(bigToRat(n).div(scale));
}

const lnBig = (x: bigint): number => {
  const bl = x.toString(2).length;
  if (bl <= 1000) return Math.log(Number(x));
  const sh = BigInt(bl - 60);
  return Math.log(Number(x >> sh)) + Number(sh) * Math.LN2;
};
const lnOfValue = (v: Value): number => {
  if (v.kind === 'rat') return lnBig(v.r.n) - lnBig(v.r.d);
  return Math.log(toApprox(v));
};
const positive = (v: Value): boolean => (v.kind === 'rat' ? v.r.n > 0n : toApprox(v) > 0);

export function lnV(v: Value): Value {
  if (!positive(v)) return fail('domain');
  if (v.kind === 'rat' && v.r.eq(Rat.ONE)) return ZERO;
  return approxV(lnOfValue(v));
}

export function log10V(v: Value): Value {
  if (!positive(v)) return fail('domain');
  if (v.kind === 'rat') {
    const dn = /^10*$/.test(v.r.n.toString()) ? v.r.n.toString().length - 1 : -1;
    const dd = /^10*$/.test(v.r.d.toString()) ? v.r.d.toString().length - 1 : -1;
    if (v.r.d === 1n && dn >= 0) return intV(dn);
    if (v.r.n === 1n && dd >= 0) return intV(-dd);
  }
  return approxV(lnOfValue(v) / Math.LN10);
}

export function expV(v: Value): Value {
  if (v.kind === 'rat' && v.r.n === 0n) return ONE;
  return approxV(Math.exp(toApprox(v)));
}

export function gcdV(args: Value[]): Value {
  let g = 0n;
  for (const a of args) {
    if (!isInt(a)) return fail('domain');
    g = gcd(g, a.r.n);
  }
  return intV(g);
}
export function lcmV(args: Value[]): Value {
  let l = 1n;
  for (const a of args) {
    if (!isInt(a)) return fail('domain');
    if (a.r.n === 0n) return ZERO;
    const x = a.r.n < 0n ? -a.r.n : a.r.n;
    l = (l / gcd(l, x)) * x;
    if (bitLen(l) > BIT_CAP) return fail('overflow');
  }
  return intV(l);
}

export function compare(a: Value, b: Value): -1 | 0 | 1 {
  if (a.kind === 'rat' && b.kind === 'rat') return a.r.cmp(b.r);
  const x = toApprox(a), y = toApprox(b);
  return x < y ? -1 : x > y ? 1 : 0;
}
export const minV = (args: Value[]): Value => args.reduce((m, v) => (compare(v, m) < 0 ? v : m));
export const maxV = (args: Value[]): Value => args.reduce((m, v) => (compare(v, m) > 0 ? v : m));

// ---------- trigonometry ----------

const R2 = (n: number, d: number): Rat => Rat.of(n, d);
/** sin of a first-quadrant special angle (degrees 0, 30, 45, 60, 90). */
const sinBase = (deg: number): Value => {
  switch (deg) {
    case 0: return ZERO;
    case 30: return ratV(R2(1, 2));
    case 45: return surdV(R2(1, 2), 2n);
    case 60: return surdV(R2(1, 2), 3n);
    default: return ONE; // 90
  }
};
const isSpecial = (a: number): boolean => a % 30 === 0 || a % 45 === 0;

/** Exact sin of an integer-degree angle that is a multiple of 30 or 45, else null. */
function sinDegExact(deg: Rat): Value | null {
  if (!deg.isInt()) return null;
  const a = Number(((deg.n % 360n) + 360n) % 360n);
  if (!isSpecial(a)) return null;
  if (a <= 90) return sinBase(a);
  if (a <= 180) return sinBase(180 - a);
  if (a <= 270) return neg(sinBase(a - 180));
  return neg(sinBase(360 - a));
}

/** Degrees as an exact rational when the argument is one (rad mode: rational multiples of π). */
function exactDegrees(v: Value, angle: 'deg' | 'rad'): Rat | null {
  if (angle === 'deg') return v.kind === 'rat' ? v.r : null;
  if (v.kind === 'pi') return v.coef.mul(Rat.of(180));
  if (v.kind === 'rat' && v.r.n === 0n) return Rat.ZERO;
  return null;
}

function toRadians(v: Value, angle: 'deg' | 'rad'): number {
  if (angle === 'rad') return toApprox(v);
  if (v.kind === 'rat') { // reduce exactly first so sin(360000000) stays accurate
    const red = v.r.sub(Rat.of(360).mul(Rat.of(v.r.div(Rat.of(360)).floor())));
    return (red.toNumber() * Math.PI) / 180;
  }
  return (toApprox(v) * Math.PI) / 180;
}

export function trigV(fn: 'sin' | 'cos' | 'tan', v: Value, angle: 'deg' | 'rad'): Value {
  const deg = exactDegrees(v, angle);
  if (deg) {
    const shifted = fn === 'cos' ? deg.add(Rat.of(90)) : deg;
    if (fn === 'tan') {
      const s = sinDegExact(deg), c = sinDegExact(deg.add(Rat.of(90)));
      if (s && c) return isZero(c) ? fail('domain') : div(s, c);
    } else {
      const e = sinDegExact(shifted);
      if (e) return e;
    }
  }
  const x = toRadians(v, angle);
  const out = fn === 'sin' ? Math.sin(x) : fn === 'cos' ? Math.cos(x) : Math.tan(x);
  return approxV(out);
}

/** Exact angle in degrees whose sin/cos/tan equals v, or null. */
function inverseExact(fn: 'asin' | 'acos' | 'atan', v: Value): number | null {
  const candidates = fn === 'asin' ? [-90, -60, -45, -30, 0, 30, 45, 60, 90] : fn === 'acos' ? [0, 30, 45, 60, 90, 120, 135, 150, 180] : [-60, -45, -30, 0, 30, 45, 60];
  for (const d of candidates) {
    const t = trigV(fn === 'asin' ? 'sin' : fn === 'acos' ? 'cos' : 'tan', intV(d), 'deg');
    if (t.kind === v.kind && sameExact(t, v)) return d;
  }
  return null;
}
function sameExact(a: Value, b: Value): boolean {
  if (a.kind === 'rat' && b.kind === 'rat') return a.r.eq(b.r);
  if (a.kind === 'surd' && b.kind === 'surd') return a.radicand === b.radicand && a.coef.eq(b.coef);
  return false;
}

export function inverseTrigV(fn: 'asin' | 'acos' | 'atan', v: Value, angle: 'deg' | 'rad'): Value {
  const x = toApprox(v);
  if (fn !== 'atan' && Math.abs(x) > 1) return fail('domain');
  const d = inverseExact(fn, v);
  if (d !== null) return angle === 'deg' ? intV(d) : d === 0 ? ZERO : piV(R2(d, 180));
  const rad = fn === 'asin' ? Math.asin(x) : fn === 'acos' ? Math.acos(x) : Math.atan(x);
  return approxV(angle === 'deg' ? (rad * 180) / Math.PI : rad);
}
