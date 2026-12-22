/**
 * Exponents, roots, logarithms, scientific notation and growth/decay models.
 * Exact where a result is rational or a simple radical (bigint/Rat); anything astronomically large falls back to a
 * flagged approximation (kind 'approx') instead of hanging. Worked answers carry `steps`.
 *
 * Rate convention for the growth models: a rate is a FRACTION per year (0.05 = 5 %). Use `percentToRate('5%')`
 * to convert what a user typed. All numeric outputs are plain numbers or Rat/strings.
 */
import { Rat, gcd } from './rat';
import { iroot, factorize, isPerfectPower } from './numbertheory';

const abs = (n: bigint): bigint => (n < 0n ? -n : n);
const bitLen = (n: bigint): number => (n <= 0n ? 0 : n.toString(2).length);
const fdiv = (a: bigint, b: bigint): bigint => { const q = a / b; return a % b < 0n ? q - 1n : q; };
/** Natural log of a positive bigint without float overflow. */
const lnBig = (n: bigint): number => {
  const bits = bitLen(n);
  if (bits <= 1000) return Math.log(Number(n));
  const sh = bits - 60;
  return Math.log(Number(n >> BigInt(sh))) + sh * Math.LN2;
};
const lnRat = (r: Rat): number => lnBig(r.n) - lnBig(r.d); // r > 0
/** Number rounded to 10 significant digits, as a string without trailing noise. */
const fmt = (x: number): string => (Number.isFinite(x) ? String(Number(x.toPrecision(10))) : String(x));
const SUP: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
const abbr = (s: string): string => (s.length > 60 ? `${s.slice(0, 20)}…${s.slice(-20)} (${s.replace('-', '').length} digits)` : s);
const ratStr = (r: Rat): string => abbr(r.toString());
const paren = (r: Rat): string => (r.isInt() && r.n >= 0n ? ratStr(r) : `(${ratStr(r)})`);

/** "≈ m e k" text for exp(L) where L (natural log) may be far outside double range. */
function sciFromLn(L: number, negative: boolean): string {
  const x = L / Math.LN10;
  let e = Math.floor(x);
  let m = Math.pow(10, x - e);
  if (Number(m.toFixed(6)) >= 10) { m /= 10; e += 1; }
  return `≈ ${negative ? '-' : ''}${m.toFixed(6)}e${e >= 0 ? '+' : ''}${e}`;
}

// ---------------------------------------------------------------------------
// Scientific notation
// ---------------------------------------------------------------------------

interface Decimal { neg: boolean; digits: string; exp: number } // value = ±d.ddd × 10^exp; digits '' means zero

function parseDecimal(text: string): Decimal | null {
  const t = text.trim().replace(/\s*[×x*·]\s*10\s*\^\s*/i, 'e').replace(/,/g, '').replace(/−/g, '-');
  if (t.length === 0 || t.length > 10_000) return null;
  const m = /^([+-]?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d{1,9}))?$/.exec(t);
  if (!m || (m[2] === '' && (m[3] ?? '') === '')) return null;
  const int = m[2], frac = m[3] ?? '';
  const all = int + frac;
  const first = all.search(/[1-9]/);
  const neg = m[1] === '-';
  if (first < 0) return { neg: false, digits: '', exp: 0 };
  const digits = all.slice(first).replace(/0+$/, '');
  return { neg, digits, exp: int.length - first - 1 + (m[4] ? Number(m[4]) : 0) };
}

export interface Scientific {
  /** Signed mantissa, 1 ≤ |m| < 10 ('0' for zero), e.g. '-4.5'. */
  mantissa: string;
  exponent: number;
  /** e.g. '4.5e-4'. */
  text: string;
  /** Mantissa with exponent a multiple of 3, 1 ≤ |m| < 1000, e.g. '450e-6'. */
  engineering: string;
  /** Full decimal expansion; null when |exponent| > 1000 (it would be absurdly long). */
  plain: string | null;
  /** Significant digits (trailing zeros are not counted). */
  sigFigs: number;
}

/**
 * Normalises a decimal string (also '4.5e-4', '4.5×10^-4', 'E' notation) to scientific and engineering notation
 * working on digit strings, so huge/tiny values lose nothing. null for invalid text, > 10 000 characters or a
 * 10-digit+ exponent. Zero is '0e0'.
 */
export function scientific(text: string): Scientific | null {
  const d = parseDecimal(text);
  if (!d) return null;
  if (d.digits === '') return { mantissa: '0', exponent: 0, text: '0e0', engineering: '0e0', plain: '0', sigFigs: 1 };
  const sign = d.neg ? '-' : '';
  const mantissa = sign + d.digits[0] + (d.digits.length > 1 ? '.' + d.digits.slice(1) : '');
  const engExp = Math.floor(d.exp / 3) * 3;
  const shift = d.exp - engExp; // 0..2
  const padded = d.digits.padEnd(shift + 1, '0');
  const engMant = sign + padded.slice(0, shift + 1) + (padded.length > shift + 1 ? '.' + padded.slice(shift + 1) : '');
  let plain: string | null = null;
  if (Math.abs(d.exp) <= 1000) {
    if (d.exp >= 0) {
      plain = d.digits.length <= d.exp + 1
        ? d.digits.padEnd(d.exp + 1, '0')
        : d.digits.slice(0, d.exp + 1) + '.' + d.digits.slice(d.exp + 1);
    } else {
      plain = '0.' + '0'.repeat(-d.exp - 1) + d.digits;
    }
    plain = sign + plain;
  }
  return { mantissa, exponent: d.exp, text: `${mantissa}e${d.exp}`, engineering: `${engMant}e${engExp}`, plain, sigFigs: d.digits.length };
}

