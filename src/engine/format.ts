import { Rat } from './rat';
import { expandDecimal, toFixed } from './decimal';
import { EN, NATIVE_DIGITS } from './numberSyntax';
import type { NumberSyntax } from './numberSyntax';
import type { Value } from './value';
import { isqrt } from './ops';

// ---------- digits & grouping ----------

const mapDigits = (s: string, syn: NumberSyntax): string => (syn.digits[1] === '1' ? s : s.replace(/[0-9]/g, (d) => syn.digits[d.charCodeAt(0) - 48]));

/** "1234567" → "1,234,567" per pattern / minGrouping (ASCII digits in, ASCII digits + group marks out). */
function groupDigits(digits: string, syn: NumberSyntax): string {
  const len = digits.length;
  if (len < 3 + syn.minGrouping) return digits;
  const step = syn.pattern === '3;2' ? 2 : 3;
  const parts = [digits.slice(len - 3)];
  let end = len - 3;
  while (end > 0) {
    const st = Math.max(0, end - step);
    parts.unshift(digits.slice(st, end));
    end = st;
  }
  return parts.join(syn.group);
}

const fmtAbs = (n: bigint, syn: NumberSyntax): string => mapDigits(groupDigits(n.toString(), syn), syn);

export function formatInteger(n: bigint, syntax: NumberSyntax = EN): string {
  return (n < 0n ? '-' : '') + fmtAbs(n < 0n ? -n : n, syntax);
}

/** Fixed number of decimals (rounded half away from zero), grouped and localised. */
export function formatRatDecimal(r: Rat, places: number, syntax: NumberSyntax = EN): string {
  const s = toFixed(r, places);
  const neg = s.startsWith('-');
  const [int, frac] = (neg ? s.slice(1) : s).split('.');
  return (neg ? '-' : '') + mapDigits(groupDigits(int, syntax), syntax) + (frac ? syntax.decimal + mapDigits(frac, syntax) : '');
}

// ---------- parsing numbers (shared with the tokenizer in parse.ts) ----------

const NATIVE_MAP: Map<string, string> = (() => {
  const m = new Map<string, string>();
  for (const set of Object.values(NATIVE_DIGITS)) set.forEach((g, i) => m.set(g, String(i)));
  return m;
})();

/** Map every known native digit glyph to 0-9 (one UTF-16 unit each, so string positions are preserved). */
export function normalizeDigits(s: string, syn: NumberSyntax): string {
  let out = '';
  for (const c of s) {
    const d = NATIVE_MAP.get(c);
    out += d !== undefined ? d : c === '٫' ? syn.decimal : c === '٬' ? syn.group : c;
  }
  return out;
}

export const UNICODE_FRACTIONS: Readonly<Record<string, readonly [number, number]>> = {
  '½': [1, 2], '⅓': [1, 3], '⅔': [2, 3], '¼': [1, 4], '¾': [3, 4], '⅕': [1, 5], '⅖': [2, 5], '⅗': [3, 5], '⅘': [4, 5],
  '⅙': [1, 6], '⅚': [5, 6], '⅛': [1, 8], '⅜': [3, 8], '⅝': [5, 8], '⅞': [7, 8],
};

const isDigit = (c: string | undefined): boolean => c !== undefined && c >= '0' && c <= '9';
export const isSpaceChar = (c: string | undefined): boolean => c === ' ' || c === ' ' || c === ' ' || c === ' ';
const digitRun = (s: string, i: number): number => { let k = i; while (isDigit(s[k])) k++; return k - i; };

export interface ScannedNumber { end: number; int: string; frac: string }

/**
 * Scan one number starting at s[i] (s already digit-normalised). Rules:
 *  - syntax.decimal is the decimal mark; grouping marks are syntax.group, any space/NBSP/U+202F and ' ’.
 *  - a group mark needs a 1-3 digit lead (no leading zero) and then exactly 3 digits (3;2: also 2 when more follow);
 *  - a foreign '.' is a group when 3 digits follow, otherwise a decimal mark; a foreign ',' (decimal '.') likewise,
 *    except that the calculator (`standalone` false) leaves it as an argument separator, always so when `commaIsSep`.
 */
export function scanNumber(s: string, i: number, syn: NumberSyntax, standalone: boolean, commaIsSep = false): ScannedNumber | null {
  const D = syn.decimal;
  let j = i;
  let int = '';
  let frac = '';
  let sawDec = false;
  const runs: string[] = [];
  if (!isDigit(s[j])) {
    if ((s[j] === D || s[j] === '.') && isDigit(s[j + 1])) { sawDec = true; j++; runs.push('0'); }
    else return null;
  } else {
    const st = j;
    while (isDigit(s[j])) j++;
    runs.push(s.slice(st, j));
  }
  if (sawDec) { const n = digitRun(s, j); frac = s.slice(j, j + n); j += n; }
  while (!sawDec && j < s.length && isDigit(s[j - 1]) && isDigit(s[j + 1])) {
    const c = s[j];
    const d = digitRun(s, j + 1);
    const lead = runs[0];
    const groupOk = (runs.length > 1 || (lead.length <= 3 && lead[0] !== '0')) &&
      (d === 3 || (syn.pattern === '3;2' && d === 2 && s[j + 3] === c && isDigit(s[j + 4])));
    let role: 'group' | 'decimal' | 'stop';
    if (isSpaceChar(c) || c === "'" || c === '’') role = groupOk ? 'group' : 'stop';
    else if (c === D) role = 'decimal';
    else if (c === '.') role = groupOk ? 'group' : 'decimal';
    else if (c === ',') role = commaIsSep ? 'stop' : groupOk ? 'group' : standalone ? 'decimal' : 'stop';
    else role = 'stop';
    if (role === 'stop') break;
    if (role === 'group') { runs.push(s.slice(j + 1, j + 1 + d)); j += 1 + d; continue; }
    sawDec = true;
    frac = s.slice(j + 1, j + 1 + d);
    j += 1 + d;
  }
  int = runs.join('');
  return { end: j, int, frac };
}

export const digitsToRat = (int: string, frac: string): Rat => (frac ? Rat.of(`${int || '0'}.${frac}`) : Rat.of(int || '0'));

/**
 * Lenient parse of a standalone number: sign, grouping, either decimal mark (see scanNumber), "3/4",
 * "1 1/2", "1½", "½" and an optional exponent ("1.5e-3"). Returns null for anything else.
 */
export function parseNumber(text: string, syntax: NumberSyntax = EN): Rat | null {
  let s = normalizeDigits(text, syntax).replace(/^[\s   ]+|[\s   ]+$/g, '');
  let negative = false;
  if (/^[-+−–]/.test(s)) { negative = s[0] !== '+'; s = s.slice(1).replace(/^[\s   ]+/, ''); }
  if (!s) return null;
  const fin = (r: Rat | null) => (r === null ? null : negative ? r.neg() : r);
  const uf = UNICODE_FRACTIONS[s];
  if (uf) return fin(Rat.of(uf[0], uf[1]));
  let m = /^(\d+)[    ]*([½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])$/.exec(s);
  if (m) { const f = UNICODE_FRACTIONS[m[2]]; return fin(Rat.of(m[1]).add(Rat.of(f[0], f[1]))); }
  m = /^(\d+)[    ]+([1-9]\d*)\/(\d+)$/.exec(s);
  if (m && m[2].length === 3 && m[1].length <= 3 && m[1][0] !== '0') m = null; // "2 500/4": a space group, not a mixed number
  if (m) return +m[3] === 0 ? null : fin(Rat.of(m[1]).add(Rat.of(m[2]).div(Rat.of(m[3]))));
  m = /^(\d+)\/(\d+)$/.exec(s);
  if (m) return +m[2] === 0 ? null : fin(Rat.of(m[1]).div(Rat.of(m[2])));
  const sc = scanNumber(s, 0, syntax, true);
  if (!sc) return null;
  let r = digitsToRat(sc.int, sc.frac);
  const rest = s.slice(sc.end);
  if (rest) {
    const e = /^[eE]([+-]?\d{1,4})$/.exec(rest);
    if (!e) return null;
    r = r.mul(Rat.of(10).pow(parseInt(e[1], 10)));
  }
  return fin(r);
}