/** Exact rational value of a decimal / scientific string; null if invalid or |exponent| > 2000 or > 2000 digits. */
export function fromScientific(text: string): Rat | null {
  const d = parseDecimal(text);
  if (!d || Math.abs(d.exp) > 2000 || d.digits.length > 2000) return null;
  if (d.digits === '') return Rat.ZERO;
  const N = BigInt(d.digits) * (d.neg ? -1n : 1n);
  const shift = d.exp - (d.digits.length - 1);
  return shift >= 0 ? Rat.of(N * 10n ** BigInt(shift)) : Rat.of(N, 10n ** BigInt(-shift));
}

// ---------------------------------------------------------------------------
// Exact powers and roots
// ---------------------------------------------------------------------------

export interface PowerResult {
  /** rat: exact rational; radical: exact simplified radical (see text); approx: too large/hard, only approx is valid. */
  kind: 'rat' | 'radical' | 'approx' | 'undefined';
  exact?: Rat;
  text: string;
  /** NaN when undefined; may be ±Infinity/0 when out of double range (text still has the scale). */
  approx: number;
  steps: string[];
}

const EXACT_BITS_INT = 200_000;
const EXACT_BITS_FRAC = 20_000;
const RADICAL_BITS = 20_000;

const undef = (text: string, steps: string[]): PowerResult => ({ kind: 'undefined', text: 'undefined', approx: NaN, steps: [...steps, text] });
const ratResult = (r: Rat, steps: string[]): PowerResult => ({ kind: 'rat', exact: r, text: r.toString(), approx: r.toNumber(), steps });
function approxResult(L: number, negative: boolean, steps: string[]): PowerResult {
  const v = Math.exp(L);
  return { kind: 'approx', text: sciFromLn(L, negative), approx: negative ? -v : v, steps };
}

function rootSymbol(index: bigint): string {
  if (index === 2n) return '√';
  if (index === 3n) return '∛';
  if (index === 4n) return '∜';
  return [...index.toString()].map((c) => SUP[c]).join('') + '√';
}

function integerPower(base: Rat, n: bigint): PowerResult {
  const b = paren(base);
  if (base.d === 1n && abs(base.n) === 1n) {
    const r = base.n === -1n && n % 2n !== 0n ? Rat.of(-1) : Rat.ONE;
    return ratResult(r, [`${b}^${n} = ${r}`]);
  }
  const absN = abs(n);
  const est = (Number(absN) * (lnBig(abs(base.n)) + lnBig(base.d))) / Math.LN2; // bits of the result
  if (est > (base.d === 1n ? EXACT_BITS_INT : EXACT_BITS_FRAC)) {
    const L = Number(n) * lnRat(base.abs());
    return approxResult(L, base.n < 0n && n % 2n !== 0n, [`${b}^${n} is too large to write out; computed with logarithms`]);
  }
  const k = Number(absN);
  const pos = base.pow(k);
  const steps: string[] = [];
  if (n < 0n) {
    steps.push(`${b}^${n} = 1 / ${b}^${absN}`);
    steps.push(`${b}^${absN} = ${ratStr(pos)}`);
    steps.push(`1 / ${paren(pos)} = ${ratStr(pos.inv())}`);
    return ratResult(pos.inv(), steps);
  }
  steps.push(`${b}^${n} = ${ratStr(pos)}`);
  return ratResult(pos, steps);
}