// ---------- values → display structures ----------

export interface DecimalForm { lead: string; repeat: string; ellipsis: boolean; approx: boolean }
export type ExactForm =
  | { type: 'integer'; text: string }
  | { type: 'fraction'; negative: boolean; num: string; den: string }
  | { type: 'mixed'; negative: boolean; whole: string; num: string; den: string }
  | { type: 'surd'; negative: boolean; coef: { num: string; den: string } | null; radicand: string }
  | { type: 'pi'; negative: boolean; coef: { num: string; den: string } | null }
  | { type: 'approx'; text: string };
export interface Formatted { exact: ExactForm; decimal: DecimalForm; plain: string }

const PI_RAT = Rat.of('3.14159265358979323846264338327950288419716939937510'); // 50 decimals, truncated
const sqrtPrecise = (n: bigint): Rat => Rat.of(isqrt(n * 10n ** 100n), 10n ** 50n);

const lead = (neg: boolean, intDigits: string, frac: string, syn: NumberSyntax): string =>
  (neg ? '-' : '') + mapDigits(groupDigits(intDigits, syn), syn) + (frac ? syn.decimal + mapDigits(frac, syn) : '');

/** Irrational exact values: rounded decimals from 50-digit constants, trailing zeros dropped. */
function irrationalDecimal(v: Rat, places: number, syn: NumberSyntax): DecimalForm {
  const s = toFixed(v, Math.min(places, 40));
  const neg = s.startsWith('-');
  const [int, f = ''] = (neg ? s.slice(1) : s).split('.');
  const frac = f.replace(/0+$/, '');
  return { lead: lead(neg && (int !== '0' || frac !== ''), int, frac, syn), repeat: '', ellipsis: false, approx: true };
}

interface ApproxParts { neg: boolean; int: string; frac: string; exp: number | null }
/** Round a decimal digit string (int . frac) half up to `places` fractional digits. */
function roundFrac(int: string, frac: string, places: number): { int: string; frac: string } {
  if (frac.length <= places) return { int, frac };
  let digits = int + frac.slice(0, places);
  if (frac.charCodeAt(places) >= 53) digits = (BigInt(digits) + 1n).toString().padStart(places + 1, '0');
  return { int: digits.slice(0, digits.length - places), frac: digits.slice(digits.length - places) };
}
const stripZeros = (f: string) => f.replace(/0+$/, '');
/** A double carries ~15 reliable digits: show at most 15 significant ones, and at most `maxDecimals` places. */
function approxParts(x: number, maxDecimals: number): ApproxParts {
  if (x === 0) return { neg: false, int: '0', frac: '', exp: null };
  const [mant, e] = Math.abs(x).toExponential(14).split('e');
  const digits = mant.replace('.', '');
  const e10 = parseInt(e, 10);
  const neg = x < 0;
  if (e10 >= 21 || e10 < -7) {
    let { int, frac } = roundFrac(digits[0], digits.slice(1), maxDecimals);
    let exp = e10;
    if (int.length > 1) { int = '1'; frac = ''; exp++; } // 9.99… rounded up to 10
    return { neg, int, frac: stripZeros(frac), exp };
  }
  const int0 = e10 >= 0 ? digits.slice(0, e10 + 1).padEnd(e10 + 1, '0') : '0';
  const frac0 = e10 >= 0 ? digits.slice(e10 + 1) : '0'.repeat(-e10 - 1) + digits;
  const r = roundFrac(int0, frac0, e10 >= 0 ? maxDecimals : maxDecimals - e10 - 1); // |x| < 1 keeps maxDecimals significant digits
  return { neg, int: r.int, frac: stripZeros(r.frac), exp: null };
}
function approxText(p: ApproxParts, syn: NumberSyntax, grouped: boolean): string {
  const body = (grouped ? mapDigits(groupDigits(p.int, syn), syn) : mapDigits(p.int, syn)) + (p.frac ? syn.decimal + mapDigits(p.frac, syn) : '');
  // ×10^n (not e+n): the parser reads it back as the same number; "e+21" or "e-9" would be read as Euler's e plus a number
  const exp = p.exp === null ? '' : `×10^${p.exp < 0 ? '-' : ''}${mapDigits(String(Math.abs(p.exp)), syn)}`;
  return (p.neg ? '-' : '') + body + exp;
}

/** The number in front of √ or π: none for 1, and no denominator for a whole one (5√2, never a fraction over 1). */
const coefParts = (a: Rat, syn: NumberSyntax): { num: string; den: string } | null => (a.n === 1n && a.d === 1n ? null : { num: fmtAbs(a.n, syn), den: a.d === 1n ? '' : fmtAbs(a.d, syn) });
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

export function formatValue(v: Value, syntax: NumberSyntax = EN, opts: { maxDecimals?: number; mixed?: boolean } = {}): Formatted {
  const maxDecimals = clamp(Math.floor(opts.maxDecimals ?? 12), 0, 60);
  const mixed = opts.mixed ?? false;
  const D = (s: string) => mapDigits(s, syntax);
  switch (v.kind) {
    case 'rat': {
      const r = v.r;
      const neg = r.n < 0n;
      const an = neg ? -r.n : r.n;
      const e = expandDecimal(r, { maxDigits: maxDecimals + 1 }); // +1 so a period that fills the budget is still detected
      let decimal: DecimalForm;
      if (e.repeat !== '') decimal = { lead: lead(e.negative, e.int, e.frac, syntax) + (e.frac === '' ? syntax.decimal : ''), repeat: D(e.repeat), ellipsis: false, approx: false };
      else {
        const cut = e.frac.length > maxDecimals; // the +1 probe digit must not leak into the display
        decimal = { lead: lead(e.negative, e.int, cut ? e.frac.slice(0, maxDecimals) : e.frac, syntax), repeat: '', ellipsis: e.truncated || cut, approx: false };
      }
      const sign = neg ? '-' : '';
      if (r.isInt()) return { exact: { type: 'integer', text: formatInteger(r.n, syntax) }, decimal, plain: sign + D(an.toString()) };
      if (mixed && an > r.d) {
        const whole = an / r.d, num = an % r.d;
        return { exact: { type: 'mixed', negative: neg, whole: fmtAbs(whole, syntax), num: fmtAbs(num, syntax), den: fmtAbs(r.d, syntax) }, decimal, plain: `${sign}${D(whole.toString())} ${D(num.toString())}/${D(r.d.toString())}` };
      }
      return { exact: { type: 'fraction', negative: neg, num: fmtAbs(an, syntax), den: fmtAbs(r.d, syntax) }, decimal, plain: `${sign}${D(an.toString())}/${D(r.d.toString())}` };
    }
    case 'pi': {
      const neg = v.coef.n < 0n, a = v.coef.abs();
      const body = a.n === 1n && a.d === 1n ? 'π' : a.d === 1n ? `${D(a.n.toString())}π` : a.n === 1n ? `π/${D(a.d.toString())}` : `${D(a.n.toString())}π/${D(a.d.toString())}`;
      return { exact: { type: 'pi', negative: neg, coef: coefParts(a, syntax) }, decimal: irrationalDecimal(v.coef.mul(PI_RAT), maxDecimals, syntax), plain: (neg ? '-' : '') + body };
    }
    case 'surd': {
      const neg = v.coef.n < 0n, a = v.coef.abs();
      const body = `${a.n === 1n ? '' : D(a.n.toString())}√${D(v.radicand.toString())}${a.d === 1n ? '' : `/${D(a.d.toString())}`}`;
      return { exact: { type: 'surd', negative: neg, coef: coefParts(a, syntax), radicand: fmtAbs(v.radicand, syntax) }, decimal: irrationalDecimal(v.coef.mul(sqrtPrecise(v.radicand)), maxDecimals, syntax), plain: (neg ? '-' : '') + body };
    }
    case 'approx': {
      const p = approxParts(v.x, maxDecimals);
      const text = approxText(p, syntax, true);
      return { exact: { type: 'approx', text }, decimal: { lead: text, repeat: '', ellipsis: false, approx: true }, plain: approxText(p, syntax, false) };
    }
  }
}