function rationalPower(base: Rat, exp: Rat): PowerResult {
  const p = exp.n, q = exp.d;
  const eStr = `${p}/${q}`;
  const b = paren(base);
  if (base.n < 0n && q % 2n === 0n) return undef(`an even root (index ${q}) of a negative number is not real`, [`${b}^(${eStr})`]);
  const negative = base.n < 0n && p % 2n !== 0n;
  const N = abs(base.n), D = base.d;
  const approxPath = (why: string): PowerResult =>
    approxResult((Number(p) / Number(q)) * lnRat(base.abs()), negative, [`${b}^(${eStr}): ${why}; computed with logarithms`]);
  if (N === 1n && D === 1n) return ratResult(negative ? Rat.of(-1) : Rat.ONE, [`1^(${eStr}) = 1`]);
  const fN = factorize(N), fD = factorize(D);
  if (!fN || !fD) return approxPath('too large to factor');
  const v = new Map<bigint, bigint>();
  for (const { p: pr, e } of fN) v.set(pr, (v.get(pr) ?? 0n) + BigInt(e));
  for (const { p: pr, e } of fD) v.set(pr, (v.get(pr) ?? 0n) - BigInt(e));
  const rows: { pr: bigint; k: bigint; r: bigint }[] = [];
  let g = q;
  for (const [pr, ve] of [...v.entries()].sort((a, c) => (a[0] < c[0] ? -1 : 1))) {
    if (ve === 0n) continue;
    const t = ve * p;
    const k = fdiv(t, q);
    const r = t - k * q;
    rows.push({ pr, k, r });
    if (r !== 0n) g = gcd(g, r);
  }
  let outBits = 0, radBits = 0;
  for (const { pr, k, r } of rows) { outBits += Number(abs(k)) * bitLen(pr); radBits += Number(r / g) * bitLen(pr); }
  if (outBits > RADICAL_BITS || radBits > RADICAL_BITS) return approxPath('result too large to write out');
  let num = 1n, den = 1n, radicand = 1n;
  for (const { pr, k, r } of rows) {
    if (k > 0n) num *= pr ** k; else if (k < 0n) den *= pr ** -k;
    if (r !== 0n) radicand *= pr ** (r / g);
  }
  const index = q / g;
  const coef = Rat.of(negative ? -num : num, den);
  const steps: string[] = [];
  const fac = (n: bigint, f: { p: bigint; e: number }[]) => (f.length === 0 ? '1' : f.map((x) => (x.e === 1 ? `${x.p}` : `${x.p}^${x.e}`)).join('·'));
  steps.push(D === 1n ? `${N} = ${fac(N, fN)}` : `${N}/${D} = (${fac(N, fN)}) / (${fac(D, fD)})`);
  const exps = rows.map(({ pr, k, r }) => `${pr}^(${fracStr(k * q + r, q)})`).join('·');
  steps.push(`raise to ${eStr}: ${exps}`);
  if (negative) steps.push(`odd root of a negative number keeps the sign (−1)^${p}`);
  if (radicand === 1n) {
    steps.push(`every exponent is a whole number: ${coef}`);
    return ratResult(coef, steps);
  }
  const rad = rootSymbol(index) + (D !== 1n && radicand >= 10n ? `(${radicand})` : `${radicand}`);
  const top = (abs(coef.n) === 1n ? '' : `${abs(coef.n)}·`) + rad;
  const text = `${coef.n < 0n ? '-' : ''}${top}${coef.d === 1n ? '' : '/' + coef.d}`;
  steps.push(`pull out whole powers (floor of each exponent), keep the rest under the ${index === 2n ? 'square' : index === 3n ? 'cube' : `${index}th`} root`);
  steps.push(`= ${text}`);
  const L = (Number(p) / Number(q)) * lnRat(base.abs());
  const val = Math.exp(L);
  return { kind: 'radical', text, approx: negative ? -val : val, steps };
}

/** n/d reduced, printed as an integer when d = 1. */
const fracStr = (n: bigint, d: bigint): string => {
  const g = gcd(n, d);
  return d / g === 1n ? `${n / g}` : `${n / g}/${d / g}`;
};

/**
 * base^exp for rational base and exponent, exactly where possible.
 * - integer exponent: exact rational (negative exponents invert); results beyond ~200 000 bits (~20 000 bits for
 *   non-integer bases) come back as kind 'approx' with a scientific-notation `text`;
 * - exponent p/q: exact when every prime exponent works out (8^(2/3) = 4), otherwise a simplified radical with the
 *   largest perfect powers pulled out and a rationalised denominator ('2·√3', '√2/2', '∛4/2'), index reduced
 *   (4^(1/4) = √2); a negative base needs an odd root (even root → undefined), and the sign is (−1)^p;
 * - 0^0 and 0^negative are undefined. Factoring is capped at 10^20 per numerator/denominator, beyond which the
 *   result is an approximation.
 */
export function powerExact(base: Rat, exp: Rat): PowerResult {
  if (base.n === 0n) {
    if (exp.sign() > 0) return ratResult(Rat.ZERO, ['0 to a positive power is 0']);
    return undef(exp.n === 0n ? '0^0 is undefined' : 'division by zero: 0 to a negative power is undefined', []);
  }
  if (exp.n === 0n) return ratResult(Rat.ONE, [`${paren(base)}^0 = 1`]);
  return exp.isInt() ? integerPower(base, exp.n) : rationalPower(base, exp);
}

// ---------------------------------------------------------------------------
// Laws of exponents on monomials
// ---------------------------------------------------------------------------

export type ExponentLaw = 'product' | 'quotient' | 'power-of-power' | 'power-of-product' | 'negative' | 'zero' | 'rational';
export interface LawStep { law: ExponentLaw; from: string; to: string }

interface Mono { c: Rat; v: Record<string, Rat> }

const MAX_INPUT = 200;
const MAX_EXP_PART = 1000n;
const MAX_COEF_BITS = 5000;

const expStr = (e: Rat): string => (e.isInt() ? `${e.n}` : `(${e.n}/${e.d})`);
const powStr = (v: string, e: Rat): string => (e.eq(Rat.ONE) ? v : `${v}^${expStr(e)}`);
const sortedVars = (m: Mono): string[] => Object.keys(m.v).sort();

function monoStr(m: Mono): string {
  const vars = sortedVars(m).map((k) => powStr(k, m.v[k])).join('');
  if (m.c.eq(Rat.ONE) && vars) return vars;
  if (m.c.eq(Rat.of(-1)) && vars) return '-' + vars;
  return m.c.isInt() ? `${m.c}${vars}` : `(${m.c})${vars}`;
}

function coefPow(c: Rat, e: Rat): Rat | null {
  if (c.n === 0n) return e.sign() > 0 ? Rat.ZERO : null;
  if (e.isInt()) {
    if (abs(e.n) > 1000n) return null;
    if ((bitLen(abs(c.n)) + bitLen(c.d)) * Number(abs(e.n)) > MAX_COEF_BITS) return null;
    return c.pow(Number(e.n));
  }
  const q = Number(e.d);
  if (c.n < 0n && q % 2 === 0) return null;
  const rn = iroot(abs(c.n), q), rd = iroot(c.d, q);
  if (rn ** BigInt(q) !== abs(c.n) || rd ** BigInt(q) !== c.d) return null;
  const root = Rat.of(c.n < 0n ? -rn : rn, rd);
  return coefPow(root, Rat.of(e.n));
}

function formatMono(m: Mono): string {
  if (m.c.n === 0n) return '0';
  const sign = m.c.n < 0n ? '-' : '';
  const n = abs(m.c.n), d = m.c.d;
  const num: string[] = [], den: string[] = [];
  for (const k of sortedVars(m)) {
    const e = m.v[k];
    if (e.sign() > 0) num.push(powStr(k, e)); else den.push(powStr(k, e.neg()));
  }
  const numStr = (n !== 1n || num.length === 0 ? String(n) : '') + num.join('');
  const denParts = (d !== 1n ? [String(d)] : []).concat(den);
  if (denParts.length === 0) return sign + numStr;
  const denStr = denParts.join('');
  return `${sign}${numStr}/${denParts.length > 1 ? `(${denStr})` : denStr}`;
}

/**
 * Simplifies a monomial expression with the laws of exponents and shows each law applied.
 * Grammar: numbers (decimals ok), single-letter variables, `*` `/` `^`, parentheses, implicit multiplication
 * (`2a^2b`, `(x)(y)`), unary minus at the start of an expression/exponent. Exponents are integers, decimals, or
 * `(p/q)` fractions: `x^(1/2)`, `x^-5`; a bare `x^1/2` means x¹ ÷ 2. `3/4x` is the fraction (3/4)·x, but otherwise
 * juxtaposition binds tighter than `/` (`x/2y` = x/(2y)). Variables are taken to be positive, so (x²)^(1/2) = x.
 * Result: negative exponents move under a fraction bar (`1/x^8`), same-variable exponents combine, factors of x⁰ vanish.
 * Law steps: product, quotient, power-of-power, power-of-product, zero (x⁰ = 1), negative (x⁻ⁿ = 1/xⁿ) and
 * rational (leftover fractional exponent shown as a radical). null for anything outside the grammar: `+`, binary
 * `-`, variable or chained (`x^2^3`) exponents, division by zero, coefficient roots that are not exact, exponents or
 * coefficients that would be enormous (|numerator|, denominator ≤ 1000; coefficient ≤ 5000 bits), > 200 characters.
 */
export function lawsOfExponents(text: string): { result: string; steps: LawStep[] } | null {
  const s = text.replace(/\s+/g, '').replace(/[×·⋅]/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
  if (s.length === 0 || s.length > MAX_INPUT || !/^[0-9a-zA-Z.^*/()-]+$/.test(s)) return null;
  const steps: LawStep[] = [];
  let i = 0;
  let depth = 0;
  const peek = () => s[i] ?? '';
  const isLetter = (ch: string) => /[a-zA-Z]/.test(ch);
  const isDigit = (ch: string) => ch >= '0' && ch <= '9';
  const one = (): Mono => ({ c: Rat.ONE, v: {} });
  const clone = (m: Mono): Mono => ({ c: m.c, v: { ...m.v } });

  const mul = (a: Mono, b: Mono): Mono => {
    const r = clone(a);
    r.c = a.c.mul(b.c);
    if (bitLen(abs(r.c.n)) + bitLen(r.c.d) > MAX_COEF_BITS) throw new RangeError('big');
    for (const k of Object.keys(b.v)) {
      if (k in r.v) {
        const sum = r.v[k].add(b.v[k]);
        steps.push({ law: 'product', from: `${powStr(k, a.v[k])}·${powStr(k, b.v[k])}`, to: `${k}^${expStr(sum)}` });
        if (sum.n === 0n) { delete r.v[k]; steps.push({ law: 'zero', from: `${k}^0`, to: '1' }); } else r.v[k] = sum;
      } else r.v[k] = b.v[k];
    }
    return r;
  };
  const div = (a: Mono, b: Mono): Mono | null => {
    if (b.c.n === 0n) return null;
    const r = clone(a);
    r.c = a.c.div(b.c);
    for (const k of Object.keys(b.v)) {
      if (k in r.v) {
        const diff = r.v[k].sub(b.v[k]);
        steps.push({ law: 'quotient', from: `${powStr(k, a.v[k])}/${powStr(k, b.v[k])}`, to: `${k}^${expStr(diff)}` });
        if (diff.n === 0n) { delete r.v[k]; steps.push({ law: 'zero', from: `${k}^0`, to: '1' }); } else r.v[k] = diff;
      } else r.v[k] = b.v[k].neg();
    }
    return r;
  };
  const pow = (m: Mono, e: Rat): Mono | null => {
    if (e.n === 0n) {
      if (m.c.n === 0n) return null;
      steps.push({ law: 'zero', from: `(${monoStr(m)})^0`, to: '1' });
      return one();
    }
    const c = coefPow(m.c, e);
    if (c === null) return null;
    const keys = sortedVars(m);
    const r: Mono = { c, v: {} };
    if (keys.length === 1 && m.c.eq(Rat.ONE)) {
      const k = keys[0];
      const prod = m.v[k].mul(e);
      steps.push({ law: 'power-of-power', from: `(${powStr(k, m.v[k])})^${expStr(e)}`, to: `${k}^${expStr(prod)}` });
      r.v[k] = prod;
    } else if (keys.length > 0) {
      const parts: string[] = [];
      if (!m.c.eq(Rat.ONE)) parts.push(`${paren(m.c)}^${expStr(e)}`);
      for (const k of keys) parts.push(m.v[k].eq(Rat.ONE) ? `${k}^${expStr(e)}` : `(${powStr(k, m.v[k])})^${expStr(e)}`);
      steps.push({ law: 'power-of-product', from: `(${monoStr(m)})^${expStr(e)}`, to: parts.join('·') });
      if (!m.c.eq(Rat.ONE)) steps.push({ law: 'power-of-product', from: `${paren(m.c)}^${expStr(e)}`, to: paren(c) });
      for (const k of keys) {
        const prod = m.v[k].mul(e);
        if (!m.v[k].eq(Rat.ONE)) steps.push({ law: 'power-of-power', from: `(${powStr(k, m.v[k])})^${expStr(e)}`, to: `${k}^${expStr(prod)}` });
        r.v[k] = prod;
      }
    }
    return r;
  };

  /** x^e or 2^e on a bare letter/number: no law step, just the notation. */
  const powBare = (m: Mono, e: Rat): Mono | null => {
    const keys = sortedVars(m);
    if (keys.length === 0) { const c = coefPow(m.c, e); return c === null ? null : { c, v: {} }; }
    if (e.n === 0n) { steps.push({ law: 'zero', from: `${keys[0]}^0`, to: '1' }); return one(); }
    return { c: Rat.ONE, v: { [keys[0]]: e } };
  };
  const readNumber = (): string | null => {
    const start = i;
    while (isDigit(peek())) i++;
    if (i === start) return null;
    if (peek() === '.') {
      i++;
      const f = i;
      while (isDigit(peek())) i++;
      if (i === f) return null;
    }
    return s.slice(start, i);
  };
  const parseExponent = (): Rat | null => {
    const grouped = peek() === '(';
    if (grouped) i++;
    let neg = false;
    if (peek() === '-') { neg = true; i++; }
    const a = readNumber();
    if (a === null) return null;
    let r = Rat.of(a);
    if (grouped && peek() === '/') {
      i++;
      const b = readNumber();
      if (b === null || Rat.of(b).n === 0n) return null;
      r = r.div(Rat.of(b));
    }
    if (grouped) { if (peek() !== ')') return null; i++; }
    if (abs(r.n) > MAX_EXP_PART || r.d > MAX_EXP_PART) return null;
    return neg ? r.neg() : r;
  };
  const parseFactor = (): Mono | null => {
    let m: Mono;
    let bare = true; // a plain number/letter base: its exponent is notation, not a law
    const ch = peek();
    if (isDigit(ch)) {
      const a = readNumber();
      if (a === null) return null;
      let c = Rat.of(a);
      if (peek() === '/' && isDigit(s[i + 1] ?? '')) {
        const save = i;
        i++;
        const b = readNumber();
        if (b === null) return null;
        if (peek() === '^') i = save; // 2/3^2 is 2 ÷ 3²
        else { if (Rat.of(b).n === 0n) return null; c = c.div(Rat.of(b)); }
      }
      m = { c, v: {} };
    } else if (isLetter(ch)) {
      i++;
      m = { c: Rat.ONE, v: { [ch]: Rat.ONE } };
    } else if (ch === '(') {
      i++;
      if (++depth > 20) return null;
      const inner = parseExpr();
      depth--;
      if (inner === null || peek() !== ')') return null;
      i++;
      m = inner;
      bare = false;
    } else return null;
    if (peek() === '^') {
      i++;
      const e = parseExponent();
      if (e === null) return null;
      const p = bare ? powBare(m, e) : pow(m, e);
      if (p === null) return null;
      m = p;
      if (peek() === '^') return null;
    }
    return m;
  };
  const parseTerm = (): Mono | null => {
    let m = parseFactor();
    while (m !== null && (isLetter(peek()) || peek() === '(')) {
      const r = parseFactor();
      if (r === null) return null;
      m = mul(m, r);
    }
    return m;
  };
  function parseExpr(): Mono | null {
    let neg = false;
    if (peek() === '-') { neg = true; i++; }
    let m = parseTerm();
    while (m !== null && (peek() === '*' || peek() === '/')) {
      const op = s[i++];
      const r = parseTerm();
      if (r === null) return null;
      m = op === '*' ? mul(m, r) : div(m, r);
    }
    if (m === null) return null;
    return neg ? { c: m.c.neg(), v: m.v } : m;
  }

  let result: Mono | null;
  try {
    result = parseExpr();
  } catch (err) {
    if (err instanceof RangeError) return null;
    throw err;
  }
  if (result === null || i !== s.length) return null;
  for (const k of sortedVars(result)) {
    const e = result.v[k];
    if (e.sign() < 0) steps.push({ law: 'negative', from: `${k}^${expStr(e)}`, to: `1/${powStr(k, e.neg())}` });
    if (!e.isInt()) {
      const root = e.d === 2n ? '√' : e.d === 3n ? '∛' : `${e.d}th root of `;
      const p = abs(e.n);
      steps.push({ law: 'rational', from: `${k}^${expStr(e)}`, to: `${root}${p === 1n ? k : `(${k}^${p})`}${e.n < 0n ? ' (in the denominator)' : ''}` });
    }
  }
  return { result: formatMono(result), steps };
}

// ---------------------------------------------------------------------------
// Logarithms
// ---------------------------------------------------------------------------

export interface LogResult {
  /** rat: exact rational; approx: irrational (or too large to test) — use text/approx; undefined: no real answer. */
  kind: 'rat' | 'approx' | 'undefined';
  exact?: Rat;
  text: string;
  approx: number;
  steps: string[];
}

const LOG_TEST_BITS = 2048;

/** Writes x ≥ 2 as root^exp with exp maximal. */
function decompose(n: bigint): { root: bigint; exp: number } {
  const pp = isPerfectPower(n);
  return pp ? { root: pp.base, exp: pp.exp } : { root: n, exp: 1 };
}

/** For a Rat > 1: its primitive root (not itself a perfect power) and exponent, x = root^exp. */
function primitive(x: Rat): { root: Rat; exp: number } {
  const a = decompose(x.n);
  if (x.d === 1n) return { root: Rat.of(a.root), exp: a.exp };
  const b = decompose(x.d);
  const g = Number(gcd(BigInt(a.exp), BigInt(b.exp)));
  return { root: Rat.of(a.root ** BigInt(a.exp / g), b.root ** BigInt(b.exp / g)), exp: g };
}

const logApprox = (value: Rat, base: Rat): number => lnRat(value) / lnRat(base);

/**
 * log_base(value) exactly when it is rational (log_2 8 = 3, log_4 2 = 1/2, log_10 0.01 = −2, log_(1/2) 8 = −3):
 * decided by comparing the primitive roots of value and base (no floats, no factoring). Otherwise kind 'approx'
 * with `text` '≈ 3.32192809' and the change-of-base working. undefined when value ≤ 0, base ≤ 0 or base = 1.
 * Numerators/denominators above 2048 bits are not tested for perfect powers; for them only integer logs
 * (e.g. log_10 10^1000) are recognised.
 */
export function logExact(value: Rat, base: Rat): LogResult {
  const name = `log_${base}(${value})`;
  if (value.sign() <= 0) return { kind: 'undefined', text: 'undefined', approx: NaN, steps: [`${name}: the logarithm of ${value.n === 0n ? 'zero' : 'a negative number'} is not real`] };
  if (base.sign() <= 0) return { kind: 'undefined', text: 'undefined', approx: NaN, steps: [`${name}: the base must be positive`] };
  if (base.eq(Rat.ONE)) return { kind: 'undefined', text: 'undefined', approx: NaN, steps: [`${name}: base 1 is not allowed`] };
  if (value.eq(Rat.ONE)) return { kind: 'rat', exact: Rat.ZERO, text: '0', approx: 0, steps: [`${base}^0 = 1, so ${name} = 0`] };
  const approx = logApprox(value, base);
  const approxRes = (note: string): LogResult => ({
    kind: 'approx', text: `≈ ${fmt(approx)}`, approx,
    steps: [note, `${name} = ln(${value}) / ln(${base})`, `≈ ${fmt(lnRat(value))} / ${fmt(lnRat(base))}`, `≈ ${fmt(approx)}`],
  });
  const big = [value.n, value.d, base.n, base.d].some((x) => bitLen(x) > LOG_TEST_BITS);
  if (big) {
    const k = Math.round(approx);
    if (Number.isFinite(k) && k !== 0 && Math.abs(k) <= 100_000 && (bitLen(base.n) + bitLen(base.d)) * Math.abs(k) <= EXACT_BITS_INT && base.pow(k).eq(value)) {
      const r = Rat.of(k);
      return { kind: 'rat', exact: r, text: String(k), approx: k, steps: [`${base}^${k} = ${abbr(value.toString())}, so ${name} = ${k}`] };
    }
    return approxRes('numbers too large to test for an exact answer');
  }
  const sv = value.gte(Rat.ONE) ? 1 : -1, sb = base.gte(Rat.ONE) ? 1 : -1;
  const pv = primitive(sv > 0 ? value : value.inv());
  const pb = primitive(sb > 0 ? base : base.inv());
  if (!pv.root.eq(pb.root)) return approxRes('value and base are not powers of a common number, so the log is irrational');
  const exact = Rat.of(sv * pv.exp, sb * pb.exp);
  const root = pv.root;
  return {
    kind: 'rat', exact, text: exact.toString(), approx: exact.toNumber(),
    steps: [
      `${value} = ${paren(root)}^${sv * pv.exp}`,
      `${base} = ${paren(root)}^${sb * pb.exp}`,
      `${name} = ${sv * pv.exp} / ${sb * pb.exp} = ${exact}`,
    ],
  };
}

/** Change-of-base working for log_base(value): ln-quotient and its value; null if the log is not defined. */
export function changeOfBase(value: Rat, base: Rat): { approx: number; steps: string[] } | null {
  if (value.sign() <= 0 || base.sign() <= 0 || base.eq(Rat.ONE)) return null;
  const lv = lnRat(value), lb = lnRat(base);
  const approx = lv / lb;
  return {
    approx,
    steps: [
      `log_${base}(${value}) = ln(${value}) / ln(${base})`,
      `ln(${value}) ≈ ${fmt(lv)}, ln(${base}) ≈ ${fmt(lb)}`,
      `≈ ${fmt(approx)}`,
    ],
  };
}

/** Solves base^x = target (x = log_base target, exact when rational). undefined when no real x exists or every x works. */
export function solveExponential(base: Rat, target: Rat): LogResult {
  const eq = `${paren(base)}^x = ${target}`;
  if (base.sign() <= 0) return { kind: 'undefined', text: 'undefined', approx: NaN, steps: [eq, 'the base must be positive'] };
  if (base.eq(Rat.ONE)) {
    return { kind: 'undefined', text: target.eq(Rat.ONE) ? 'every x' : 'no solution', approx: NaN, steps: [eq, target.eq(Rat.ONE) ? '1^x = 1 for every x' : '1^x is always 1'] };
  }
  if (target.sign() <= 0) return { kind: 'undefined', text: 'no solution', approx: NaN, steps: [eq, `${paren(base)}^x is always positive, so it cannot equal ${target}`] };
  const r = logExact(target, base);
  return { ...r, steps: [eq, `x = log_${base}(${target})`, ...r.steps] };
}

// ---------------------------------------------------------------------------
// Growth and decay (rates are fractions per year: 0.05 = 5 %)
// ---------------------------------------------------------------------------

/** '5', '5%', '5.25 %' → Rat 1/20, 21/400; null for anything else. */
export function percentToRate(text: string): Rat | null {
  const m = /^\s*([+-]?\d+(?:\.\d+)?)\s*%?\s*$/.exec(text);
  return m ? Rat.of(m[1]).div(Rat.of(100)) : null;
}

const round2 = (x: number): number => (Number.isFinite(x) && Math.abs(x) < 1e15 ? Math.round(x * 100) / 100 : x);
const round4 = (x: number): number => (Number.isFinite(x) ? Math.round(x * 1e4) / 1e4 : x);
const MAX_YEARS = 1000;
const MAX_PERIODS_EXACT = 5000;

export interface CompoundResult {
  /** Final amount rounded to 2 decimals (raw when ≥ 1e15). */
  value: number;
  /** Exact amount when the number of periods is a whole number ≤ 5000 and the result is small enough; else null. */
  exact: Rat | null;
  interest: number;
  growthFactor: number;
  steps: string[];
}

/**
 * Compound growth A = P(1 + r/n)^(n·t), or A = P·e^(r·t) for n = 'continuous'.
 * n: whole periods per year 1..1 000 000; years 0..1000; rate is a fraction (0.05); null on invalid input
 * (including 1 + r/n ≤ 0).
 */
export function compound(o: { principal: Rat; rate: Rat; n: number | 'continuous'; years: number }): CompoundResult | null {
  const { principal: P, rate: r, n, years } = o;
  if (!Number.isFinite(years) || years < 0 || years > MAX_YEARS) return null;
  const rn = r.toNumber(), pn = P.toNumber();
  if (n === 'continuous') {
    const factor = Math.exp(rn * years);
    const value = pn * factor;
    return {
      value: round2(value), exact: null, interest: round2(value - pn), growthFactor: factor,
      steps: ['A = P·e^(r·t)', `A = ${fmt(pn)}·e^(${fmt(rn)}·${years})`, `A ≈ ${fmt(value)}`],
    };
  }
  if (!Number.isInteger(n) || n < 1 || n > 1_000_000) return null;
  const per = Rat.ONE.add(r.div(Rat.of(n)));
  if (per.sign() <= 0) return null;
  const k = n * years;
  const kInt = Math.round(k);
  const whole = Math.abs(k - kInt) < 1e-9;
  let exact: Rat | null = null;
  let value: number;
  let factor: number;
  if (whole && kInt <= MAX_PERIODS_EXACT && (bitLen(per.n) + bitLen(per.d)) * kInt <= 12_000) {
    const f = per.pow(kInt);
    exact = P.mul(f);
    value = exact.toNumber();
    factor = f.toNumber();
  } else {
    factor = Math.exp(k * Math.log1p(rn / n));
    value = pn * factor;
  }
  return {
    value: round2(value), exact, interest: round2(value - pn), growthFactor: factor,
    steps: [
      'A = P·(1 + r/n)^(n·t)',
      `A = ${fmt(pn)}·(1 + ${fmt(rn)}/${n})^(${n}·${years})`,
      `growth factor (1 + r/n)^(n·t) ≈ ${fmt(factor)}`,
      `A ≈ ${fmt(value)}`,
    ],
  };
}

/**
 * Years for principal to grow to target: t = ln(target/P) / (n·ln(1 + r/n)) (or ln(target/P)/r when continuous).
 * `exact` is the exact rational answer when it exists (e.g. money doubling at 100 %). null when P ≤ 0, target ≤ 0,
 * rate = 0, 1 + r/n ≤ 0, or the target is not reachable (would need negative time).
 */
export function solveForTime(o: { principal: Rat; rate: Rat; target: Rat; n: number | 'continuous' }): {
  years: number; exact: Rat | null; steps: string[];
} | null {
  const { principal: P, rate: r, target: T, n } = o;
  if (P.sign() <= 0 || T.sign() <= 0 || r.n === 0n) return null;
  const ratio = T.div(P);
  const ln = lnRat(ratio);
  let years: number;
  let exact: Rat | null = null;
  const steps: string[] = [];
  if (n === 'continuous') {
    years = ln / r.toNumber();
    steps.push('t = ln(A/P) / r', `t = ln(${fmt(ratio.toNumber())}) / ${fmt(r.toNumber())}`);
  } else {
    if (!Number.isInteger(n) || n < 1 || n > 1_000_000) return null;
    const per = Rat.ONE.add(r.div(Rat.of(n)));
    if (per.sign() <= 0) return null;
    years = ln / (n * lnRat(per));
    const lg = logExact(ratio, per);
    if (lg.kind === 'rat' && lg.exact) exact = lg.exact.div(Rat.of(n));
    steps.push('t = ln(A/P) / (n·ln(1 + r/n))', `t = ln(${fmt(ratio.toNumber())}) / (${n}·ln(${fmt(per.toNumber())}))`);
  }
  if (!Number.isFinite(years) || years < 0) return null;
  steps.push(`t ≈ ${fmt(years)} years`);
  return { years: round4(years), exact: exact && exact.sign() >= 0 ? exact : null, steps };
}

/**
 * Half-life from two measurements: T½ = t·ln 2 / ln(A0/At). `exact` when A0/At is a power of 2 (e.g. 80 → 20 in
 * 10 h gives 5 h). null unless 0 < At < A0 and t > 0.
 */
export function halfLife(o: { amount0: Rat; amountT: Rat; t: Rat }): {
  halfLife: number; exact: Rat | null; decayConstant: number; steps: string[];
} | null {
  const { amount0: A0, amountT: At, t } = o;
  if (A0.sign() <= 0 || At.sign() <= 0 || t.sign() <= 0 || !At.lt(A0)) return null;
  const ratio = A0.div(At);
  const lg = logExact(ratio, Rat.of(2));
  const exact = lg.kind === 'rat' && lg.exact ? t.div(lg.exact) : null;
  const lambda = lnRat(ratio) / t.toNumber();
  const h = Math.LN2 / lambda;
  return {
    halfLife: exact ? exact.toNumber() : round4(h),
    exact,
    decayConstant: lambda,
    steps: [
      'T½ = t·ln 2 / ln(A0/At)',
      `A0/At = ${ratio}${lg.kind === 'rat' ? ` = 2^${lg.exact}` : ''}`,
      exact ? `T½ = ${t} / ${lg.exact} = ${exact}` : `T½ ≈ ${fmt(h)}`,
    ],
  };
}

/**
 * Radioactive-style decay: A = A0·(1/2)^(t/T½). `exact` when t/T½ is a whole number ≤ 5000.
 * null unless T½ > 0, t ≥ 0 and A0 ≥ 0.
 */
export function decay(amount0: Rat, halfLifeT: Rat, t: Rat): {
  amount: number; exact: Rat | null; halfLives: number; fractionRemaining: number; steps: string[];
} | null {
  if (halfLifeT.sign() <= 0 || t.sign() < 0 || amount0.sign() < 0) return null;
  const hl = t.div(halfLifeT);
  const hlNum = hl.toNumber();
  let exact: Rat | null = null;
  const frac = Math.pow(0.5, hlNum);
  const amount = amount0.toNumber() * frac;
  if (hl.isInt() && hl.n <= BigInt(MAX_PERIODS_EXACT)) exact = amount0.div(Rat.of(2n ** hl.n));
  return {
    amount: exact ? exact.toNumber() : amount,
    exact,
    halfLives: hlNum,
    fractionRemaining: frac,
    steps: [
      'A = A0·(1/2)^(t/T½)',
      `t/T½ = ${hl} half-lives`,
      exact ? `A = ${amount0} / 2^${hl} = ${exact}` : `A ≈ ${fmt(amount0.toNumber())}·${fmt(frac)} ≈ ${fmt(amount)}`,
    ],
  };
}

/**
 * Doubling time at an annual compound rate (fraction, e.g. 0.07), with the rule-of-72 and rule-of-70 estimates
 * and how far rule-of-72 is off (percent of the exact value). null unless rate > 0.
 */
export function doublingTime(rate: Rat): { years: number; rule72: number; rule70: number; rule72ErrorPercent: number; steps: string[] } | null {
  if (rate.sign() <= 0) return null;
  const r = rate.toNumber();
  const years = Math.LN2 / Math.log1p(r);
  const rule72 = 72 / (r * 100);
  const rule70 = 70 / (r * 100);
  const err = ((rule72 - years) / years) * 100;
  return {
    years: round4(years), rule72: round4(rule72), rule70: round4(rule70), rule72ErrorPercent: Math.round(err * 100) / 100,
    steps: [
      'exact: t = ln 2 / ln(1 + r)',
      `t = 0.693147 / ${fmt(Math.log1p(r))} ≈ ${fmt(years)} years`,
      `rule of 72: 72 / ${fmt(r * 100)} = ${fmt(rule72)} years (${err >= 0 ? '+' : ''}${fmt(Math.round(err * 100) / 100)} % off)`,
    ],
  };
}

/**
 * Compound annual growth rate from start to end over `years` (0 < years ≤ 1000, start, end > 0):
 * (end/start)^(1/years) − 1. `exact` when that root is rational (e.g. 100 → 121 in 2 years = 1/10).
 */
export function growthRate(o: { start: Rat; end: Rat; years: number }): { rate: number; percent: number; exact: Rat | null; steps: string[] } | null {
  const { start, end, years } = o;
  if (start.sign() <= 0 || end.sign() <= 0 || !Number.isFinite(years) || years <= 0 || years > MAX_YEARS) return null;
  const ratio = end.div(start);
  const rate = Math.exp(lnRat(ratio) / years) - 1;
  let exact: Rat | null = null;
  if (Number.isInteger(years)) {
    const p = powerExact(ratio, Rat.of(1, years));
    if (p.kind === 'rat' && p.exact) exact = p.exact.sub(Rat.ONE);
  }
  return {
    rate, percent: round4(rate * 100), exact,
    steps: [
      'r = (end/start)^(1/t) − 1',
      `r = (${ratio})^(1/${years}) − 1`,
      exact ? `r = ${exact}` : `r ≈ ${fmt(rate)} (${fmt(round4(rate * 100))} %)`,
    ],
  };
}
