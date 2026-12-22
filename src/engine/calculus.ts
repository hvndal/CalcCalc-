/**
 * Symbolic calculus engine (Calculus I, II and an intro to III) with worked steps.
 *
 * API SUMMARY
 *   Expressions   parseExpr, formatExpr, simplify, sameExpr, evalExpr, evalRat, toRat, substitute, dependsOn, variablesOf, asQuotient, key
 *   Derivatives   differentiate, derivativeExpr, nthDerivative, partial, gradient, secondPartials
 *   Integrals     integrate (indefinite), definiteIntegral, doubleIntegralRect
 *   Limits        limit
 *   Series        maclaurin, taylor, evalSeries (power series), seriesTest (convergence tests)
 *   Calculus I    criticalPoints, inflectionPoints, newton, riemann, solveEquation
 *   Parametric    parametricSlope, arcLengthApprox, polarArea
 *
 * Conventions
 *   - Expr is a plain tree: num | var | const (e, pi) | add | mul | pow | fn. There is no sub/div/neg/sqrt/exp node:
 *     a − b = a + (−1)·b, a/b = a·b^−1, sqrt(u) = u^(1/2), exp(u) = e^u. Coefficients are `Rat` (bigint rationals).
 *   - Text input accepts `log` and `ln` for the natural logarithm (there is no base-10 log), `exp`, `sqrt`/√,
 *     sin cos tan sec csc cot, asin/arcsin acos/arccos atan/arctan, abs or |x|, n! (factorial, series only),
 *     pi/π, e, the Unicode minus, × ÷ · and superscripts such as x².
 *   - Real odd roots are used for fractional powers of negative numbers with an odd denominator: x^(1/3) at −8 is −2.
 *   - Everything is deterministic. Bad user input never throws: parseExpr returns null, integrate/taylor return null, solvers return
 *     NaN/empty. The one exception is differentiate/derivativeExpr on a factorial, which throws RangeError.
 *   - `definiteIntegral` here (Expr integrands) is a different function from the polynomial `definiteIntegral` in ./lab.
 */
import { Rat } from './rat';
import { Poly, evalPoly, derivative as polyDerivative, antiderivative as polyAntiderivative } from './lab';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type FnName = 'sin' | 'cos' | 'tan' | 'ln' | 'abs' | 'asin' | 'acos' | 'atan' | 'fact';

export type Expr =
  | { t: 'num'; v: Rat }
  | { t: 'var'; name: string }
  | { t: 'const'; name: 'e' | 'pi' }
  | { t: 'add'; args: Expr[] }
  | { t: 'mul'; args: Expr[] }
  | { t: 'pow'; base: Expr; exp: Expr }
  | { t: 'fn'; name: FnName; arg: Expr };

export type Rule =
  | 'constant' | 'identity' | 'power' | 'constant-multiple' | 'sum' | 'product' | 'quotient' | 'chain'
  | 'exponential' | 'logarithmic' | 'trig' | 'inverse-trig' | 'abs' | 'partial' | 'repeat'
  | 'table' | 'linear' | 'substitution' | 'parts' | 'partial-fractions' | 'trig-power' | 'rewrite';

/** One worked line: print `rule: from → to`. `from`/`to` are already formatted with formatExpr. */
export interface Step { rule: Rule; from: string; to: string }

// ---------------------------------------------------------------------------
// Builders and small helpers (internal)
// ---------------------------------------------------------------------------

const num = (v: Rat | number): Expr => ({ t: 'num', v: typeof v === 'number' ? Rat.of(v) : v });
const ZERO = num(0);
const ONE = num(1);
const MINUS_ONE = num(-1);
const HALF = num(Rat.of(1, 2));
const vr = (name: string): Expr => ({ t: 'var', name });
const E_CONST: Expr = { t: 'const', name: 'e' };
const PI_CONST: Expr = { t: 'const', name: 'pi' };
const add = (...args: Expr[]): Expr => ({ t: 'add', args });
const mul = (...args: Expr[]): Expr => ({ t: 'mul', args });
const pw = (base: Expr, exp: Expr): Expr => ({ t: 'pow', base, exp });
const fn = (name: FnName, arg: Expr): Expr => ({ t: 'fn', name, arg });
const neg = (e: Expr): Expr => (e.t === 'num' ? num(e.v.neg()) : mul(MINUS_ONE, e));
const inv = (e: Expr): Expr => pw(e, MINUS_ONE);
const expo = (u: Expr): Expr => pw(E_CONST, u);
const sqrtE = (u: Expr): Expr => pw(u, HALF);
const lnAbs = (u: Expr): Expr => fn('ln', fn('abs', u));

const isZero = (e: Expr): boolean => e.t === 'num' && e.v.sign() === 0;
const isOne = (e: Expr): boolean => e.t === 'num' && e.v.eq(Rat.ONE);
const intOf = (e: Expr): number | null => (e.t === 'num' && e.v.isInt() && e.v.abs().lte(Rat.of(1e9)) ? Number(e.v.n) : null);

const FN_ORDER: Record<FnName, number> = { sin: 0, cos: 1, tan: 2, ln: 3, abs: 4, asin: 5, acos: 6, atan: 7, fact: 8 };
const MAX_EXPAND_TERMS = 400;
const MAX_BITS = 6000;

/** Canonical string key: used for structural equality and sorting. */
export function key(e: Expr): string {
  switch (e.t) {
    case 'num': return '#' + e.v.toString();
    case 'var': return e.name;
    case 'const': return '$' + e.name;
    case 'add': return '(+ ' + e.args.map(key).join(' ') + ')';
    case 'mul': return '(* ' + e.args.map(key).join(' ') + ')';
    case 'pow': return '(^ ' + key(e.base) + ' ' + key(e.exp) + ')';
    case 'fn': return '(' + e.name + ' ' + key(e.arg) + ')';
  }
}

/** True when `v` occurs anywhere in e. */
export function dependsOn(e: Expr, v: string): boolean {
  switch (e.t) {
    case 'num': case 'const': return false;
    case 'var': return e.name === v;
    case 'add': case 'mul': return e.args.some((a) => dependsOn(a, v));
    case 'pow': return dependsOn(e.base, v) || dependsOn(e.exp, v);
    case 'fn': return dependsOn(e.arg, v);
  }
}

/** Free variable names in e, sorted. */
export function variablesOf(e: Expr): string[] {
  const out = new Set<string>();
  const walk = (x: Expr): void => {
    switch (x.t) {
      case 'var': out.add(x.name); break;
      case 'add': case 'mul': x.args.forEach(walk); break;
      case 'pow': walk(x.base); walk(x.exp); break;
      case 'fn': walk(x.arg); break;
      default: break;
    }
  };
  walk(e);
  return [...out].sort();
}

const mapExpr = (e: Expr, f: (x: Expr) => Expr): Expr => {
  switch (e.t) {
    case 'add': return { t: 'add', args: e.args.map(f) };
    case 'mul': return { t: 'mul', args: e.args.map(f) };
    case 'pow': return { t: 'pow', base: f(e.base), exp: f(e.exp) };
    case 'fn': return { t: 'fn', name: e.name, arg: f(e.arg) };
    default: return e;
  }
};

const replaceVar = (e: Expr, v: string, r: Expr): Expr => (e.t === 'var' ? (e.name === v ? r : e) : mapExpr(e, (x) => replaceVar(x, v, r)));

/** Replace every occurrence of variable v by `value` and simplify. */
export function substitute(e: Expr, v: string, value: Expr): Expr {
  return simplify(replaceVar(e, v, value));
}

const replaceExpr = (e: Expr, k: string, r: Expr): Expr => (key(e) === k ? r : mapExpr(e, (x) => replaceExpr(x, k, r)));

const size = (e: Expr): number => {
  switch (e.t) {
    case 'add': case 'mul': return 1 + e.args.reduce((s, a) => s + size(a), 0);
    case 'pow': return 1 + size(e.base) + size(e.exp);
    case 'fn': return 1 + size(e.arg);
    default: return 1;
  }
};

// ---------------------------------------------------------------------------
// Parsing
// ---------------------------------------------------------------------------

const MAX_LEN = 200;
const MAX_DEPTH = 40;
const SUP_MAP: Record<string, string> = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-' };
const FN_NAMES: Record<string, string> = {
  sin: 'sin', cos: 'cos', tan: 'tan', sec: 'sec', csc: 'csc', cot: 'cot', exp: 'exp', ln: 'ln', log: 'ln', sqrt: 'sqrt', abs: 'abs',
  asin: 'asin', arcsin: 'asin', acos: 'acos', arccos: 'acos', atan: 'atan', arctan: 'atan',
};
const FN_KEYS = Object.keys(FN_NAMES).sort((a, b) => b.length - a.length);

class ParseFail extends Error {}

const applyFn = (name: string, a: Expr): Expr => {
  switch (name) {
    case 'exp': return expo(a);
    case 'sqrt': return sqrtE(a);
    case 'sec': return inv(fn('cos', a));
    case 'csc': return inv(fn('sin', a));
    case 'cot': return mul(fn('cos', a), inv(fn('sin', a)));
    default: return fn(name as FnName, a);
  }
};

/**
 * Parse text such as "3x^2 - x/2 + 5", "2sin(x)", "x(x+1)", "e^(2x)", "sqrt(1+x^2)", "ln(x)/x".
 * Implicit multiplication has the same precedence as `*` and `/` (so 3/4x = (3/4)x). Returns null on anything unparseable.
 */
export function parseExpr(text: string, vars: string[] = ['x']): Expr | null {
  if (typeof text !== 'string' || text.length > MAX_LEN || /[\d.]\s+[\d.]/.test(text)) return null;
  let s = text
    .replace(/[−–—]/g, '-')
    .replace(/[×·⋅∙]/g, '*')
    .replace(/÷/g, '/')
    .replace(/π/g, 'pi')
    .replace(/√/g, '§')
    .replace(/\*\*/g, '^')
    .replace(/[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (m) => '^(' + Array.from(m, (c) => SUP_MAP[c]).join('') + ')')
    .replace(/\s+/g, '');
  if (!vars.some((v) => v !== v.toLowerCase())) s = s.toLowerCase();
  if (!s) return null;
  const names = [...vars].filter((n) => n.length > 0).sort((a, b) => b.length - a.length);
  let i = 0;
  let depth = 0;
  let inBar = false;
  const fail = (): never => { throw new ParseFail(); };
  const enter = (): void => { if (++depth > MAX_DEPTH) fail(); };
  const leave = (): void => { depth--; };
  const isLetter = (c: string | undefined): boolean => c !== undefined && /\p{L}/u.test(c);
  const isDigit = (c: string | undefined): boolean => c !== undefined && c >= '0' && c <= '9';
  const startsAtom = (c: string | undefined): boolean => isLetter(c) || c === '(' || c === '§' || (c === '|' && !inBar);

  const mulNode = (a: Expr, b: Expr): Expr => (a.t === 'num' && b.t === 'num' ? num(a.v.mul(b.v)) : mul(a, b));
  const negNode = (a: Expr): Expr => neg(a);
  const divNode = (a: Expr, b: Expr): Expr => {
    if (b.t === 'num') {
      if (b.v.sign() === 0) return fail();
      return mulNode(a, num(b.v.inv()));
    }
    return mul(a, inv(b));
  };

  const parseNumber = (): Expr => {
    const st = i;
    while (isDigit(s[i])) i++;
    if (s[i] === '.') {
      i++;
      const f = i;
      while (isDigit(s[i])) i++;
      if (i === f) return fail();
    }
    const t = s.slice(st, i);
    return num(Rat.of(t.startsWith('.') ? '0' + t : t));
  };
  const expect = (c: string): void => { if (s[i] !== c) fail(); i++; };

  const parsePrimary = (): Expr => {
    const c = s[i];
    if (isDigit(c) || c === '.') return parseNumber();
    if (c === '(') {
      i++;
      const saved = inBar;
      inBar = false;
      const e = parseSum();
      inBar = saved;
      expect(')');
      return e;
    }
    if (c === '|') {
      if (inBar) return fail();
      i++;
      inBar = true;
      const e = parseSum();
      inBar = false;
      expect('|');
      return fn('abs', e);
    }
    if (c === '§') {
      i++;
      enter();
      const a = s[i] === '(' ? parsePrimary() : parsePostfix();
      leave();
      return sqrtE(a);
    }
    if (isLetter(c)) {
      const rest = s.slice(i);
      for (const f of FN_KEYS) {
        if (rest.startsWith(f) && (rest[f.length] === '(' || rest[f.length] === '^')) {
          i += f.length;
          let power: Expr | null = null;
          if (s[i] === '^') {
            i++;
            enter();
            power = s[i] === '(' ? parsePrimary() : parseNumber();
            leave();
          }
          expect('(');
          const saved = inBar;
          inBar = false;
          const arg = parseSum();
          inBar = saved;
          expect(')');
          const r = applyFn(FN_NAMES[f], arg);
          return power ? pw(r, power) : r;
        }
      }
      for (const n of names) {
        if (rest.startsWith(n)) { i += n.length; return vr(n); }
      }
      if (rest.startsWith('pi')) { i += 2; return PI_CONST; }
      if (rest[0] === 'e') { i += 1; return E_CONST; }
    }
    return fail();
  };
  const parsePostfix = (): Expr => {
    let p = parsePrimary();
    while (s[i] === '!' && s[i + 1] !== '=') { i++; p = fn('fact', p); }
    return p;
  };
  const parseExponent = (): Expr => {
    enter();
    let r: Expr;
    if (s[i] === '-') { i++; r = negNode(parseExponent()); }
    else if (s[i] === '+') { i++; r = parseExponent(); }
    else r = parsePower();
    leave();
    return r;
  };
  const parsePower = (): Expr => {
    const base = parsePostfix();
    if (s[i] === '^') { i++; return pw(base, parseExponent()); }
    return base;
  };
  const parseUnary = (): Expr => {
    enter();
    let r: Expr;
    if (s[i] === '-') { i++; r = negNode(parseUnary()); }
    else if (s[i] === '+') { i++; r = parseUnary(); }
    else r = parsePower();
    leave();
    return r;
  };
  const parseProd = (): Expr => {
    let acc = parseUnary();
    for (;;) {
      const c = s[i];
      if (c === '*') { i++; acc = mulNode(acc, parseUnary()); }
      else if (c === '/') { i++; acc = divNode(acc, parseUnary()); }
      else if (startsAtom(c)) acc = mulNode(acc, parsePower());
      else break;
    }
    return acc;
  };
  function parseSum(): Expr {
    enter();
    let acc = parseProd();
    while (s[i] === '+' || s[i] === '-') {
      const op = s[i++];
      const t = parseProd();
      acc = add(acc, op === '+' ? t : negNode(t));
    }
    leave();
    return acc;
  }

  try {
    const e = parseSum();
    return i === s.length ? e : null;
  } catch (err) {
    if (err instanceof ParseFail || err instanceof RangeError || err instanceof SyntaxError) return null;
    throw err;
  }
}

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------

const MINUS = '−';
const SUPERSCRIPTS = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const toSup = (n: number): string => String(n).split('').map((d) => SUPERSCRIPTS[Number(d)]).join('');
const FN_TEXT: Record<FnName, string> = { sin: 'sin', cos: 'cos', tan: 'tan', ln: 'ln', abs: 'abs', asin: 'arcsin', acos: 'arccos', atan: 'arctan', fact: 'fact' };

/** Split a product into coefficient, numerator factors and denominator factors (denominators already inverted). */
export function asQuotient(e: Expr): { coef: Rat; num: Expr[]; den: Expr[] } {
  const flat: Expr[] = [];
  const visit = (a: Expr): void => { if (a.t === 'mul') a.args.forEach(visit); else flat.push(a); };
  visit(e);
  let coef = Rat.ONE;
  const n: Expr[] = [];
  const d: Expr[] = [];
  for (const f of flat) {
    if (f.t === 'num') coef = coef.mul(f.v);
    else if (f.t === 'pow' && f.exp.t === 'num' && f.exp.v.sign() < 0) {
      const k = f.exp.v.neg();
      d.push(k.eq(Rat.ONE) ? f.base : pw(f.base, num(k)));
    } else n.push(f);
  }
  return { coef, num: n, den: d };
}

interface Piece { s: string; kind: 'num' | 'varish' | 'group' | 'other' }

/** Readable text: "3x² − x/2 + 5", "sin(x)·cos(x)", "e^(2x)", "1/x". Uses U+2212 for minus. */
export function formatExpr(e: Expr, opts: { superscripts?: boolean } = {}): string {
  const sup = opts.superscripts ?? true;
  const wrap = (str: string, prec: number, need: number): string => (prec < need ? `(${str})` : str);
  const precOf = (str: string, base: number): number => (str.startsWith(MINUS) ? Math.min(base, 1) : base);

  const fmtRat = (r: Rat): string => (r.sign() < 0 ? MINUS : '') + r.n.toString().replace('-', '') + (r.isInt() ? '' : '/' + r.d.toString());

  const fmt = (x: Expr, need: number): string => {
    switch (x.t) {
      case 'num': {
        const str = fmtRat(x.v);
        return wrap(str, x.v.sign() < 0 ? 1 : x.v.isInt() ? 4 : 2, need);
      }
      case 'var': return x.name;
      case 'const': return x.name === 'pi' ? 'π' : 'e';
      case 'fn': {
        if (x.name === 'abs') return `|${fmt(x.arg, 0)}|`;
        if (x.name === 'fact') return fmt(x.arg, 4) + '!';
        return `${FN_TEXT[x.name]}(${fmt(x.arg, 0)})`;
      }
      case 'add': {
        const terms: Expr[] = [];
        const visit = (a: Expr): void => { if (a.t === 'add') a.args.forEach(visit); else terms.push(a); };
        visit(x);
        let out = '';
        terms.forEach((t, idx) => {
          const str = fmt(t, 1);
          if (idx === 0) out = str;
          else if (str.startsWith(MINUS)) out += ' − ' + str.slice(1);
          else out += ' + ' + str;
        });
        return wrap(out || '0', 1, need);
      }
      case 'mul': {
        const str = fmtMul(x);
        return wrap(str, precOf(str, 2), need);
      }
      case 'pow': {
        const r = fmtPow(x.base, x.exp);
        return wrap(r.s, r.prec, need);
      }
    }
  };

  const atomicExp = (x: Expr): boolean => x.t === 'var' || x.t === 'const' || (x.t === 'num' && x.v.isInt() && x.v.sign() >= 0);

  const fmtPowPos = (base: Expr, ex: Expr): { s: string; prec: number } => {
    if (ex.t === 'num' && sup && ex.v.isInt() && ex.v.sign() >= 0 && ex.v.lte(Rat.of(99))) {
      return { s: fmt(base, 4) + toSup(Number(ex.v.n)), prec: 3 };
    }
    const es = atomicExp(ex) ? fmt(ex, 4) : `(${fmt(ex, 0)})`;
    return { s: fmt(base, 4) + '^' + es, prec: 3 };
  };

  const fmtPow = (base: Expr, ex: Expr): { s: string; prec: number } => {
    if (ex.t === 'num') {
      const r = ex.v;
      if (r.eq(Rat.of(1, 2))) return { s: `sqrt(${fmt(base, 0)})`, prec: 4 };
      if (r.eq(Rat.of(-1, 2))) return { s: `1/sqrt(${fmt(base, 0)})`, prec: 2 };
      if (r.sign() < 0) {
        const k = r.neg();
        return { s: '1/' + (k.eq(Rat.ONE) ? fmt(base, 3) : fmtPowPos(base, num(k)).s), prec: 2 };
      }
    }
    return fmtPowPos(base, ex);
  };

  const isVarish = (x: Expr): boolean => x.t === 'var' || (x.t === 'const' && x.name === 'pi') || (x.t === 'pow' && (x.base.t === 'var' || (x.base.t === 'const' && x.base.name === 'pi')) && (x.exp.t !== 'num' || x.exp.v.sign() >= 0));

  const piece = (x: Expr): Piece => {
    const s0 = fmt(x, 3);
    if (x.t === 'num') return { s: s0, kind: 'num' };
    if (isVarish(x) && !s0.startsWith('1/')) return { s: s0, kind: 'varish' };
    if (s0.startsWith('(')) return { s: s0, kind: 'group' };
    return { s: s0, kind: 'other' };
  };

  const join = (ps: Piece[]): string => {
    let out = '';
    ps.forEach((p, idx) => {
      if (idx === 0) { out = p.s; return; }
      const prev = ps[idx - 1];
      let sep = '·';
      if (prev.kind === 'num' && p.kind !== 'num') sep = '';
      else if (prev.kind === 'varish' && (p.kind === 'varish' || p.kind === 'group')) sep = '';
      else if (prev.kind === 'group' && p.kind === 'group') sep = '';
      out += sep + p.s;
    });
    return out;
  };

  const fmtMul = (x: Expr): string => {
    const q = asQuotient(x);
    const sign = q.coef.sign() < 0 ? MINUS : '';
    const cn = q.coef.abs().n;
    const cd = q.coef.d;
    const numPieces: Piece[] = [];
    if (cn !== 1n || q.num.length === 0) numPieces.push({ s: cn.toString(), kind: 'num' });
    q.num.forEach((f) => numPieces.push(piece(f)));
    const denPieces: Piece[] = [];
    if (cd !== 1n) denPieces.push({ s: cd.toString(), kind: 'num' });
    q.den.forEach((f) => denPieces.push(piece(f)));
    let body = join(numPieces);
    if (denPieces.length > 0) {
      const d = join(denPieces);
      let flatStr = d;
      for (let prev = ''; prev !== flatStr;) { prev = flatStr; flatStr = flatStr.replace(/\([^()]*\)/g, ''); }
      body += '/' + (denPieces.length > 1 || /[ ·]/.test(flatStr) ? `(${d})` : d);
    }
    return q.coef.sign() === 0 ? '0' : sign + body;
  };

  return fmt(e, 0);
}

// ---------------------------------------------------------------------------
// Exact and numeric evaluation
// ---------------------------------------------------------------------------

const bitLen = (n: bigint): number => (n < 0n ? -n : n).toString(2).length;

/** Exact integer k-th root of a non-negative bigint, or null. */
function iroot(n: bigint, k: number): bigint | null {
  if (n < 0n || k < 1 || k > 40) return null;
  if (n < 2n || k === 1) return n;
  let lo = 1n;
  let hi = 1n << BigInt(Math.ceil(bitLen(n) / k) + 1);
  const K = BigInt(k);
  while (lo < hi) {
    const mid = (lo + hi) >> 1n;
    if (mid ** K < n) lo = mid + 1n; else hi = mid;
  }
  return lo ** K === n ? lo : null;
}

/** Exact rational power: Rat, 'undef' (0^0, 0^−1) or null (not exactly representable / too large). */
function ratPow(b: Rat, p: Rat): Rat | 'undef' | null {
  if (b.sign() === 0) return p.sign() > 0 ? Rat.ZERO : 'undef';
  if (p.isInt()) {
    if (p.abs().gt(Rat.of(2000)) || (bitLen(b.n) + bitLen(b.d)) * Number(p.abs().n) > MAX_BITS) return null;
    return b.pow(Number(p.n));
  }
  if (p.d > 40n || p.n > 1000n || p.n < -1000n) return null;
  const q = Number(p.d);
  let nr: bigint | null;
  let dr: bigint | null;
  let negative = false;
  if (b.sign() < 0) {
    if (q % 2 === 0) return null;
    negative = true;
  }
  nr = iroot(b.n < 0n ? -b.n : b.n, q);
  dr = iroot(b.d, q);
  if (nr === null || dr === null) return null;
  const root = Rat.of(negative ? -nr : nr, dr);
  return ratPow(root, Rat.of(p.n));
}

/** Exact evaluation with an environment of rational values. Rat, 'undef' (division by zero etc.) or null (not exact). */
function exact(e: Expr, env: Record<string, Rat>): Rat | 'undef' | null {
  switch (e.t) {
    case 'num': return e.v;
    case 'const': return null;
    case 'var': return env[e.name] ?? null;
    case 'add': {
      let acc = Rat.ZERO;
      let state: 'ok' | 'undef' | 'null' = 'ok';
      for (const a of e.args) {
        const r = exact(a, env);
        if (r === 'undef') state = 'undef';
        else if (r === null) { if (state === 'ok') state = 'null'; }
        else acc = acc.add(r);
      }
      return state === 'undef' ? 'undef' : state === 'null' ? null : acc;
    }
    case 'mul': {
      let acc = Rat.ONE;
      let state: 'ok' | 'undef' | 'null' = 'ok';
      for (const a of e.args) {
        const r = exact(a, env);
        if (r === 'undef') state = 'undef';
        else if (r === null) { if (state === 'ok') state = 'null'; }
        else acc = acc.mul(r);
      }
      return state === 'undef' ? 'undef' : state === 'null' ? null : acc;
    }
    case 'pow': {
      const ex = exact(e.exp, env);
      if (ex === 'undef') return 'undef';
      if (e.base.t === 'const' && e.base.name === 'e') return ex !== null && ex.sign() === 0 ? Rat.ONE : null;
      const b = exact(e.base, env);
      if (b === 'undef') return 'undef';
      if (b === null || ex === null) return null;
      return ratPow(b, ex);
    }
    case 'fn': {
      const a = exact(e.arg, env);
      if (a === 'undef') return 'undef';
      if (a === null) return null;
      const z = a.sign() === 0;
      switch (e.name) {
        case 'ln': return a.sign() <= 0 ? 'undef' : a.eq(Rat.ONE) ? Rat.ZERO : null;
        case 'abs': return a.abs();
        case 'sin': case 'tan': case 'atan': case 'asin': return z ? Rat.ZERO : null;
        case 'cos': return z ? Rat.ONE : null;
        case 'acos': return a.eq(Rat.ONE) ? Rat.ZERO : null;
        case 'fact': {
          if (!a.isInt() || a.sign() < 0) return 'undef';
          if (a.gt(Rat.of(60))) return null;
          let f = 1n;
          for (let k = 2n; k <= a.n; k++) f *= k;
          return Rat.of(f);
        }
      }
    }
  }
}

/** Exact evaluation: a Rat when every step is exactly rational (sin 0, ln 1, perfect roots, ...), else null. Never throws. */
export function evalRat(e: Expr, env: Record<string, Rat> = {}): Rat | null {
  const r = exact(e, env);
  return r === 'undef' ? null : r;
}

/** Exact rational value of a variable-free expression, or null. */
export function toRat(e: Expr): Rat | null {
  return evalRat(e, {});
}

const FACT_CACHE: number[] = [1];
function factorial(n: number): number {
  if (!Number.isInteger(n) || n < 0 || n > 170) return NaN;
  for (let k = FACT_CACHE.length; k <= n; k++) FACT_CACHE.push(FACT_CACHE[k - 1] * k);
  return FACT_CACHE[n];
}

function powNum(b: number, x: number): number {
  if (b === 0 && x <= 0) return NaN;
  if (b < 0 && !Number.isInteger(x)) {
    for (let q = 3; q <= 9; q += 2) {
      const p = x * q;
      if (Math.abs(p - Math.round(p)) < 1e-12) return (Math.round(p) % 2 === 0 ? 1 : -1) * Math.pow(-b, x);
    }
    return NaN;
  }
  return Math.pow(b, x);
}

/** Numeric value; NaN where undefined (ln of non-positive, 0^−1, missing variable, ...). */
export function evalExpr(e: Expr, vars: Record<string, number> = {}): number {
  switch (e.t) {
    case 'num': return e.v.toNumber();
    case 'var': { const x = vars[e.name]; return x === undefined ? NaN : x; }
    case 'const': return e.name === 'pi' ? Math.PI : Math.E;
    case 'add': { let s = 0; for (const a of e.args) s += evalExpr(a, vars); return s; }
    case 'mul': { let p = 1; for (const a of e.args) p *= evalExpr(a, vars); return p; }
    case 'pow': return powNum(evalExpr(e.base, vars), evalExpr(e.exp, vars));
    case 'fn': {
      const a = evalExpr(e.arg, vars);
      switch (e.name) {
        case 'sin': return Math.sin(a);
        case 'cos': return Math.cos(a);
        case 'tan': return Math.tan(a);
        case 'ln': return a > 0 ? Math.log(a) : NaN;
        case 'abs': return Math.abs(a);
        case 'asin': return Math.asin(a);
        case 'acos': return Math.acos(a);
        case 'atan': return Math.atan(a);
        case 'fact': return factorial(a);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Simplification
// ---------------------------------------------------------------------------

const isConstE = (e: Expr): boolean => e.t === 'const' && e.name === 'e';

const isPolyLike = (e: Expr): boolean => {
  switch (e.t) {
    case 'num': case 'var': case 'const': return true;
    case 'add': case 'mul': return e.args.every(isPolyLike);
    case 'pow': return (e.base.t === 'var' || e.base.t === 'const') && e.exp.t === 'num' && e.exp.v.isInt() && e.exp.v.sign() >= 0;
    default: return false;
  }
};

/** [rank, idx, key] used to order the factors of a product (constants, variables, sums, exponentials, functions, denominators). */
function factorRank(f: Expr): [number, number, string] {
  const b = f.t === 'pow' ? f.base : f;
  if (f.t === 'pow' && f.exp.t === 'num' && f.exp.v.sign() < 0) return [3, 0, key(f)];
  if (f.t === 'pow' && (f.base.t === 'num' || f.base.t === 'const') && f.exp.t !== 'num') return [2, 0, key(f)];
  if (b.t === 'const') return [0, b.name === 'e' ? 0 : 1, ''];
  if (b.t === 'var') return [1, 0, b.name];
  if (b.t === 'add') return [1, 1, key(b)];
  if (f.t === 'pow' && (f.base.t === 'num' || f.base.t === 'const')) return [2, 0, key(f)];
  if (b.t === 'fn') return [2, 1 + FN_ORDER[b.name], key(f)];
  return [2, 20, key(f)];
}
const cmpFactor = (a: Expr, b: Expr): number => {
  const x = factorRank(a);
  const y = factorRank(b);
  return x[0] - y[0] || x[1] - y[1] || (x[2] < y[2] ? -1 : x[2] > y[2] ? 1 : 0);
};

/** Degree used to order the terms of a sum: variable powers add up, everything else counts 0. */
const degreeOf = (rest: Expr[]): number => {
  let d = 0;
  for (const f of rest) {
    if (f.t === 'var') d += 1;
    else if (f.t === 'pow' && f.base.t === 'var' && f.exp.t === 'num') d += f.exp.v.toNumber();
  }
  return d;
};

const monoOf = (rest: Expr[]): Map<string, number> => {
  const m = new Map<string, number>();
  for (const f of rest) {
    if (f.t === 'var') m.set(f.name, (m.get(f.name) ?? 0) + 1);
    else if (f.t === 'pow' && f.base.t === 'var' && f.exp.t === 'num') m.set(f.base.name, (m.get(f.base.name) ?? 0) + f.exp.v.toNumber());
  }
  return m;
};
/** Same total degree: the term with more of the alphabetically-first variable comes first (x² before xy before y²). */
const cmpMono = (a: Map<string, number>, b: Map<string, number>): number => {
  for (const name of [...new Set([...a.keys(), ...b.keys()])].sort()) {
    const d = (b.get(name) ?? 0) - (a.get(name) ?? 0);
    if (d !== 0) return d;
  }
  return 0;
};

/** Collapse a·sin(u)²·R + a·cos(u)²·R into a·R (the Pythagorean identity) among the grouped terms of a sum. */
function pythagorean(groups: Map<string, { coef: Rat; rest: Expr[] }>, addConst: (x: Rat) => void): void {
  const sk = (rest: Expr[]): string => rest.map(key).sort().join('*');
  const bySorted = new Map<string, string>();
  for (const [k, g] of groups) bySorted.set(sk(g.rest), k);
  for (const [k, g] of [...groups]) {
    const gi = g.rest.findIndex((f) => f.t === 'pow' && f.exp.t === 'num' && f.exp.v.eq(Rat.of(2)) && f.base.t === 'fn' && f.base.name === 'sin');
    if (gi < 0 || !groups.has(k)) continue;
    const sinPow = g.rest[gi] as { t: 'pow'; base: { t: 'fn'; name: FnName; arg: Expr }; exp: Expr };
    const others = g.rest.filter((_, i) => i !== gi);
    const partner = sk([...others, pw(fn('cos', sinPow.base.arg), num(2))]);
    const pk = bySorted.get(partner);
    if (!pk || pk === k) continue;
    const pg = groups.get(pk);
    if (!pg || !pg.coef.eq(g.coef)) continue;
    groups.delete(k);
    groups.delete(pk);
    if (others.length === 0) addConst(g.coef);
    else {
      const nk = others.map(key).join('*');
      const ex = groups.get(nk);
      if (ex) ex.coef = ex.coef.add(g.coef); else groups.set(nk, { coef: g.coef, rest: others });
    }
  }
}

function simpAdd(args: Expr[]): Expr {
  let c = Rat.ZERO;
  const groups = new Map<string, { coef: Rat; rest: Expr[] }>();
  const visit = (a: Expr): void => {
    if (a.t === 'add') { a.args.forEach(visit); return; }
    if (a.t === 'num') { c = c.add(a.v); return; }
    let coef = Rat.ONE;
    let rest: Expr[] = [a];
    if (a.t === 'mul') {
      rest = [];
      for (const f of a.args) { if (f.t === 'num') coef = coef.mul(f.v); else rest.push(f); }
    }
    const k = rest.map(key).join('*');
    const g = groups.get(k);
    if (g) g.coef = g.coef.add(coef); else groups.set(k, { coef, rest });
  };
  args.forEach(visit);
  pythagorean(groups, (x) => { c = c.add(x); });
  const terms: { e: Expr; deg: number; k: string; mono: Map<string, number> }[] = [];
  for (const [k, g] of groups) {
    if (g.coef.sign() === 0) continue;
    const t: Expr = g.coef.eq(Rat.ONE) ? (g.rest.length === 1 ? g.rest[0] : mul(...g.rest)) : mul(num(g.coef), ...g.rest);
    terms.push({ e: t, deg: degreeOf(g.rest), k, mono: monoOf(g.rest) });
  }
  terms.sort((p, q) => q.deg - p.deg || cmpMono(p.mono, q.mono) || (p.k < q.k ? -1 : p.k > q.k ? 1 : 0));
  const out = terms.map((t) => t.e);
  if (c.sign() !== 0) {
    // "1 − x²" reads better than "−x² + 1": a lone negative term followed by a positive constant swaps
    const lead = terms.length === 1 ? terms[0].e : null;
    const leadNeg = lead !== null && lead.t === 'mul' && lead.args[0].t === 'num' && lead.args[0].v.sign() < 0;
    if (leadNeg && c.sign() > 0) out.unshift(num(c)); else out.push(num(c));
  }
  return out.length === 0 ? ZERO : out.length === 1 ? out[0] : add(...out);
}

function factPair(flat: Expr[]): Expr[] {
  // fact(u + k) · fact(u)^−1 → (u + 1)(u + 2)…(u + k); for k < 0 the reciprocal product
  const out = [...flat];
  for (let i = 0; i < out.length; i++) {
    const a = out[i];
    if (a.t !== 'fn' || a.name !== 'fact') continue;
    for (let j = 0; j < out.length; j++) {
      const b = out[j];
      if (j === i || b.t !== 'pow' || b.exp.t !== 'num' || !b.exp.v.eq(Rat.of(-1)) || b.base.t !== 'fn' || b.base.name !== 'fact') continue;
      const diff = simplify(add(a.arg, neg(b.base.arg)));
      const k = diff.t === 'num' ? intOf(diff) : null;
      if (k === null || k > 8 || k < -8) continue;
      const repl: Expr[] = [];
      if (k >= 0) for (let m = 1; m <= k; m++) repl.push(simpAdd([b.base.arg, num(m)]));
      else for (let m = 1; m <= -k; m++) repl.push(simpPow(simpAdd([a.arg, num(m)]), MINUS_ONE));
      const keep = out.filter((_, idx) => idx !== i && idx !== j);
      return factPair([...keep, ...repl]);
    }
  }
  return out;
}

function simpMul(args: Expr[], guard = 0): Expr {
  let c = Rat.ONE;
  let flat: Expr[] = [];
  const visit = (a: Expr): void => {
    if (a.t === 'mul') a.args.forEach(visit);
    else if (a.t === 'num') c = c.mul(a.v);
    else flat.push(a);
  };
  args.forEach(visit);
  if (c.sign() === 0) return ZERO;
  if (flat.some((f) => f.t === 'fn' && f.name === 'fact')) flat = factPair(flat);
  const coefFactor = num(c);
  if (guard < 8 && flat.some((f) => f.t === 'add') && flat.every(isPolyLike)) {
    const lists: Expr[][] = [[coefFactor], ...flat.map((f) => (f.t === 'add' ? f.args : [f]))];
    let prod: Expr[][] = [[]];
    let ok = true;
    for (const lst of lists) {
      const next: Expr[][] = [];
      for (const p of prod) for (const t of lst) next.push([...p, t]);
      prod = next;
      if (prod.length > MAX_EXPAND_TERMS) { ok = false; break; }
    }
    if (ok) return simpAdd(prod.map((fs) => simpMul(fs, guard + 1)));
  }
  const order: string[] = [];
  const groups = new Map<string, { base: Expr; exps: Expr[]; firsts: Expr[] }>();
  for (const f of flat) {
    const base = f.t === 'pow' ? f.base : f;
    const ex = f.t === 'pow' ? f.exp : ONE;
    const k = key(base);
    const g = groups.get(k);
    if (g) { g.exps.push(ex); g.firsts.push(f); } else { groups.set(k, { base, exps: [ex], firsts: [f] }); order.push(k); }
  }
  let again = false;
  let out: Expr[] = [];
  for (const k of order) {
    const g = groups.get(k)!;
    if (g.exps.length === 1) { out.push(g.firsts[0]); continue; }
    const ex = simpAdd(g.exps);
    if (isZero(ex)) { again = true; continue; }
    const kk = intOf(ex);
    if (g.base.t === 'add' && kk !== null && kk >= 2 && kk <= 8 && isPolyLike(g.base)) { out.push(...g.firsts); continue; }
    const p = simpPow(g.base, ex);
    if (p.t === 'num' || p.t === 'mul') again = true;
    out.push(p);
  }
  if (again && guard < 8) return simpMul([coefFactor, ...out], guard + 1);
  if (out.length === 1 && out[0].t === 'add' && !c.eq(Rat.ONE) && guard < 8) {
    return simpAdd(out[0].args.map((t) => simpMul([coefFactor, t], guard + 1)));
  }
  out = out.sort(cmpFactor);
  if (c.eq(Rat.ONE)) return out.length === 0 ? ONE : out.length === 1 ? out[0] : mul(...out);
  return out.length === 0 ? num(c) : mul(num(c), ...out);
}

function simpPow(b: Expr, ex: Expr): Expr {
  if (ex.t === 'num') {
    const r = ex.v;
    if (r.sign() === 0) return ONE;
    if (r.eq(Rat.ONE)) return b;
    if (b.t === 'num') {
      if (b.v.eq(Rat.ONE)) return ONE;
      const p = ratPow(b.v, r);
      if (p !== null && p !== 'undef') return num(p);
      return pw(b, ex);
    }
    if (b.t === 'pow' && (r.isInt() || (b.base.t === 'num' && b.base.v.sign() > 0) || isConstE(b.base) || (b.exp.t === 'num' && b.exp.v.isInt() && b.exp.v.n % 2n !== 0n))) return simpPow(b.base, simpMul([b.exp, ex]));
    if (b.t === 'mul' && r.isInt()) return simpMul(b.args.map((f) => simpPow(f, ex)));
    if (b.t === 'fn' && b.name === 'abs' && r.isInt() && r.n % 2n === 0n) return simpPow(b.arg, ex);
    if (b.t === 'mul' && b.args[0].t === 'num' && b.args[0].v.sign() > 0 && !r.isInt()) {
      const cp = ratPow(b.args[0].v, r);
      if (cp !== null && cp !== 'undef') {
        const rest = b.args.length === 2 ? b.args[1] : mul(...b.args.slice(1));
        return simpMul([num(cp), simpPow(rest, ex)]);
      }
    }
    const k = intOf(ex);
    if (b.t === 'add' && k !== null && k >= 2 && k <= 8 && isPolyLike(b) && Math.pow(b.args.length, k) <= MAX_EXPAND_TERMS) {
      let acc: Expr = b;
      for (let m = 1; m < k; m++) acc = simpMul([acc, b]);
      return acc;
    }
    return pw(b, ex);
  }
  if (isOne(b)) return ONE;
  if (isConstE(b)) {
    if (ex.t === 'fn' && ex.name === 'ln') return ex.arg;
    if (ex.t === 'mul') {
      const li = ex.args.findIndex((a) => a.t === 'fn' && a.name === 'ln');
      if (li >= 0) {
        const l = ex.args[li] as { t: 'fn'; name: FnName; arg: Expr };
        const rest = ex.args.filter((_, idx) => idx !== li);
        return simpPow(l.arg, rest.length === 1 ? rest[0] : simpMul(rest));
      }
    }
  }
  if (b.t === 'pow' && ((b.base.t === 'num' && b.base.v.sign() > 0) || isConstE(b.base))) return simpPow(b.base, simpMul([b.exp, ex]));
  return pw(b, ex);
}

/** The positive version of a negatively-led term (−2x → 2x), or null when it is not negatively led. */
function negLead(a: Expr): Expr | null {
  if (a.t === 'num' && a.v.sign() < 0) return num(a.v.neg());
  if (a.t === 'mul' && a.args[0].t === 'num' && a.args[0].v.sign() < 0) return simpMul([MINUS_ONE, a]);
  return null;
}

const piMultiple = (a: Expr): Rat | null => {
  if (a.t === 'num') return a.v.sign() === 0 ? Rat.ZERO : null;
  if (a.t === 'const' && a.name === 'pi') return Rat.ONE;
  if (a.t === 'mul' && a.args.length === 2 && a.args[0].t === 'num' && a.args[1].t === 'const' && a.args[1].name === 'pi') return a.args[0].v;
  return null;
};
const SIN_SIXTHS: (Rat | null)[] = [Rat.ZERO, Rat.of(1, 2), null, Rat.ONE, null, Rat.of(1, 2), Rat.ZERO, Rat.of(-1, 2), null, Rat.of(-1), null, Rat.of(-1, 2)];

function specialSinCos(name: 'sin' | 'cos', q: Rat): Expr | null {
  const sixths = q.mul(Rat.of(6));
  if (!sixths.isInt()) return null;
  let k = Number(sixths.n % 12n);
  if (k < 0) k += 12;
  if (name === 'cos') k = (k + 3) % 12;
  const r = SIN_SIXTHS[k];
  return r === null ? null : num(r);
}

function simpFn(name: FnName, a: Expr): Expr {
  const odd = name === 'sin' || name === 'tan' || name === 'atan' || name === 'asin';
  if (odd) {
    const p = negLead(a);
    if (p) return simpMul([MINUS_ONE, simpFn(name, p)]);
  }
  if (name === 'cos' || name === 'abs') {
    const p = negLead(a);
    if (p) return simpFn(name, p);
  }
  switch (name) {
    case 'ln':
      if (isOne(a)) return ZERO;
      if (isConstE(a)) return ONE;
      if (a.t === 'pow' && isConstE(a.base)) return a.exp;
      break;
    case 'sin': case 'cos': {
      const q = piMultiple(a);
      if (q) { const r = specialSinCos(name, q); if (r) return r; }
      break;
    }
    case 'tan': {
      const q = piMultiple(a);
      if (q) {
        const quarters = q.mul(Rat.of(4));
        if (quarters.isInt()) {
          let k = Number(quarters.n % 4n);
          if (k < 0) k += 4;
          if (k === 0) return ZERO;
          if (k === 1) return ONE;
          if (k === 3) return MINUS_ONE;
        }
      }
      break;
    }
    case 'abs':
      if (a.t === 'num') return num(a.v.abs());
      if (a.t === 'fn' && a.name === 'abs') return a;
      if (a.t === 'const') return a;
      if (a.t === 'pow' && a.exp.t === 'num' && a.exp.v.isInt() && a.exp.v.n % 2n === 0n) return a;
      break;
    case 'atan':
      if (isZero(a)) return ZERO;
      if (isOne(a)) return mul(num(Rat.of(1, 4)), PI_CONST);
      break;
    case 'asin':
      if (isZero(a)) return ZERO;
      if (isOne(a)) return mul(HALF, PI_CONST);
      break;
    case 'acos':
      if (isOne(a)) return ZERO;
      if (isZero(a)) return mul(HALF, PI_CONST);
      break;
    case 'fact':
      if (a.t === 'num' && a.v.isInt() && a.v.sign() >= 0 && a.v.lte(Rat.of(40))) { const r = exact(fn('fact', a), {}); if (r instanceof Rat) return num(r); }
      break;
  }
  return fn(name, a);
}

const simp = (e: Expr): Expr => {
  switch (e.t) {
    case 'num': case 'var': case 'const': return e;
    case 'add': return simpAdd(e.args.map(simp));
    case 'mul': return simpMul(e.args.map(simp));
    case 'pow': return simpPow(simp(e.base), simp(e.exp));
    case 'fn': return simpFn(e.name, simp(e.arg));
  }
};

/**
 * Canonical form: constants folded with Rat, like terms collected, polynomial products expanded, x^0 → 1, x^1 → x,
 * 1·x → x, e^(ln x) → x, ln(e^x) → x, terms ordered by degree. Idempotent: simplify(simplify(e)) equals simplify(e).
 */
export function simplify(e: Expr): Expr {
  let cur = simp(e);
  for (let i = 0; i < 6; i++) {
    const nx = simp(cur);
    if (key(nx) === key(cur)) return nx;
    cur = nx;
  }
  return cur;
}

/** Structural equality of two expressions after simplification. */
export const sameExpr = (a: Expr, b: Expr): boolean => key(simplify(a)) === key(simplify(b));

// ---------------------------------------------------------------------------
// Polynomial helpers on Rat arrays (lab.ts Poly convention: index = power, trailing zeros trimmed)
// ---------------------------------------------------------------------------

const ptrim = (c: Rat[]): Rat[] => {
  let n = c.length;
  while (n > 0 && c[n - 1].sign() === 0) n--;
  return c.slice(0, n);
};
const P = (coeffs: Rat[]): Poly => ({ coeffs: ptrim(coeffs) });
const pdeg = (p: Poly): number => p.coeffs.length - 1;
const pAdd = (a: Poly, b: Poly): Poly => P(Array.from({ length: Math.max(a.coeffs.length, b.coeffs.length) }, (_, i) => (a.coeffs[i] ?? Rat.ZERO).add(b.coeffs[i] ?? Rat.ZERO)));
const pScale = (a: Poly, k: Rat): Poly => P(a.coeffs.map((c) => c.mul(k)));
const pSub = (a: Poly, b: Poly): Poly => pAdd(a, pScale(b, Rat.of(-1)));
function pMul(a: Poly, b: Poly): Poly {
  if (a.coeffs.length === 0 || b.coeffs.length === 0) return P([]);
  const out: Rat[] = Array.from({ length: a.coeffs.length + b.coeffs.length - 1 }, () => Rat.ZERO);
  a.coeffs.forEach((x, i) => b.coeffs.forEach((y, j) => { out[i + j] = out[i + j].add(x.mul(y)); }));
  return P(out);
}
function pDivMod(a: Poly, b: Poly): { q: Poly; r: Poly } {
  let r = a;
  const q: Rat[] = Array.from({ length: Math.max(0, a.coeffs.length - b.coeffs.length + 1) }, () => Rat.ZERO);
  const lb = b.coeffs[b.coeffs.length - 1];
  while (r.coeffs.length >= b.coeffs.length && r.coeffs.length > 0) {
    const sh = r.coeffs.length - b.coeffs.length;
    const f = r.coeffs[r.coeffs.length - 1].div(lb);
    q[sh] = f;
    r = pSub(r, P([...Array.from({ length: sh }, () => Rat.ZERO), ...b.coeffs.map((c) => c.mul(f))]));
  }
  return { q: P(q), r };
}
function pGcd(a: Poly, b: Poly): Poly {
  let x = a;
  let y = b;
  while (y.coeffs.length > 0) { const r = pDivMod(x, y).r; x = y; y = r; }
  if (x.coeffs.length === 0) return P([Rat.ONE]);
  return pScale(x, x.coeffs[x.coeffs.length - 1].inv());
}
const pEval = (p: Poly, x: Rat): Rat => evalPoly(p, x);
const pLead = (p: Poly): Rat => (p.coeffs.length ? p.coeffs[p.coeffs.length - 1] : Rat.ZERO);
function pPow(a: Poly, k: number): Poly {
  let r = P([Rat.ONE]);
  for (let i = 0; i < k; i++) r = pMul(r, a);
  return r;
}

/** Poly (in v) → Expr. */
function polyToExpr(p: Poly, v: string): Expr {
  const terms: Expr[] = [];
  p.coeffs.forEach((c, k) => {
    if (c.sign() === 0) return;
    terms.push(k === 0 ? num(c) : mul(num(c), k === 1 ? vr(v) : pw(vr(v), num(k))));
  });
  return terms.length === 0 ? ZERO : terms.length === 1 ? terms[0] : add(...terms);
}

/** e as a rational function n/d in v with Rat coefficients (not reduced), or null. */
function toRational(e: Expr, v: string): { n: Poly; d: Poly } | null {
  const ONE_P = P([Rat.ONE]);
  const go = (x: Expr): { n: Poly; d: Poly } | null => {
    switch (x.t) {
      case 'num': return { n: P([x.v]), d: ONE_P };
      case 'var': return x.name === v ? { n: P([Rat.ZERO, Rat.ONE]), d: ONE_P } : null;
      case 'add': {
        let acc = { n: P([]), d: ONE_P };
        for (const a of x.args) {
          const r = go(a);
          if (!r) return null;
          acc = { n: pAdd(pMul(acc.n, r.d), pMul(r.n, acc.d)), d: pMul(acc.d, r.d) };
          if (acc.d.coeffs.length > 60) return null;
        }
        return acc;
      }
      case 'mul': {
        let acc = { n: ONE_P, d: ONE_P };
        for (const a of x.args) {
          const r = go(a);
          if (!r) return null;
          acc = { n: pMul(acc.n, r.n), d: pMul(acc.d, r.d) };
          if (acc.d.coeffs.length > 60 || acc.n.coeffs.length > 60) return null;
        }
        return acc;
      }
      case 'pow': {
        const k = intOf(x.exp);
        if (k === null || Math.abs(k) > 24) return null;
        const r = go(x.base);
        if (!r) return null;
        if (Math.max(r.n.coeffs.length, r.d.coeffs.length) * Math.abs(k) > 80) return null;
        const a = { n: pPow(r.n, Math.abs(k)), d: pPow(r.d, Math.abs(k)) };
        if (k >= 0) return a;
        return a.n.coeffs.length === 0 ? null : { n: a.d, d: a.n };
      }
      default: return null;
    }
  };
  const r = go(e);
  if (!r || r.d.coeffs.length === 0) return null;
  const g = pGcd(r.n, r.d);
  const n = r.n.coeffs.length === 0 ? r.n : pDivMod(r.n, g).q;
  const d = pDivMod(r.d, g).q;
  const lc = pLead(d);
  return { n: pScale(n, lc.inv()), d: pScale(d, lc.inv()) };
}

/** e as a polynomial in v with Rat coefficients, or null. */
function toPolyIn(e: Expr, v: string): Poly | null {
  const r = toRational(e, v);
  return r && r.d.coeffs.length === 1 ? r.n : null;
}

// ---------------------------------------------------------------------------
// Differentiation
// ---------------------------------------------------------------------------

interface Rec { steps: Step[] }
const MAX_STEPS = 12;

/** Product with ones dropped (display / light construction, no deep simplification). */
const mulT = (...xs: Expr[]): Expr => {
  const out: Expr[] = [];
  for (const x of xs) {
    if (isZero(x)) return ZERO;
    if (isOne(x)) continue;
    if (x.t === 'mul') out.push(...x.args); else out.push(x);
  }
  return out.length === 0 ? ONE : out.length === 1 ? out[0] : mul(...out);
};
const prodOf = (xs: Expr[]): Expr => (xs.length === 0 ? ONE : xs.length === 1 ? xs[0] : mul(...xs));

const par = (e: Expr, allowNeg: boolean): string => {
  const s = formatExpr(e);
  return e.t === 'add' || (!allowNeg && s.startsWith(MINUS)) ? `(${s})` : s;
};
/** "f·g" for worked steps (ones dropped, sums parenthesised). */
const dotS = (a: Expr, b: Expr): string => {
  if (isOne(a)) return par(b, true);
  if (isOne(b)) return par(a, true);
  return par(a, true) + '·' + par(b, false);
};
/** Chain-rule display: a numeric inner derivative goes in front ("2e^(2x)"), otherwise outer·inner ("cos(x²)·2x"). */
const chainS = (outer: Expr, inner: Expr): string => (inner.t === 'num' && !/^[0-9−]/.test(formatExpr(outer)) ? dotS(inner, outer) : dotS(outer, inner));
const sumS = (parts: string[]): string => parts.filter((p) => p !== '').reduce((acc, p, i) => (i === 0 ? p : p.startsWith(MINUS) ? `${acc} − ${p.slice(1)}` : `${acc} + ${p}`), '');

function outerDerivative(name: FnName, u: Expr): Expr {
  switch (name) {
    case 'sin': return fn('cos', u);
    case 'cos': return neg(fn('sin', u));
    case 'tan': return pw(fn('cos', u), num(-2));
    case 'ln': return inv(u);
    case 'abs': return mul(u, inv(fn('abs', u)));
    case 'asin': return pw(add(ONE, neg(pw(u, num(2)))), num(Rat.of(-1, 2)));
    case 'acos': return neg(pw(add(ONE, neg(pw(u, num(2)))), num(Rat.of(-1, 2))));
    case 'atan': return inv(add(ONE, pw(u, num(2))));
    case 'fact': throw new RangeError('cannot differentiate a factorial');
  }
}

function diff(e: Expr, v: string, rec: Rec | null, depth: number): Expr {
  const at = rec ? rec.steps.length : 0;
  const record = (rule: Rule, to: string | Expr): void => {
    if (rec && depth <= 2 && rec.steps.length < MAX_STEPS) rec.steps.splice(at, 0, { rule, from: formatExpr(e), to: typeof to === 'string' ? to : formatExpr(simplify(to)) });
  };
  const sub = (x: Expr): Expr => diff(x, v, rec, depth + 1);
  switch (e.t) {
    case 'num': case 'const':
      if (depth === 0) record('constant', ZERO);
      return ZERO;
    case 'var':
      if (depth === 0) record(e.name === v ? 'identity' : 'constant', e.name === v ? ONE : ZERO);
      return e.name === v ? ONE : ZERO;
    case 'add': {
      const r = add(...e.args.map(sub));
      record('sum', r);
      return r;
    }
    case 'mul': {
      const deps = e.args.filter((a) => dependsOn(a, v));
      if (deps.length === 0) { if (depth === 0) record('constant', ZERO); return ZERO; }
      const q = asQuotient(e);
      if (q.den.some((x) => dependsOn(x, v)) && q.num.some((x) => dependsOn(x, v))) {
        const u = prodOf([num(q.coef), ...q.num].filter((x) => !isOne(x)));
        const D = prodOf(q.den);
        const du = simplify(sub(u));
        const dD = simplify(sub(D));
        const top = sumS([isZero(du) ? '' : dotS(du, D), isZero(dD) ? '' : (() => { const t = dotS(u, dD); return t.startsWith(MINUS) ? t.slice(1) : MINUS + (t.includes(' ') && !t.startsWith('(') ? `(${t})` : t); })()]);
        record('quotient', `(${top})/${par(pw(D, num(2)), true)}`);
        return mul(add(mul(du, D), neg(mul(u, dD))), pw(D, num(-2)));
      }
      const consts = e.args.filter((a) => !dependsOn(a, v) && !isOne(a));
      if (deps.length === 1 && consts.length === 0) return diff(deps[0], v, rec, depth);
      if (deps.length === 1) {
        const dd = sub(deps[0]);
        const r = mul(...consts, dd);
        record('constant-multiple', r);
        return r;
      }
      const ds = deps.map((f) => simplify(sub(f)));
      const terms = deps.map((_, i) => mulT(...consts, ...deps.map((f, j) => (j === i ? ds[i] : f))));
      const shown = deps.map((_, i) => dotS(prodOf([...consts, ...deps.filter((__, j) => j !== i && j < i), ds[i]]), prodOf(deps.filter((__, j) => j !== i && j > i))));
      record('product', sumS(shown));
      return add(...terms);
    }
    case 'pow': {
      const b = e.base;
      const x = e.exp;
      const depB = dependsOn(b, v);
      const depX = dependsOn(x, v);
      if (!depB && !depX) { if (depth === 0) record('constant', ZERO); return ZERO; }
      if (depB && !depX) {
        const db = sub(b);
        const outer = mul(x, pw(b, simplify(add(x, MINUS_ONE))));
        if (b.t === 'var') { const r = mul(outer); record('power', r); return r; }
        const sdb = simplify(db);
        record('chain', chainS(outer, sdb));
        return mul(outer, sdb);
      }
      if (!depB && depX) {
        const dx = simplify(sub(x));
        const base = isConstE(b) ? ONE : fn('ln', b);
        const r = mul(e, base, dx);
        record(x.t === 'var' ? 'exponential' : 'chain', x.t === 'var' ? r : chainS(mulT(e, base), dx));
        return r;
      }
      const db = simplify(sub(b));
      const dx = simplify(sub(x));
      const r = mul(e, add(mul(dx, fn('ln', b)), mul(x, db, inv(b))));
      record('logarithmic', r);
      return r;
    }
    case 'fn': {
      const u = e.arg;
      const outer = outerDerivative(e.name, u);
      if (u.t === 'var' && u.name === v) {
        record(e.name === 'ln' ? 'logarithmic' : e.name === 'abs' ? 'abs' : e.name === 'asin' || e.name === 'acos' || e.name === 'atan' ? 'inverse-trig' : 'trig', outer);
        return outer;
      }
      const du = simplify(sub(u));
      record('chain', chainS(outer, du));
      return mul(outer, du);
    }
  }
}

/** d/dv of e, simplified, no steps. Other variables are treated as constants. */
export function derivativeExpr(e: Expr, v = 'x'): Expr {
  return simplify(diff(e, v, null, 0));
}

/**
 * Derivative with worked steps: constant, power, constant-multiple, sum, product, quotient and chain rules
 * (also exponential / logarithmic differentiation for a^x and x^x). Steps list the top two levels of the expression,
 * at most 12; `to` shows the rule instantiated (e.g. "2x·sin(x) + x²·cos(x)"), `result` is fully simplified.
 * Throws RangeError only for factorials.
 */
export function differentiate(e: Expr, v = 'x'): { result: Expr; steps: Step[] } {
  const rec: Rec = { steps: [] };
  const raw = diff(e, v, rec, 0);
  return { result: simplify(raw), steps: rec.steps };
}

/** n-th derivative (n clamped to 0..30); one 'repeat' step per order. */
export function nthDerivative(e: Expr, n: number, v = 'x'): { result: Expr; steps: Step[] } {
  const k = Math.max(0, Math.min(30, Math.floor(Number.isFinite(n) ? n : 0)));
  let cur = simplify(e);
  const steps: Step[] = [];
  for (let i = 0; i < k; i++) {
    const next = derivativeExpr(cur, v);
    steps.push({ rule: 'repeat', from: formatExpr(cur), to: formatExpr(next) });
    cur = next;
  }
  return { result: cur, steps };
}

/** ∂e/∂v holding every other variable constant, with steps. */
export function partial(e: Expr, v: string): { result: Expr; steps: Step[] } {
  const r = differentiate(e, v);
  const others = variablesOf(e).filter((x) => x !== v);
  const head: Step = { rule: 'partial', from: formatExpr(e), to: others.length ? `differentiate in ${v}, holding ${others.join(', ')} constant` : `differentiate in ${v}` };
  return { result: r.result, steps: [head, ...r.steps].slice(0, MAX_STEPS) };
}

/** Gradient: one partial derivative per variable, in the order given. */
export function gradient(e: Expr, vars: string[]): { variable: string; result: Expr; steps: Step[] }[] {
  return vars.map((v) => ({ variable: v, ...partial(e, v) }));
}

/** Every second partial ∂²e/∂row∂col (the Hessian), row-major. */
export function secondPartials(e: Expr, vars: string[]): { row: string; col: string; result: Expr }[] {
  const out: { row: string; col: string; result: Expr }[] = [];
  for (const r of vars) {
    const first = derivativeExpr(e, r);
    for (const c of vars) out.push({ row: r, col: c, result: derivativeExpr(first, c) });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Integration
// ---------------------------------------------------------------------------

interface ICtx { steps: Step[]; avoid: Set<string> }

const FRESH = ['u', 'w', 't', 'z', 's', 'r', 'p', 'q'];
const freshVar = (ctx: ICtx): string => {
  const n = FRESH.find((x) => !ctx.avoid.has(x)) ?? 'u' + ctx.avoid.size;
  ctx.avoid.add(n);
  return n;
};

/** Exact square root of a positive rational as an Expr (a number when it is a perfect square). */
const sqrtRat = (r: Rat): Expr => {
  const p = ratPow(r, Rat.of(1, 2));
  return p !== null && p !== 'undef' ? num(p) : sqrtE(num(r));
};

/** u = a·v + b with rational a ≠ 0, else null. */
function linearIn(u: Expr, v: string): { a: Rat; b: Rat } | null {
  if (u.t === 'var') return u.name === v ? { a: Rat.ONE, b: Rat.ZERO } : null;
  const p = toPolyIn(u, v);
  return p && p.coeffs.length === 2 ? { a: p.coeffs[1], b: p.coeffs[0] } : null;
}

const recip = (r: Rat): Expr => num(r.inv());

function quadRadical(q: Expr, v: string, power: 'inverse' | 'direct'): Expr | null {
  const p = toPolyIn(q, v);
  if (!p || pdeg(p) !== 2) return null;
  const [C, B, A] = p.coeffs;
  const h = B.neg().div(A.mul(Rat.of(2)));
  const k = C.sub(B.mul(B).div(A.mul(Rat.of(4))));
  const w: Expr = h.sign() === 0 ? vr(v) : add(vr(v), num(h.neg()));
  let core: Expr;
  let scale: Expr;
  if (A.sign() > 0) {
    const sa = sqrtRat(A);
    core = fn('ln', fn('abs', add(mul(sa, w), sqrtE(q))));
    scale = inv(sa);
    if (power === 'inverse') return mul(scale, core);
    return add(mul(HALF, w, sqrtE(q)), mul(num(k.div(Rat.of(2))), scale, core));
  }
  if (k.sign() > 0) {
    const sa = sqrtRat(A.neg());
    core = fn('asin', mul(sqrtRat(A.neg().div(k)), w));
    scale = inv(sa);
    if (power === 'inverse') return mul(scale, core);
    return add(mul(HALF, w, sqrtE(q)), mul(num(k.div(Rat.of(2))), scale, core));
  }
  return null;
}

/** Table integrals of a dependent atom whose arguments are linear in v: returns [antiderivative, rule] or null. */
function tableIntegral(e: Expr, v: string): [Expr, Rule] | null {
  if (e.t === 'var' && e.name === v) return [mul(HALF, pw(e, num(2))), 'power'];
  if (e.t === 'fn') {
    const lin = linearIn(e.arg, v);
    if (!lin) return null;
    const ia = recip(lin.a);
    const u = e.arg;
    if (e.name === 'sin') return [mul(neg(ia), fn('cos', u)), 'table'];
    if (e.name === 'cos') return [mul(ia, fn('sin', u)), 'table'];
    if (e.name === 'tan') return [mul(neg(ia), lnAbs(fn('cos', u))), 'table'];
    if (e.name === 'abs') return [mul(ia, HALF, u, e), 'table'];
    return null;
  }
  if (e.t !== 'pow') return null;
  const b = e.base;
  const x = e.exp;
  // exponentials e^(ax+b), c^(ax+b)
  if ((isConstE(b) || (b.t === 'num' && b.v.sign() > 0 && !b.v.eq(Rat.ONE))) && dependsOn(x, v)) {
    const lin = linearIn(x, v);
    if (!lin) return null;
    return [isConstE(b) ? mul(recip(lin.a), e) : mul(recip(lin.a), e, inv(fn('ln', b))), 'table'];
  }
  if (x.t !== 'num') return null;
  const n = x.v;
  const lin = linearIn(b, v);
  if (lin) {
    if (n.eq(Rat.of(-1))) return [mul(recip(lin.a), lnAbs(b)), b.t === 'var' ? 'power' : 'linear'];
    const n1 = n.add(Rat.ONE);
    return [mul(num(lin.a.mul(n1).inv()), pw(b, num(n1))), b.t === 'var' ? 'power' : 'linear'];
  }
  if (b.t === 'fn' && (b.name === 'cos' || b.name === 'sin')) {
    const l2 = linearIn(b.arg, v);
    if (!l2) return null;
    const ia = recip(l2.a);
    const u = b.arg;
    if (b.name === 'cos' && n.eq(Rat.of(-2))) return [mul(ia, fn('tan', u)), 'table'];
    if (b.name === 'sin' && n.eq(Rat.of(-2))) return [mul(neg(ia), fn('cos', u), inv(fn('sin', u))), 'table'];
    if (b.name === 'cos' && n.eq(Rat.of(-1))) return [mul(ia, lnAbs(add(inv(fn('cos', u)), mul(fn('sin', u), inv(fn('cos', u)))))), 'table'];
    if (b.name === 'sin' && n.eq(Rat.of(-1))) return [mul(neg(ia), lnAbs(add(inv(fn('sin', u)), mul(fn('cos', u), inv(fn('sin', u)))))), 'table'];
    return null;
  }
  if (n.eq(Rat.of(-1, 2))) { const r = quadRadical(b, v, 'inverse'); return r ? [r, 'table'] : null; }
  if (n.eq(Rat.of(1, 2))) { const r = quadRadical(b, v, 'direct'); return r ? [r, 'table'] : null; }
  return null;
}

// --- rational functions: polynomial division + partial fractions ---------------------------------

function divisors(n: bigint): bigint[] | null {
  const m = n < 0n ? -n : n;
  if (m === 0n || m > 1000000000000n) return null;
  const out: bigint[] = [];
  for (let i = 1n; i * i <= m; i++) if (m % i === 0n) { out.push(i); if (i * i !== m) out.push(m / i); }
  return out;
}

/** Rational roots of d with multiplicities, and what is left over (degree 0 or ≥ 1 irreducible-over-Q-ish factor). */
function rationalRoots(d: Poly): { roots: { r: Rat; m: number }[]; rest: Poly } | null {
  let cur = d;
  const roots: { r: Rat; m: number }[] = [];
  let guard = 0;
  while (pdeg(cur) >= 1 && guard++ < 40) {
    let found: Rat | null = null;
    if (cur.coeffs[0].sign() === 0) found = Rat.ZERO;
    else {
      const den = cur.coeffs.reduce((acc, c) => (acc * c.d) / gcdBig(acc, c.d), 1n);
      const ints = cur.coeffs.map((c) => c.n * (den / c.d));
      const dp = divisors(ints[0]);
      const dq = divisors(ints[ints.length - 1]);
      if (!dp || !dq || dp.length * dq.length > 20000) return null;
      outer: for (const p of dp) for (const q of dq) for (const sg of [1n, -1n]) {
        const cand = Rat.of(sg * p, q);
        if (pEval(cur, cand).sign() === 0) { found = cand; break outer; }
      }
    }
    if (!found) break;
    const lin = P([found.neg(), Rat.ONE]);
    let m = 0;
    for (;;) {
      const dm = pDivMod(cur, lin);
      if (dm.r.coeffs.length !== 0) break;
      cur = dm.q;
      m++;
    }
    roots.push({ r: found, m });
  }
  return { roots, rest: cur };
}
const gcdBig = (a: bigint, b: bigint): bigint => { let x = a < 0n ? -a : a; let y = b < 0n ? -b : b; while (y) [x, y] = [y, x % y]; return x; };

/** Solve a square linear system over Rat (Gauss–Jordan); null when singular. */
function solveLinear(m: Rat[][]): Rat[] | null {
  const n = m.length;
  const a = m.map((r) => [...r]);
  for (let col = 0; col < n; col++) {
    let piv = -1;
    for (let r = col; r < n; r++) if (a[r][col].sign() !== 0) { piv = r; break; }
    if (piv < 0) return null;
    [a[col], a[piv]] = [a[piv], a[col]];
    const pv = a[col][col];
    a[col] = a[col].map((x) => x.div(pv));
    for (let r = 0; r < n; r++) {
      if (r === col || a[r][col].sign() === 0) continue;
      const f = a[r][col];
      a[r] = a[r].map((x, i) => x.sub(f.mul(a[col][i])));
    }
  }
  return a.map((r) => r[n]);
}

/** ∫ n/d dv for rational functions whose denominator splits into rational linear factors and at most one quadratic. */
function integrateRational(n: Poly, d: Poly, v: string, ctx: ICtx, depth: number): Expr | null {
  const x = vr(v);
  const { q, r } = pDivMod(n, d);
  const polyPart = polyToExpr(polyAntiderivative(q), v);
  if (r.coeffs.length === 0) return polyPart;
  const rr = rationalRoots(d);
  if (!rr) return null;
  const quad = rr.rest;
  if (pdeg(quad) !== 0 && pdeg(quad) !== 2) return null;
  const unknowns: { kind: 'A'; i: number; j: number }[] = [];
  rr.roots.forEach((root, i) => { for (let j = 1; j <= root.m; j++) unknowns.push({ kind: 'A', i, j }); });
  const nq = pdeg(quad) === 2 ? 2 : 0;
  const N = unknowns.length + nq;
  if (N !== pdeg(d) || N > 12) return null;
  const linPow = (i: number, j: number): Poly => pPow(P([rr.roots[i].r.neg(), Rat.ONE]), j);
  const cols: Poly[] = unknowns.map((u) => pDivMod(d, linPow(u.i, u.j)).q);
  if (nq) {
    const base = pDivMod(d, quad).q;
    cols.push(pMul(P([Rat.ZERO, Rat.ONE]), base), base);
  }
  const mat: Rat[][] = Array.from({ length: N }, (_, row) => [...cols.map((c) => c.coeffs[row] ?? Rat.ZERO), r.coeffs[row] ?? Rat.ZERO]);
  const sol = solveLinear(mat);
  if (!sol) return null;
  const parts: Expr[] = [polyPart];
  const shown: Expr[] = q.coeffs.length ? [polyToExpr(q, v)] : [];
  unknowns.forEach((u, idx) => {
    const A = sol[idx];
    if (A.sign() === 0) return;
    const rt = rr.roots[u.i].r;
    const base: Expr = rt.sign() === 0 ? x : add(x, num(rt.neg()));
    shown.push(mul(num(A), pw(base, num(-u.j))));
    parts.push(u.j === 1 ? mul(num(A), lnAbs(base)) : mul(num(A.div(Rat.of(1 - u.j))), pw(base, num(1 - u.j))));
  });
  if (nq) {
    const B = sol[N - 2];
    const C = sol[N - 1];
    const [g, bt, al] = quad.coeffs;
    const lead = B.div(al.mul(Rat.of(2)));
    const K = C.sub(B.mul(bt).div(al.mul(Rat.of(2))));
    shown.push(mul(add(mul(num(B), x), num(C)), pw(polyToExpr(quad, v), num(-1))));
    if (lead.sign() !== 0) parts.push(mul(num(lead), fn('ln', polyToExpr(quad, v))));
    if (K.sign() !== 0) {
      const h = bt.neg().div(al.mul(Rat.of(2)));
      const k = g.sub(bt.mul(bt).div(al.mul(Rat.of(4))));
      if (k.div(al).sign() <= 0) return null;
      const m = sqrtRat(k.div(al));
      const w: Expr = h.sign() === 0 ? x : add(x, num(h.neg()));
      parts.push(mul(num(K), recip(al), inv(m), fn('atan', mul(inv(m), w))));
    }
  }
  const total = add(...parts);
  if (ctx.steps.length < MAX_STEPS && depth <= 2) {
    ctx.steps.push({ rule: 'partial-fractions', from: `∫ ${formatExpr(simplify(mul(polyToExpr(n, v), inv(polyToExpr(d, v)))))} d${v}`, to: `∫ (${formatExpr(simplify(add(...shown)))}) d${v}` });
  }
  return total;
}

// --- the integrator -------------------------------------------------------------------------------

function integ(e: Expr, v: string, ctx: ICtx, depth: number): Expr | null {
  if (depth > 5) return null;
  const at = ctx.steps.length;
  const done = (rule: Rule, F: Expr): Expr => {
    if (depth <= 2 && ctx.steps.length < MAX_STEPS) ctx.steps.splice(at, 0, { rule, from: `∫ ${formatExpr(e)} d${v}`, to: formatExpr(simplify(F)) });
    return F;
  };
  if (!dependsOn(e, v)) return done('constant', mul(e, vr(v)));
  if (e.t === 'add') {
    const parts: Expr[] = [];
    for (const t of e.args) {
      const r = integ(t, v, ctx, depth + 1);
      if (!r) return null;
      parts.push(r);
    }
    return done('sum', add(...parts));
  }
  if (e.t === 'mul') {
    const consts = e.args.filter((a) => !dependsOn(a, v));
    if (consts.length > 0) {
      const rest = simplify(mul(...e.args.filter((a) => dependsOn(a, v))));
      const r = integ(rest, v, ctx, depth + 1);
      return r ? done('constant-multiple', mul(...consts, r)) : null;
    }
  }
  const tb = tableIntegral(e, v);
  if (tb) return done(tb[1], tb[0]);
  // rational functions
  const rat = toRational(e, v);
  if (rat && pdeg(rat.d) >= 1) {
    const F = integrateRational(rat.n, rat.d, v, ctx, depth);
    if (F) return F;
  }
  return trySubstitution(e, v, ctx, depth, done) ?? tryParts(e, v, ctx, depth, done) ?? tryTrigPower(e, v, ctx, depth, done);
}

type Done = (rule: Rule, F: Expr) => Expr;

function candidatesFor(e: Expr, v: string): Expr[] {
  const seen = new Map<string, Expr>();
  const consider = (g: Expr): void => {
    if (g.t === 'num' || g.t === 'const' || (g.t === 'var' && g.name === v) || !dependsOn(g, v) || key(g) === key(e)) return;
    seen.set(key(g), g);
  };
  const walk = (x: Expr): void => {
    switch (x.t) {
      case 'fn': consider(x.arg); walk(x.arg); break;
      case 'pow': consider(x.base); consider(x.exp); walk(x.base); walk(x.exp); break;
      case 'add': case 'mul': x.args.forEach((a) => { if (a.t !== 'var') consider(a); walk(a); }); break;
      default: break;
    }
  };
  walk(e);
  return [...seen.values()].sort((a, b) => size(a) - size(b)).slice(0, 10);
}

function trySubstitution(e: Expr, v: string, ctx: ICtx, depth: number, done: Done): Expr | null {
  if (depth > 3) return null;
  for (const g of candidatesFor(e, v)) {
    const dg = derivativeExpr(g, v);
    if (isZero(dg)) continue;
    const u = freshVar(ctx);
    let rr: Expr | null = null;
    const ratio = simplify(mul(e, inv(dg)));
    const replaced = simplify(replaceExpr(ratio, key(g), vr(u)));
    if (!dependsOn(replaced, v)) rr = replaced;
    else {
      const lin = linearIn(g, v);
      if (lin) {
        const back = mul(add(vr(u), num(lin.b.neg())), recip(lin.a));
        const alt = simplify(mul(replaceVar(e, v, back), recip(lin.a)));
        if (!dependsOn(alt, v)) rr = alt;
      }
    }
    const mark = ctx.steps.length;
    const F = rr ? integ(rr, u, ctx, depth + 1) : null;
    if (rr && F) {
      const out = replaceVar(F, u, g);
      const hdr: Step = { rule: 'substitution', from: `u = ${formatExpr(g).replace(/\bu\b/g, 'u')}, d${u} = ${formatExpr(dg)} d${v}`.replace(/^u/, u), to: `∫ ${formatExpr(rr)} d${u}` };
      if (depth <= 2 && ctx.steps.length < MAX_STEPS) ctx.steps.splice(mark, 0, hdr);
      if (depth <= 2 && ctx.steps.length < MAX_STEPS) ctx.steps.push({ rule: 'substitution', from: `${formatExpr(simplify(F))}  (u = ${formatExpr(g)})`, to: formatExpr(simplify(out)) });
      return done('substitution', out);
    }
    ctx.steps.length = mark;
    ctx.avoid.delete(u);
  }
  return null;
}

/** An antiderivative of a polynomial/monomial-like factor, computed silently (no steps). */
const silentIntegral = (f: Expr, v: string, ctx: ICtx, depth: number): Expr | null => integ(f, v, { steps: [], avoid: ctx.avoid }, depth + 1);

function tryParts(e: Expr, v: string, ctx: ICtx, depth: number, done: Done): Expr | null {
  if (depth > 3) return null;
  const facs = e.t === 'mul' ? e.args : [e];
  const x = vr(v);
  // (a) T(u) times something integrable: ln, atan, asin, acos
  const ti = facs.findIndex((f) => f.t === 'fn' && (f.name === 'ln' || f.name === 'atan' || f.name === 'asin' || f.name === 'acos'));
  if (ti >= 0 && facs.filter((f) => f.t === 'fn' && f.name !== 'abs' && dependsOn(f, v)).length === 1) {
    const T = facs[ti] as { t: 'fn'; name: FnName; arg: Expr };
    const restF = facs.filter((_, i) => i !== ti);
    const Pexpr = restF.length === 0 ? ONE : simplify(mul(...restF));
    const V = silentIntegral(Pexpr, v, ctx, depth);
    if (V && !restF.some((f) => f.t === 'fn' || (f.t === 'pow' && f.base.t === 'fn') || (f.t === 'pow' && isConstE(f.base)))) {
      const du = derivativeExpr(T.arg, v);
      const inner = simplify(mul(V, outerDerivative(T.name, T.arg), du));
      const mark = ctx.steps.length;
      const I = integ(inner, v, ctx, depth + 1);
      if (I) {
        const hdr: Step = { rule: 'parts', from: `u = ${formatExpr(T)}, dv = ${formatExpr(Pexpr)} d${v}`, to: `du = ${formatExpr(simplify(mul(outerDerivative(T.name, T.arg), du)))} d${v}, v = ${formatExpr(simplify(V))}` };
        if (depth <= 2 && ctx.steps.length < MAX_STEPS) ctx.steps.splice(mark, 0, hdr);
        return done('parts', add(mul(V, T), neg(I)));
      }
      ctx.steps.length = mark;
    }
  }
  // (b) polynomial × e^(ax+b) / sin(ax+b) / cos(ax+b): tabular integration by parts
  for (let i = 0; i < facs.length; i++) {
    const X = facs[i];
    let kind: 'exp' | 'sin' | 'cos' | null = null;
    let arg: Expr | null = null;
    if (X.t === 'pow' && isConstE(X.base)) { kind = 'exp'; arg = X.exp; }
    else if (X.t === 'fn' && (X.name === 'sin' || X.name === 'cos')) { kind = X.name; arg = X.arg; }
    if (!kind || !arg) continue;
    const lin = linearIn(arg, v);
    if (!lin) continue;
    const restF = facs.filter((_, j) => j !== i);
    const Pexpr = restF.length === 0 ? ONE : simplify(mul(...restF));
    const poly = toPolyIn(Pexpr, v);
    if (!poly || pdeg(poly) < 1 || pdeg(poly) > 8) continue;
    const a = lin.a;
    const V = (j: number): Expr => {
      const ia = num(a.pow(-j));
      if (kind === 'exp') return mul(ia, X);
      const cyc = kind === 'sin' ? [-1, -1, 1, 1] : [1, -1, -1, 1];
      const useCos = kind === 'sin' ? [true, false, true, false] : [false, true, false, true];
      const idx = (j - 1) % 4;
      return mul(num(cyc[idx]), ia, useCos[idx] ? fn('cos', arg as Expr) : fn('sin', arg as Expr));
    };
    const terms: Expr[] = [];
    let pk = poly;
    const marks: Step[] = [];
    for (let k = 0; k <= pdeg(poly); k++) {
      const sign = k % 2 === 0 ? 1 : -1;
      terms.push(mul(num(sign), polyToExpr(pk, v), V(k + 1)));
      if (k < pdeg(poly)) {
        const nxt = P(polyDerivative(pk).coeffs);
        marks.push({ rule: 'parts', from: `∫ ${formatExpr(simplify(mul(polyToExpr(pk, v), X)))} d${v}`, to: `${formatExpr(simplify(mul(polyToExpr(pk, v), V(1))))} − ∫ ${formatExpr(simplify(mul(polyToExpr(nxt, v), V(1))))} d${v}` });
      }
      pk = P(polyDerivative(pk).coeffs);
    }
    if (depth <= 2) marks.forEach((m) => { if (ctx.steps.length < MAX_STEPS - 1) ctx.steps.push(m); });
    return done('parts', add(...terms));
  }
  // (c) e^(ax+b) · sin/cos(cx+d)
  if (facs.length === 2) {
    const ei = facs.findIndex((f) => f.t === 'pow' && isConstE(f.base) && dependsOn(f.exp, v));
    const ti2 = facs.findIndex((f) => f.t === 'fn' && (f.name === 'sin' || f.name === 'cos'));
    if (ei >= 0 && ti2 >= 0) {
      const E1 = facs[ei] as { t: 'pow'; base: Expr; exp: Expr };
      const T2 = facs[ti2] as { t: 'fn'; name: FnName; arg: Expr };
      const l1 = linearIn(E1.exp, v);
      const l2 = linearIn(T2.arg, v);
      if (l1 && l2) {
        const p = l1.a;
        const q = l2.a;
        const den = p.mul(p).add(q.mul(q));
        const s = fn('sin', T2.arg);
        const c = fn('cos', T2.arg);
        const body = T2.name === 'sin' ? add(mul(num(p), s), mul(num(q.neg()), c)) : add(mul(num(p), c), mul(num(q), s));
        if (depth <= 2 && ctx.steps.length < MAX_STEPS - 1) ctx.steps.push({ rule: 'parts', from: `∫ ${formatExpr(e)} d${v}`, to: 'integrate by parts twice and solve for the integral (it reappears on the right-hand side)' });
        return done('parts', mul(recip(den), E1, body));
      }
    }
  }
  void x;
  return null;
}

function tryTrigPower(e: Expr, v: string, ctx: ICtx, depth: number, done: Done): Expr | null {
  if (depth > 3) return null;
  const facs = e.t === 'mul' ? e.args : [e];
  let m = 0;
  let n = 0;
  let u: Expr | null = null;
  let tanPow = 0;
  for (const f of facs) {
    const b = f.t === 'pow' ? f.base : f;
    const ex = f.t === 'pow' ? intOf(f.exp) : 1;
    if (ex === null || ex < 0 || b.t !== 'fn' || (b.name !== 'sin' && b.name !== 'cos' && b.name !== 'tan')) return null;
    if (u && key(u) !== key(b.arg)) return null;
    u = b.arg;
    if (b.name === 'sin') m += ex; else if (b.name === 'cos') n += ex; else tanPow += ex;
  }
  if (!u) return null;
  const lin = linearIn(u, v);
  if (!lin) return null;
  const ia = recip(lin.a);
  if (tanPow > 0) {
    if (tanPow !== 2 || m + n > 0) return null;
    const rewritten = add(pw(fn('cos', u), num(-2)), MINUS_ONE);
    const F = integ(simplify(rewritten), v, ctx, depth + 1);
    if (F) { if (depth <= 2 && ctx.steps.length < MAX_STEPS - 1) ctx.steps.push({ rule: 'rewrite', from: `tan²(${formatExpr(u)})`, to: `sec²(${formatExpr(u)}) − 1` }); return done('trig-power', F); }
    return null;
  }
  if (m + n < 2) return null;
  const w = freshVar(ctx);
  const W = vr(w);
  let F: Expr | null = null;
  if (m % 2 === 1) {
    const k = (m - 1) / 2;
    const poly = simplify(mul(MINUS_ONE, pw(add(ONE, neg(pw(W, num(2)))), num(k)), pw(W, num(n))));
    const G = integ(poly, w, { steps: [], avoid: ctx.avoid }, depth + 1);
    F = G ? mul(ia, replaceVar(G, w, fn('cos', u))) : null;
    if (F && depth <= 2) ctx.steps.push({ rule: 'trig-power', from: `${w} = cos(${formatExpr(u)}), sin² = 1 − cos²`, to: `∫ ${formatExpr(poly)} d${w}` });
  } else if (n % 2 === 1) {
    const k = (n - 1) / 2;
    const poly = simplify(mul(pw(W, num(m)), pw(add(ONE, neg(pw(W, num(2)))), num(k))));
    const G = integ(poly, w, { steps: [], avoid: ctx.avoid }, depth + 1);
    F = G ? mul(ia, replaceVar(G, w, fn('sin', u))) : null;
    if (F && depth <= 2) ctx.steps.push({ rule: 'trig-power', from: `${w} = sin(${formatExpr(u)}), cos² = 1 − sin²`, to: `∫ ${formatExpr(poly)} d${w}` });
  } else {
    const half = num(Rat.of(1, 2));
    const poly = simplify(mul(pw(mul(half, add(ONE, neg(W))), num(m / 2)), pw(mul(half, add(ONE, W)), num(n / 2))));
    const sub = replaceVar(poly, w, fn('cos', mul(num(2), u)));
    const G = integ(simplify(sub), v, { steps: [], avoid: ctx.avoid }, depth + 1);
    F = G;
    if (F && depth <= 2) ctx.steps.push({ rule: 'trig-power', from: 'power-reducing identities sin² = (1 − cos 2θ)/2, cos² = (1 + cos 2θ)/2', to: `∫ ${formatExpr(simplify(sub))} d${v}` });
  }
  ctx.avoid.delete(w);
  return F ? done('trig-power', F) : null;
}

/** Numerically check d/dv(F) = f at many sample points (other variables fixed to arbitrary values). */
function verifyAntiderivative(F: Expr, f: Expr, v: string): boolean {
  const env: Record<string, number> = {};
  variablesOf(f).filter((n) => n !== v).forEach((n, i) => { env[n] = 1.37 + 0.41 * i; });
  const xs = [-2.7, -1.9, -1.3, -0.8, -0.45, 0.2, 0.35, 0.6, 0.9, 1.15, 1.6, 2.1, 2.8, 3.3, 4.5, 5.5, 7, 9, 12];
  const h = 1e-3;
  let good = 0;
  for (const x of xs) {
    const at = (t: number): number => evalExpr(F, { ...env, [v]: t });
    const d = (-at(x + 2 * h) + 8 * at(x + h) - 8 * at(x - h) + at(x - 2 * h)) / (12 * h);
    const target = evalExpr(f, { ...env, [v]: x });
    if (!Number.isFinite(d) || !Number.isFinite(target) || Math.abs(target) > 1e6) continue;
    good++;
    if (Math.abs(d - target) > 1e-5 * Math.max(1, Math.abs(target))) return false;
  }
  return good >= 2;
}

/**
 * Indefinite integral (no "+ C") with worked steps, or null when outside what this tool can do.
 * Handles polynomial/rational powers, 1/x → ln|x|, e^(ax+b), a^x, sin/cos/tan/sec²/csc² of linear arguments, sums and constant
 * multiples, rational functions (polynomial division, partial fractions, arctan), simple radicals (1/√(q), √q),
 * u-substitution, integration by parts (xⁿe^(ax), xⁿsin/cos, ln, arctan, arcsin, arccos, eᵃˣsin bx) and sin/cos powers.
 * The answer is verified numerically against the integrand before it is returned.
 */
export function integrate(e: Expr, v = 'x'): { result: Expr; steps: Step[] } | null {
  const se = simplify(e);
  const ctx: ICtx = { steps: [], avoid: new Set([...variablesOf(se), v]) };
  let F: Expr | null = null;
  try { F = integ(se, v, ctx, 0); } catch (err) { if (err instanceof RangeError) return null; throw err; }
  if (!F) return null;
  const result = simplify(F);
  if (!verifyAntiderivative(result, se, v)) return null;
  return { result, steps: ctx.steps.slice(0, MAX_STEPS) };
}

// ---------------------------------------------------------------------------
// Definite integrals, double integrals
// ---------------------------------------------------------------------------

const ratText = (r: Rat): string => r.toString().replace('-', MINUS);
const numText = (x: number): string => {
  if (Number.isNaN(x)) return 'undefined';
  if (!Number.isFinite(x)) return x > 0 ? '∞' : `${MINUS}∞`;
  const s = Math.abs(x) >= 1e-4 && Math.abs(x) < 1e9 ? String(Number(x.toPrecision(10))) : x.toExponential(6);
  return s.replace('-', MINUS);
};

/** A rational with a small denominator within 1e-7 of x, or null. */
function identifyRat(x: number, maxDen = 24, tol = 1e-7): Rat | null {
  if (!Number.isFinite(x) || Math.abs(x) > 1e9) return null;
  for (let q = 1; q <= maxDen; q++) {
    const p = Math.round(x * q);
    if (Math.abs(x - p / q) <= tol * Math.max(1, Math.abs(x))) return Rat.of(p, q);
  }
  return null;
}

/** Adaptive Simpson on [a, b]; NaN when f is not finite on the way. */
function adaptiveSimpson(f: (x: number) => number, a: number, b: number, tol = 1e-10): number {
  let evals = 0;
  const F = (x: number): number => { evals++; return f(x); };
  const simpson = (fa: number, fm: number, fb: number, lo: number, hi: number): number => ((hi - lo) / 6) * (fa + 4 * fm + fb);
  const rec = (lo: number, hi: number, fa: number, fm: number, fb: number, whole: number, eps: number, depth: number): number => {
    const mid = (lo + hi) / 2;
    const flm = F((lo + mid) / 2);
    const frm = F((mid + hi) / 2);
    const left = simpson(fa, flm, fm, lo, mid);
    const right = simpson(fm, frm, fb, mid, hi);
    const delta = left + right - whole;
    if (!Number.isFinite(delta)) return NaN;
    if (depth <= 0 || evals > 60000 || Math.abs(delta) <= 15 * eps) return left + right + delta / 15;
    return rec(lo, mid, fa, flm, fm, left, eps / 2, depth - 1) + rec(mid, hi, fm, frm, fb, right, eps / 2, depth - 1);
  };
  const fa = F(a);
  const fb = F(b);
  const fm = F((a + b) / 2);
  if (![fa, fb, fm].every(Number.isFinite)) return NaN;
  return rec(a, b, fa, fm, fb, simpson(fa, fm, fb, a, b), tol, 22);
}

/** Zeros of the "dangerous" sub-expressions (negative powers, ln arguments, cos under tan) strictly inside (lo, hi). */
function interiorSingularities(e: Expr, v: string, lo: number, hi: number): number[] {
  const bases = new Map<string, Expr>();
  const walk = (x: Expr): void => {
    if (x.t === 'pow') {
      if (x.exp.t === 'num' && x.exp.v.sign() < 0 && dependsOn(x.base, v)) bases.set(key(x.base), x.base);
      walk(x.base); walk(x.exp);
    } else if (x.t === 'fn') {
      if (dependsOn(x.arg, v)) {
        if (x.name === 'tan') bases.set('c' + key(x.arg), fn('cos', x.arg));
        if (x.name === 'ln') bases.set(key(x.arg), x.arg);
      }
      walk(x.arg);
    } else if (x.t === 'add' || x.t === 'mul') x.args.forEach(walk);
  };
  walk(e);
  const found: number[] = [];
  const N = 400;
  for (const B of bases.values()) {
    const g = (x: number): number => evalExpr(B, { [v]: x });
    let px = lo;
    let pg = g(px);
    for (let i = 1; i <= N; i++) {
      const x = lo + ((hi - lo) * i) / N;
      const cg = g(x);
      if (i < N && cg === 0) found.push(x);
      else if (Number.isFinite(pg) && Number.isFinite(cg) && pg * cg < 0) {
        let l = px; let r = x; let gl = pg;
        for (let k = 0; k < 60; k++) { const m = (l + r) / 2; const gm = g(m); if (gm === 0 || gm * gl < 0) r = m; else { l = m; gl = gm; } }
        found.push((l + r) / 2);
      }
      px = x; pg = cg;
    }
  }
  found.sort((p, q) => p - q);
  return found.filter((x, i) => i === 0 || x - found[i - 1] > 1e-9 * Math.max(1, Math.abs(x)));
}

/** Value of F at x taken from inside (lo, hi) when F is not finite exactly at the end. */
function limitInside(F: Expr, v: string, x: number, inward: 1 | -1): { value: number; diverges: boolean } {
  const at = (h: number): number => evalExpr(F, { [v]: x + inward * h });
  const direct = evalExpr(F, { [v]: x });
  const h1 = 1e-7 * Math.max(1, Math.abs(x));
  const h2 = 1e-10 * Math.max(1, Math.abs(x));
  const y1 = at(h1);
  const y2 = at(h2);
  if (!Number.isFinite(y1) || !Number.isFinite(y2)) return { value: NaN, diverges: true };
  if (Math.abs(y1 - y2) > 0.5) return { value: y2, diverges: true };
  return { value: Number.isFinite(direct) && Math.abs(direct - y2) < 1e-3 ? direct : y2, diverges: false };
}

/**
 * ∫ₐᵇ e dv. Uses the antiderivative when there is one (exact Rat when F(b) − F(a) is rational) and adaptive Simpson otherwise.
 * Integrands with a pole inside the interval (1/x² on [−1, 1], tan across π/2) are reported as divergent: exact null, approx NaN.
 * Endpoint singularities (1/√x on [0, 1]) are handled as improper integrals. Extra fields: `exactText` (symbolic value), `improper`.
 */
export function definiteIntegral(e: Expr, a: Rat, b: Rat, v = 'x'): { exact: Rat | null; approx: number; steps: string[]; method: 'antiderivative' | 'simpson'; exactText?: string; improper?: boolean } {
  const steps: string[] = [];
  const head = `∫ from ${ratText(a)} to ${ratText(b)} of ${formatExpr(e)} d${v}`;
  if (a.eq(b)) return { exact: Rat.ZERO, approx: 0, steps: [head, 'The limits are equal, so the integral is 0.'], method: 'antiderivative' };
  const se = simplify(e);
  const sgn = a.lt(b) ? 1 : -1;
  const lo = Math.min(a.toNumber(), b.toNumber());
  const hi = Math.max(a.toNumber(), b.toNumber());
  const f = (x: number): number => evalExpr(se, { [v]: x });
  steps.push(head);
  const fail = (why: string, improper = true) => { steps.push(why); return { exact: null, approx: NaN, steps, method: 'antiderivative' as const, improper }; };
  for (let i = 1; i < 120; i++) {
    if (Number.isNaN(f(lo + ((hi - lo) * (i + 0.37)) / 121))) return fail('The integrand is not defined on the whole interval, so the integral does not exist.');
  }
  const sing = interiorSingularities(se, v, lo, hi);
  const anti = integrate(se, v);
  if (!anti) {
    if (sing.length > 0) return fail(`The integrand is singular at ${v} = ${numText(sing[0])}; no antiderivative was found, so the integral is not evaluated.`);
    const ends = [f(lo), f(hi)];
    steps.push('No elementary antiderivative was found, so adaptive Simpson\'s rule is used.');
    if (!ends.every(Number.isFinite)) return fail('The integrand is not finite at an endpoint; the integral is not evaluated numerically.');
    const val = adaptiveSimpson(f, lo, hi) * sgn;
    steps.push(`≈ ${numText(val)}`);
    return { exact: null, approx: val, steps, method: 'simpson' };
  }
  const F = anti.result;
  steps.push(`Antiderivative: F(${v}) = ${formatExpr(F)}`);
  const pts = [lo, ...sing, hi];
  let total = 0;
  let improper = sing.length > 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const L = limitInside(F, v, pts[i], 1);
    const R = limitInside(F, v, pts[i + 1], -1);
    if (L.diverges || R.diverges) {
      const where = L.diverges ? pts[i] : pts[i + 1];
      return fail(`F blows up as ${v} → ${numText(where)}, so the integral diverges (it does not exist as a finite number).`);
    }
    const dL = evalExpr(F, { [v]: pts[i] });
    const dR = evalExpr(F, { [v]: pts[i + 1] });
    if (!(Math.abs(L.value - dL) <= 1e-9) || !(Math.abs(R.value - dR) <= 1e-9)) improper = true;
    total += R.value - L.value;
  }
  total *= sgn;
  if (improper) steps.push('The integral is improper; each end is evaluated as a one-sided limit of F.');
  // exact path
  let exactVal: Rat | null = null;
  if (!improper) {
    const Fa = evalRat(F, { [v]: a });
    const Fb = evalRat(F, { [v]: b });
    if (Fa && Fb) exactVal = Fb.sub(Fa);
  }
  const symb = !improper ? simplify(add(substitute(F, v, num(b)), neg(substitute(F, v, num(a))))) : null;
  const text = symb ? formatExpr(symb) : undefined;
  // sanity check against numerical integration (guards against antiderivative branch problems)
  let method: 'antiderivative' | 'simpson' = 'antiderivative';
  let approx = total;
  if (!improper) {
    const sim = adaptiveSimpson(f, lo, hi, 1e-9) * sgn;
    if (Number.isFinite(sim) && Math.abs(sim - total) > 1e-5 * Math.max(1, Math.abs(sim))) {
      steps.push('The antiderivative disagrees with a numerical check across the interval, so the numerical value is reported.');
      approx = sim; method = 'simpson'; exactVal = null;
    }
  }
  if (method === 'antiderivative') {
    if (exactVal) { approx = exactVal.toNumber(); steps.push(`F(${ratText(b)}) − F(${ratText(a)}) = ${ratText(exactVal)}`); }
    else steps.push(`F(${ratText(b)}) − F(${ratText(a)}) ${text ? `= ${text} ` : ''}≈ ${numText(approx)}`);
  } else steps.push(`≈ ${numText(approx)}`);
  if (!exactVal && improper && method === 'antiderivative') {
    const idr = identifyRat(approx);
    if (idr) { exactVal = idr; steps.push(`= ${ratText(idr)}`); }
  }
  const unbounded = !Number.isFinite(f(lo)) || !Number.isFinite(f(hi));
  if (unbounded && !improper) steps.push('The integrand is unbounded at an endpoint, so this is an improper integral; it converges.');
  return { exact: exactVal, approx: exactVal ? exactVal.toNumber() : approx, steps, method, exactText: exactVal ? ratText(exactVal) : text, improper: improper || unbounded };
}

/**
 * ∬ e dx dy over the rectangle [x₀,x₁] × [y₀,y₁] (variables named x and y). Exact (Rat) when both iterated antiderivatives exist
 * and evaluate rationally; otherwise a composite 2-D Simpson approximation (`exact: false`, `value: null`).
 */
export function doubleIntegralRect(e: Expr, xr: [Rat, Rat], yr: [Rat, Rat]): { value: Rat | null; approx: number; exact: boolean; steps: string[] } {
  const steps: string[] = [`∬ ${formatExpr(e)} dx dy over x ∈ [${ratText(xr[0])}, ${ratText(xr[1])}], y ∈ [${ratText(yr[0])}, ${ratText(yr[1])}]`];
  const se = simplify(e);
  const inner = integrate(se, 'y');
  if (inner) {
    steps.push(`Inner integral over y: ∫ ${formatExpr(se)} dy = ${formatExpr(inner.result)}`);
    const G = simplify(add(substitute(inner.result, 'y', num(yr[1])), neg(substitute(inner.result, 'y', num(yr[0])))));
    steps.push(`Evaluate from y = ${ratText(yr[0])} to y = ${ratText(yr[1])}: G(x) = ${formatExpr(G)}`);
    const outer = integrate(G, 'x');
    if (outer) {
      steps.push(`Outer integral over x: ∫ ${formatExpr(G)} dx = ${formatExpr(outer.result)}`);
      const hiV = evalRat(outer.result, { x: xr[1] });
      const loV = evalRat(outer.result, { x: xr[0] });
      if (hiV && loV) {
        const value = hiV.sub(loV);
        steps.push(`Evaluate from x = ${ratText(xr[0])} to x = ${ratText(xr[1])}: ${ratText(value)}`);
        return { value, approx: value.toNumber(), exact: true, steps };
      }
      const approxV = evalExpr(outer.result, { x: xr[1].toNumber() }) - evalExpr(outer.result, { x: xr[0].toNumber() });
      if (Number.isFinite(approxV)) {
        steps.push(`Evaluating the outer antiderivative gives ≈ ${numText(approxV)} (not a rational number).`);
        return { value: null, approx: approxV, exact: false, steps };
      }
    }
  }
  steps.push('No closed form was found, so composite Simpson\'s rule (48 × 48 panels) is used.');
  const n = 48;
  const [x0, x1, y0, y1] = [xr[0].toNumber(), xr[1].toNumber(), yr[0].toNumber(), yr[1].toNumber()];
  const hx = (x1 - x0) / n;
  const hy = (y1 - y0) / n;
  const w = (i: number): number => (i === 0 || i === n ? 1 : i % 2 === 1 ? 4 : 2);
  let sum = 0;
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) sum += w(i) * w(j) * evalExpr(se, { x: x0 + i * hx, y: y0 + j * hy });
  const approx = (sum * hx * hy) / 9;
  steps.push(`≈ ${numText(approx)}`);
  return { value: null, approx, exact: false, steps };
}

// ---------------------------------------------------------------------------
// Limits
// ---------------------------------------------------------------------------

export type LimitKind = 'value' | 'inf' | '-inf' | 'dne';
export type LimitPoint = Rat | 'inf' | '-inf';
export interface LimitResult { kind: LimitKind; value?: Rat; approx?: number; exactText?: string; steps: string[] }
interface Lim { kind: LimitKind; value?: Rat; approx?: number; exactText?: string; undef?: boolean }

const LIM_DNE: Lim = { kind: 'dne' };
const limVal = (r: Rat): Lim => ({ kind: 'value', value: r, approx: r.toNumber() });
const limInf = (positive: boolean): Lim => ({ kind: positive ? 'inf' : '-inf' });
const atText = (at: LimitPoint): string => (at === 'inf' ? '∞' : at === '-inf' ? `${MINUS}∞` : ratText(at));
const sideMark = (at: LimitPoint, dir: 1 | -1): string => (typeof at === 'string' ? '' : dir === 1 ? '⁺' : '⁻');
const limText = (l: Lim): string => (l.kind === 'inf' ? '∞' : l.kind === '-inf' ? `${MINUS}∞` : l.kind === 'dne' ? 'does not exist' : l.value ? ratText(l.value) : l.exactText ?? numText(l.approx ?? NaN));

const CONSTANT_GUESSES: [number, string][] = [
  [Math.E, 'e'], [1 / Math.E, '1/e'], [Math.E * Math.E, 'e²'], [Math.exp(-2), '1/e²'], [Math.sqrt(Math.E), 'sqrt(e)'], [Math.PI, 'π'], [Math.PI / 2, 'π/2'], [Math.PI / 4, 'π/4'],
  [-Math.PI / 2, '−π/2'], [Math.LN2, 'ln(2)'], [Math.SQRT2, 'sqrt(2)'], [Math.sqrt(3), 'sqrt(3)'], [Math.sqrt(3) / 2, 'sqrt(3)/2'], [Math.sqrt(2) / 2, 'sqrt(2)/2'],
];

/** Turn a numerical limit into a Lim, naming it exactly when it is a small rational or a familiar constant. */
function identifyLim(x: number): Lim {
  if (Math.abs(x) < 1e-9) return limVal(Rat.ZERO);
  const r = identifyRat(x, 24, 1e-6);
  if (r) return limVal(r);
  for (const [c, name] of CONSTANT_GUESSES) if (Math.abs(x - c) < 1e-5 * Math.max(1, Math.abs(c))) return { kind: 'value', approx: x, exactText: name };
  return { kind: 'value', approx: x };
}

const probePoints = (at: LimitPoint, dir: 1 | -1): number[] => {
  if (at === 'inf') return [1e2, 1e3, 1e4, 1e5, 1e6];
  if (at === '-inf') return [-1e2, -1e3, -1e4, -1e5, -1e6];
  const a = at.toNumber();
  return [1e-2, 1e-3, 1e-4, 1e-5, 1e-6].map((h) => a + dir * h * Math.max(1, Math.abs(a)));
};

/** Numerical classification of the limit: samples at shrinking distances, Aitken extrapolation, divergence/oscillation detection. */
function numLimit(e: Expr, v: string, at: LimitPoint, dir: 1 | -1): Lim {
  let ys = probePoints(at, dir).map((x) => evalExpr(e, { [v]: x }));
  if (typeof at === 'string' && ys.some((y) => Number.isNaN(y))) {
    // overflow (factorials, huge exponentials) can produce ∞/∞ = NaN: retry with moderate sample points
    const small = [30, 60, 90, 120, 150].map((x) => (at === 'inf' ? x : -x));
    const ys2 = small.map((x) => evalExpr(e, { [v]: x }));
    if (ys2.every((y) => !Number.isNaN(y))) ys = ys2;
  }
  if (ys.some((y) => Number.isNaN(y))) return { kind: 'dne', undef: true };
  if (ys.every((y) => Math.abs(y) < 1e-10)) return limVal(Rat.ZERO);
  const big = ys.filter((y) => !Number.isFinite(y));
  if (big.length > 0) {
    const sgn = Math.sign(big[0]);
    return ys.every((y) => Math.sign(y) === sgn || y === 0) ? limInf(sgn > 0) : LIM_DNE;
  }
  const s = Math.sign(ys[4]);
  const mag = ys.map(Math.abs);
  if (mag[4] > mag[3] && mag[3] > mag[2] && mag[2] > mag[1] && mag[4] > 5 && ys.slice(1).every((y) => Math.sign(y) === s)) return limInf(s > 0);
  const d = [ys[1] - ys[0], ys[2] - ys[1], ys[3] - ys[2], ys[4] - ys[3]].map((x) => x);
  const tiny = 1e-12 * Math.max(1, Math.abs(ys[4]));
  const shrinking = Math.abs(d[3]) <= 0.45 * Math.abs(d[2]) + tiny && Math.abs(d[2]) <= 0.45 * Math.abs(d[1]) + tiny && Math.abs(d[1]) <= 0.6 * Math.abs(d[0]) + tiny;
  if (!shrinking) return LIM_DNE;
  const r = Math.abs(d[2]) > tiny ? d[3] / d[2] : 0;
  const L = Math.abs(r) < 0.5 ? ys[4] + (d[3] * r) / (1 - r) : ys[4];
  return identifyLim(L);
}

/** Exact limit of a rational function of v (at a finite point from one side, or at ±∞), or null when e is not rational. */
function rationalLimit(e: Expr, v: string, at: LimitPoint, dir: 1 | -1, notes: string[]): Lim | null {
  const rt = toRational(e, v);
  if (!rt) return null;
  const { n, d } = rt;
  if (n.coeffs.length === 0) return limVal(Rat.ZERO);
  if (typeof at !== 'string') {
    const dv = pEval(d, at);
    if (dv.sign() !== 0) { notes.push(`rational function with nonzero denominator at ${v} = ${ratText(at)}`); return limVal(pEval(n, at).div(dv)); }
    const nv = pEval(n, at);
    let q = d;
    let m = 0;
    const lin = P([at.neg(), Rat.ONE]);
    for (;;) { const dm = pDivMod(q, lin); if (dm.r.coeffs.length) break; q = dm.q; m++; }
    const approach = dir === 1 || m % 2 === 0 ? 1 : -1;
    const s = nv.sign() * pEval(q, at).sign() * approach;
    notes.push(`after cancelling common factors the denominator still vanishes (factor (${v} − ${ratText(at)})^${m}) while the numerator is ${ratText(nv)}`);
    return limInf(s > 0);
  }
  const dn = pdeg(n);
  const dd = pdeg(d);
  if (dn < dd) { notes.push(`degree of numerator (${dn}) < degree of denominator (${dd})`); return limVal(Rat.ZERO); }
  const ratio = pLead(n).div(pLead(d));
  if (dn === dd) { notes.push(`equal degrees: ratio of leading coefficients ${ratText(pLead(n))}/${ratText(pLead(d))}`); return limVal(ratio); }
  const flip = at === '-inf' && (dn - dd) % 2 === 1;
  notes.push(`degree of numerator (${dn}) > degree of denominator (${dd})`);
  return limInf((ratio.sign() > 0) !== flip);
}

/** Cheap classification used to decide whether a quotient is indeterminate (no steps recorded). */
function quickLimit(e: Expr, v: string, at: LimitPoint, dir: 1 | -1): Lim {
  const se = simplify(e);
  if (!dependsOn(se, v)) { const r = toRat(se); if (r) return limVal(r); const x = evalExpr(se, {}); return Number.isFinite(x) ? { kind: 'value', approx: x } : LIM_DNE; }
  if (typeof at !== 'string') {
    const ex = exact(se, { [v]: at });
    if (ex !== null && ex !== 'undef') return limVal(ex);
  }
  return rationalLimit(se, v, at, dir, []) ?? numLimit(se, v, at, dir);
}

const isZeroLim = (l: Lim): boolean => l.kind === 'value' && (l.value ? l.value.sign() === 0 : Math.abs(l.approx ?? 1) < 1e-9);
const isInfLim = (l: Lim): boolean => l.kind === 'inf' || l.kind === '-inf';

const MAX_LHOP = 4;

function resolveLimit(expr: Expr, v: string, at: LimitPoint, dir: 1 | -1, round: number, steps: string[]): Lim {
  const e = simplify(expr);
  const where = `${v} → ${atText(at)}${sideMark(at, dir)}`;
  if (!dependsOn(e, v)) { const q = quickLimit(e, v, at, dir); steps.push(`The expression does not depend on ${v}, so the limit is ${limText(q)}.`); return q; }
  // 1. direct substitution at a finite point
  if (typeof at !== 'string') {
    const ex = exact(e, { [v]: at });
    if (ex !== null && ex !== 'undef') {
      const near = evalExpr(e, { [v]: at.toNumber() + dir * 1e-6 * Math.max(1, Math.abs(at.toNumber())) });
      if (Number.isFinite(near)) { steps.push(`Substitute ${v} = ${ratText(at)}: the expression is continuous there, giving ${ratText(ex)}.`); return limVal(ex); }
      steps.push(`The expression is not defined on this side of ${ratText(at)}.`);
      return { kind: 'dne', undef: true };
    }
    if (ex === null) {
      const x = evalExpr(e, { [v]: at.toNumber() });
      const near = evalExpr(e, { [v]: at.toNumber() + dir * 1e-6 * Math.max(1, Math.abs(at.toNumber())) });
      if (Number.isFinite(x) && Number.isFinite(near) && Math.abs(x - near) < 1e-4 * Math.max(1, Math.abs(x))) {
        const sym = simplify(substitute(e, v, num(at)));
        steps.push(`Substitute ${v} = ${ratText(at)}: the expression is continuous there, giving ${formatExpr(sym)} ≈ ${numText(x)}.`);
        return { ...identifyLim(x), exactText: formatExpr(sym) };
      }
    } else steps.push(`Substituting ${v} = ${ratText(at)} gives an undefined form (such as 0/0), so more work is needed.`);
  }
  // 2. rational functions
  const notes: string[] = [];
  const rl = rationalLimit(e, v, at, dir, notes);
  if (rl) { steps.push(`Rational function: ${notes.join('; ')}. The limit is ${limText(rl)}.`); return rl; }
  // 3. quotients: L'Hôpital
  const q = asQuotient(e);
  const tryLhop = (N: Expr, D: Expr, label: string): Lim | null => {
    const cn = quickLimit(N, v, at, dir);
    const cd = quickLimit(D, v, at, dir);
    const zeroForm = isZeroLim(cn) && isZeroLim(cd);
    const infForm = isInfLim(cn) && isInfLim(cd);
    if (!(zeroForm || infForm) || round >= MAX_LHOP) return null;
    let dN: Expr;
    let dD: Expr;
    try { dN = derivativeExpr(N, v); dD = derivativeExpr(D, v); } catch { return null; }
    if (isZero(dD)) return null;
    const next = simplify(mul(dN, inv(dD)));
    const sub: string[] = [];
    const res = resolveLimit(next, v, at, dir, round + 1, sub);
    if (res.kind === 'dne') { steps.push(`${label}: ${formatExpr(N)} and ${formatExpr(D)} both tend to ${zeroForm ? '0' : '±∞'}, but the quotient of derivatives has no limit, so L'Hôpital's rule is inconclusive here.`); return null; }
    steps.push(`${label} (round ${round + 1}): as ${where} both ${formatExpr(N)} and ${formatExpr(D)} tend to ${zeroForm ? '0' : '±∞'}, so ${zeroForm ? '0/0' : '∞/∞'} — differentiate top and bottom: lim ${formatExpr(next)}.`);
    steps.push(...sub);
    return res;
  };
  if (q.den.length > 0) {
    const N = simplify(mul(num(q.coef), ...q.num));
    const D = simplify(mul(...q.den));
    const r = tryLhop(N, D, "L'Hôpital");
    if (r) return r;
  }
  // 4. products 0·∞
  if (e.t === 'mul' && q.den.length === 0) {
    const deps = e.args.filter((a) => dependsOn(a, v));
    const consts = e.args.filter((a) => !dependsOn(a, v));
    if (deps.length >= 2) {
      const cls = deps.map((f) => quickLimit(f, v, at, dir));
      const Z = deps.filter((_, i) => isZeroLim(cls[i]));
      const I = deps.filter((_, i) => isInfLim(cls[i]));
      if (Z.length > 0 && I.length > 0 && Z.length + I.length === deps.length) {
        const zp = simplify(mul(...Z));
        const ip = simplify(mul(...I));
        const c = consts.length ? simplify(mul(...consts)) : ONE;
        const opts: [Expr, Expr][] = [[simplify(mul(c, zp)), simplify(inv(ip))], [simplify(mul(c, ip)), simplify(inv(zp))]];
        const nextSize = (o: [Expr, Expr]): number => { try { return size(simplify(mul(derivativeExpr(o[0], v), inv(derivativeExpr(o[1], v))))); } catch { return Infinity; } };
        opts.sort((p, q2) => nextSize(p) - nextSize(q2));
        for (const [N, D] of opts) {
          const r = tryLhop(N, D, `0·∞ form, rewritten as a quotient; L'Hôpital`);
          if (r) return r;
        }
      }
    }
  }
  // 5. powers f(v)^g(v): exponentiate
  if (e.t === 'pow' && dependsOn(e.exp, v)) {
    const lnForm = simplify(mul(e.exp, fn('ln', e.base)));
    const sub: string[] = [];
    const res = resolveLimit(lnForm, v, at, dir, round, sub);
    steps.push(isConstE(e.base) ? `Find the limit of the exponent ${formatExpr(e.exp)}.` : `Exponential form: ${formatExpr(e)} = e^(${formatExpr(lnForm)}), so find the limit of the exponent first.`);
    steps.push(...sub);
    if (res.kind === 'value') {
      const x = Math.exp(res.approx ?? NaN);
      if (res.value && res.value.sign() === 0) { steps.push('The exponent tends to 0, so the limit is e⁰ = 1.'); return limVal(Rat.ONE); }
      steps.push(`The exponent tends to ${limText(res)}, so the limit is e^(${limText(res)}) ≈ ${numText(x)}.`);
      return { kind: 'value', approx: x, exactText: `e^${res.value && res.value.eq(Rat.ONE) ? '' : '(' + limText(res) + ')'}`.replace(/\^$/, '') };
    }
    if (res.kind === 'inf') { steps.push('The exponent tends to ∞, so the limit is ∞.'); return limInf(true); }
    if (res.kind === '-inf') { steps.push('The exponent tends to −∞, so the limit is 0.'); return limVal(Rat.ZERO); }
  }
  // 6. numerical evidence
  const nl = numLimit(e, v, at, dir);
  steps.push(`Numerical check as ${where}: values settle ${nl.kind === 'value' ? `near ${limText(nl)}` : nl.kind === 'dne' ? (nl.undef ? 'nowhere (the expression is undefined nearby)' : 'nowhere (they keep oscillating or do not settle)') : `to ${limText(nl)}`}.`);
  return nl;
}

const sameLim = (a: Lim, b: Lim): boolean => {
  if (a.kind !== b.kind) return false;
  if (a.kind !== 'value') return true;
  const x = a.approx ?? NaN;
  const y = b.approx ?? NaN;
  return Math.abs(x - y) <= 1e-6 * Math.max(1, Math.abs(x), Math.abs(y));
};

/**
 * lim_{v→at} e. `at` is a Rat or 'inf' / '-inf'; side is 'both' (default), 'left' or 'right' (ignored at ±∞).
 * Order of attack: substitution, rational functions (gcd cancellation, degree rule, sign analysis at poles), L'Hôpital
 * (≤ 4 rounds, one step line per round; inconclusive when f'/g' has no limit), 0·∞ and 1^∞ rewrites, then a numerical check.
 * Results are exact Rat where possible, otherwise `approx` with an optional `exactText` (e.g. "e").
 * Convention: at the edge of a function's domain (sqrt(x) at 0) the defined side is used for a two-sided limit.
 */
export function limit(e: Expr, at: LimitPoint, side: 'both' | 'left' | 'right' = 'both', v = 'x'): LimitResult {
  const steps: string[] = [];
  const se = simplify(e);
  steps.push(`Find lim ${v} → ${atText(at)}${typeof at === 'string' || side === 'both' ? '' : side === 'left' ? '⁻' : '⁺'} of ${formatExpr(se)}.`);
  if (variablesOf(se).some((n) => n !== v)) { steps.push('The expression contains another variable, so no single limit exists.'); return { kind: 'dne', steps }; }
  const out = (l: Lim): LimitResult => {
    const r: LimitResult = { kind: l.kind, steps };
    if (l.kind === 'value') { r.value = l.value; r.approx = l.approx; if (l.exactText) r.exactText = l.exactText; }
    return r;
  };
  if (typeof at === 'string' || side !== 'both') {
    const dir: 1 | -1 = side === 'left' ? -1 : 1;
    const l = resolveLimit(se, v, at, dir, 0, steps);
    const res = out(l.undef ? { kind: 'dne' } : l);
    steps.push(`Result: ${limText(res.kind === 'dne' ? LIM_DNE : l)}.`);
    return res;
  }
  const rs: string[] = [];
  const ls: string[] = [];
  const right = resolveLimit(se, v, at, 1, 0, rs);
  const left = resolveLimit(se, v, at, -1, 0, ls);
  if (right.undef && !left.undef) { steps.push('Only the left side lies in the domain of the expression, so that one-sided limit is the answer.', ...ls); return out(left); }
  if (left.undef && !right.undef) { steps.push('Only the right side lies in the domain of the expression, so that one-sided limit is the answer.', ...rs); return out(right); }
  if (left.undef && right.undef) { steps.push('The expression is not defined near this point.'); return out(LIM_DNE); }
  if (sameLim(left, right)) {
    steps.push(...(rs.join('|') === ls.join('|') || rs.length <= ls.length ? rs : ls));
    steps.push(`The left- and right-hand limits agree: ${limText(right)}.`);
    return out(right);
  }
  steps.push('From the right:', ...rs.map((s) => '  ' + s), 'From the left:', ...ls.map((s) => '  ' + s));
  steps.push(`The one-sided limits differ (${limText(left)} from the left, ${limText(right)} from the right), so the two-sided limit does not exist.`);
  return out(LIM_DNE);
}

// ---------------------------------------------------------------------------
// Taylor / Maclaurin series (exact, via truncated power-series arithmetic)
// ---------------------------------------------------------------------------

type Ser = Rat[];
const sZero = (n: number): Ser => Array.from({ length: n + 1 }, () => Rat.ZERO);
const sConst = (c: Rat, n: number): Ser => { const s = sZero(n); s[0] = c; return s; };
const sAdd = (a: Ser, b: Ser): Ser => a.map((x, i) => x.add(b[i]));
const sScale = (a: Ser, k: Rat): Ser => a.map((x) => x.mul(k));
function sMul(a: Ser, b: Ser): Ser {
  const n = a.length - 1;
  const out = sZero(n);
  for (let i = 0; i <= n; i++) {
    if (a[i].sign() === 0) continue;
    for (let j = 0; i + j <= n; j++) out[i + j] = out[i + j].add(a[i].mul(b[j]));
  }
  return out;
}
function sInv(a: Ser): Ser | null {
  if (a[0].sign() === 0) return null;
  const n = a.length - 1;
  const b = sZero(n);
  b[0] = a[0].inv();
  for (let k = 1; k <= n; k++) {
    let acc = Rat.ZERO;
    for (let j = 1; j <= k; j++) acc = acc.add(a[j].mul(b[k - j]));
    b[k] = acc.neg().mul(b[0]);
  }
  return b;
}
/** (1 + w)^r for a series w with no constant term. */
function sBinomial(w: Ser, r: Rat): Ser {
  const n = w.length - 1;
  let out = sConst(Rat.ONE, n);
  let pow = sConst(Rat.ONE, n);
  let coef = Rat.ONE;
  for (let j = 1; j <= n; j++) {
    coef = coef.mul(r.sub(Rat.of(j - 1))).div(Rat.of(j));
    pow = sMul(pow, w);
    out = sAdd(out, sScale(pow, coef));
  }
  return out;
}
/** Σ coef(j) w^j for j = 0..n (w without constant term). */
function sCompose(w: Ser, coef: (j: number) => Rat): Ser {
  const n = w.length - 1;
  let out = sZero(n);
  let pow = sConst(Rat.ONE, n);
  for (let j = 0; j <= n; j++) {
    const c = coef(j);
    if (c.sign() !== 0) out = sAdd(out, sScale(pow, c));
    pow = sMul(pow, w);
  }
  return out;
}
const factRat = (k: number): Rat => { let r = Rat.ONE; for (let i = 2; i <= k; i++) r = r.mul(Rat.of(i)); return r; };

function series(e: Expr, v: string, a: Rat, n: number): Ser | null {
  const go = (x: Expr): Ser | null => {
    switch (x.t) {
      case 'num': return sConst(x.v, n);
      case 'const': return null;
      case 'var': { if (x.name !== v) return null; const s = sZero(n); s[0] = a; if (n >= 1) s[1] = Rat.ONE; return s; }
      case 'add': {
        let acc = sZero(n);
        for (const t of x.args) { const s = go(t); if (!s) return null; acc = sAdd(acc, s); }
        return acc;
      }
      case 'mul': {
        let acc = sConst(Rat.ONE, n);
        for (const t of x.args) { const s = go(t); if (!s) return null; acc = sMul(acc, s); }
        return acc;
      }
      case 'pow': {
        if (x.exp.t === 'num') {
          const r = x.exp.v;
          const b = go(x.base);
          if (!b) return null;
          if (r.isInt() && r.sign() >= 0 && r.lte(Rat.of(200))) { let acc = sConst(Rat.ONE, n); for (let i = 0; i < Number(r.n); i++) acc = sMul(acc, b); return acc; }
          if (r.isInt()) { const iv = sInv(b); if (!iv) return null; let acc = sConst(Rat.ONE, n); for (let i = 0; i < Number(r.neg().n) && i < 200; i++) acc = sMul(acc, iv); return acc; }
          if (b[0].sign() === 0) return null;
          const cp = ratPow(b[0], r);
          if (cp === null || cp === 'undef') return null;
          const w = sAdd(sScale(b, b[0].inv()), sConst(Rat.of(-1), n));
          return sScale(sBinomial(w, r), cp);
        }
        if (isConstE(x.base)) {
          const u = go(x.exp);
          if (!u || u[0].sign() !== 0) return null;
          return sCompose(u, (j) => factRat(j).inv());
        }
        return null;
      }
      case 'fn': {
        const u = go(x.arg);
        if (!u) return null;
        const zeroConst = u[0].sign() === 0;
        switch (x.name) {
          case 'sin': return zeroConst ? sCompose(u, (j) => (j % 2 === 1 ? factRat(j).inv().mul(Rat.of((j - 1) / 2 % 2 === 0 ? 1 : -1)) : Rat.ZERO)) : null;
          case 'cos': return zeroConst ? sCompose(u, (j) => (j % 2 === 0 ? factRat(j).inv().mul(Rat.of((j / 2) % 2 === 0 ? 1 : -1)) : Rat.ZERO)) : null;
          case 'tan': {
            if (!zeroConst) return null;
            const s = sCompose(u, (j) => (j % 2 === 1 ? factRat(j).inv().mul(Rat.of((j - 1) / 2 % 2 === 0 ? 1 : -1)) : Rat.ZERO));
            const c = sCompose(u, (j) => (j % 2 === 0 ? factRat(j).inv().mul(Rat.of((j / 2) % 2 === 0 ? 1 : -1)) : Rat.ZERO));
            const ic = sInv(c);
            return ic ? sMul(s, ic) : null;
          }
          case 'atan': return zeroConst ? sCompose(u, (j) => (j % 2 === 1 ? Rat.of((j - 1) / 2 % 2 === 0 ? 1 : -1, j) : Rat.ZERO)) : null;
          case 'asin': return zeroConst ? sCompose(u, (j) => {
            if (j % 2 === 0) return Rat.ZERO;
            const k = (j - 1) / 2;
            return factRat(2 * k).div(factRat(k).mul(factRat(k)).mul(Rat.of(4).pow(k)).mul(Rat.of(j)));
          }) : null;
          case 'ln': {
            if (!u[0].eq(Rat.ONE)) return null;
            const w = sAdd(u, sConst(Rat.of(-1), n));
            return sCompose(w, (j) => (j === 0 ? Rat.ZERO : Rat.of(j % 2 === 1 ? 1 : -1, j)));
          }
          case 'abs': return u[0].sign() > 0 ? u : u[0].sign() < 0 ? sScale(u, Rat.of(-1)) : null;
          default: return null;
        }
      }
    }
  };
  try { return go(e); } catch { return null; }
}

export interface SeriesResult { terms: { power: number; coeff: Rat }[]; text: string; center: Rat; degree: number }

function seriesText(terms: { power: number; coeff: Rat }[], a: Rat, v: string): string {
  if (terms.length === 0) return '0';
  const base = a.sign() === 0 ? v : a.sign() > 0 ? `(${v} − ${ratText(a)})` : `(${v} + ${ratText(a.neg())})`;
  let out = '';
  terms.forEach((t, i) => {
    const c = t.coeff;
    const mag = c.abs();
    const xp = t.power === 0 ? '' : t.power === 1 ? base : base + toSup(t.power);
    let body: string;
    if (t.power === 0) body = ratText(mag);
    else if (mag.isInt()) body = (mag.eq(Rat.ONE) ? '' : mag.toString()) + xp;
    else body = (mag.n === 1n ? '' : mag.n.toString()) + xp + '/' + mag.d.toString();
    if (i === 0) out = (c.sign() < 0 ? MINUS : '') + body;
    else out += (c.sign() < 0 ? ' − ' : ' + ') + body;
  });
  return out;
}

/** Taylor polynomial of degree n about a (powers of (v − a)). Exact Rat coefficients, or null when a coefficient would be irrational / the function is not analytic there. */
export function taylor(e: Expr, a: Rat, n: number, v = 'x'): SeriesResult | null {
  const deg = Math.max(0, Math.min(40, Math.floor(Number.isFinite(n) ? n : 0)));
  const s = series(simplify(e), v, a, deg);
  if (!s) return null;
  const terms = s.map((coeff, power) => ({ power, coeff })).filter((t) => t.coeff.sign() !== 0);
  return { terms, text: seriesText(terms, a, v), center: a, degree: deg };
}

/** Maclaurin polynomial of degree n (Taylor about 0), e.g. e^x → 1 + x + x²/2 + x³/6. Null when a coefficient is irrational. */
export function maclaurin(e: Expr, n: number, v = 'x'): SeriesResult | null {
  return taylor(e, Rat.ZERO, n, v);
}

/** Value of a Taylor/Maclaurin polynomial at x. */
export function evalSeries(s: SeriesResult, x: number): number {
  return s.terms.reduce((acc, t) => acc + t.coeff.toNumber() * Math.pow(x - s.center.toNumber(), t.power), 0);
}

// ---------------------------------------------------------------------------
// Infinite series tests
// ---------------------------------------------------------------------------

export type SeriesTest = 'geometric' | 'p-series' | 'divergence' | 'ratio' | 'root' | 'alternating' | 'comparison' | 'telescoping' | 'integral' | 'numeric';
export interface SeriesResult2 { verdict: 'converges' | 'diverges' | 'inconclusive'; test: SeriesTest; sum?: Rat; approx?: number; steps: string[] }

/** c·rⁿ decomposition of a term made only of numeric constants and powers b^(a·n + k); null otherwise. */
function geometricForm(t: Expr, v: string): { c: Rat; r: Rat } | null {
  const factors = t.t === 'mul' ? t.args : [t];
  let c = Rat.ONE;
  let r = Rat.ONE;
  let sawVar = false;
  for (const f of factors) {
    if (f.t === 'num') { c = c.mul(f.v); continue; }
    if (f.t !== 'pow' || f.base.t !== 'num' || f.base.v.sign() === 0) return null;
    const lin = linearIn(f.exp, v);
    if (!lin) {
      if (dependsOn(f.exp, v)) return null;
      const k = exact(f.exp, {});
      if (k === null || k === 'undef') return null;
      const cp = ratPow(f.base.v, k);
      if (cp === null || cp === 'undef') return null;
      c = c.mul(cp);
      continue;
    }
    if (!lin.a.isInt()) return null;
    const rp = ratPow(f.base.v, lin.a);
    const cp = ratPow(f.base.v, lin.b);
    if (rp === null || rp === 'undef' || cp === null || cp === 'undef') return null;
    r = r.mul(rp);
    c = c.mul(cp);
    sawVar = true;
  }
  return sawVar ? { c, r } : null;
}

/** c·v^q·ln(v)^k decomposition, or null. */
function powerLogForm(t: Expr, v: string): { c: Rat; q: Rat; k: number } | null {
  const factors = t.t === 'mul' ? t.args : [t];
  let c = Rat.ONE;
  let q = Rat.ZERO;
  let k = 0;
  for (const f of factors) {
    if (f.t === 'num') c = c.mul(f.v);
    else if (f.t === 'var' && f.name === v) q = q.add(Rat.ONE);
    else if (f.t === 'pow' && f.base.t === 'var' && f.base.name === v && f.exp.t === 'num') q = q.add(f.exp.v);
    else if (f.t === 'fn' && f.name === 'ln' && f.arg.t === 'var' && f.arg.name === v) k += 1;
    else if (f.t === 'pow' && f.base.t === 'fn' && f.base.name === 'ln' && f.base.arg.t === 'var' && f.base.arg.name === v && f.exp.t === 'num' && f.exp.v.isInt()) k += Number(f.exp.v.n);
    else return null;
  }
  return { c, q, k };
}

const partialSum = (e: Expr, v: string, from: number, to: number): number => {
  let s = 0;
  for (let n = from; n <= to; n++) { const y = evalExpr(e, { [v]: n }); if (!Number.isFinite(y)) break; s += y; }
  return s;
};

const harmonic = (m: number): Rat => { let h = Rat.ZERO; for (let j = 1; j <= m; j++) h = h.add(Rat.of(1, j)); return h; };

/**
 * Convergence analysis of Σ term(v) for v = from, from+1, … Tries, in order: geometric (exact sum), p-series, telescoping rational
 * terms (exact sum), divergence, alternating series (absolute vs conditional), ratio, root, comparison (rational / log forms), integral test.
 * Returns 'inconclusive' (with a numerical `approx` hint) rather than guessing. `sum` is exact only for geometric/telescoping series.
 */
export function seriesTest(term: Expr, v = 'n', from = 1): SeriesResult2 {
  const steps: string[] = [];
  const t = simplify(term);
  const start = Math.max(0, Math.min(1e6, Math.floor(from)));
  steps.push(`Series: Σ ${formatExpr(t)} for ${v} ≥ ${start}.`);
  const done = (verdict: SeriesResult2['verdict'], test: SeriesTest, extra: { sum?: Rat; approx?: number } = {}): SeriesResult2 => {
    const out: SeriesResult2 = { verdict, test, steps };
    if (extra.sum) { out.sum = extra.sum; out.approx = extra.sum.toNumber(); }
    else if (extra.approx !== undefined && Number.isFinite(extra.approx)) out.approx = extra.approx;
    return out;
  };
  for (let n = start; n < start + 3; n++) {
    if (!Number.isFinite(evalExpr(t, { [v]: n }))) { steps.push(`The term is not defined at ${v} = ${n}, so the series cannot be analysed from there.`); return done('inconclusive', 'numeric'); }
  }
  const numericSum = (to: number): number => partialSum(t, v, start, start + to);
  // geometric
  const g = geometricForm(t, v);
  if (g) {
    const r = g.r;
    steps.push(`Geometric series: each term is ${ratText(g.c)}·(${ratText(r)})^${v} (common ratio r = ${ratText(r)}).`);
    if (r.abs().lt(Rat.ONE)) {
      const first = evalRat(t, { [v]: Rat.of(start) });
      if (first) {
        const sum = first.div(Rat.ONE.sub(r));
        steps.push(`|r| < 1, so it converges to (first term)/(1 − r) = ${ratText(first)}/(1 − ${ratText(r)}) = ${ratText(sum)}.`);
        return done('converges', 'geometric', { sum });
      }
    } else { steps.push(`|r| ≥ 1, so the terms do not tend to 0 and the series diverges.`); return done('diverges', 'geometric'); }
  }
  // p-series (single power term)
  const pl = powerLogForm(t, v);
  if (pl && pl.k === 0 && start >= 1 && pl.c.sign() !== 0 && !(pl.q.sign() === 0)) {
    const p = pl.q.neg();
    steps.push(`p-series: the term is ${ratText(pl.c)}·${v}^(${ratText(pl.q)}) with p = ${ratText(p)}.`);
    if (p.gt(Rat.ONE)) { steps.push('p > 1, so the series converges.'); return done('converges', 'p-series', { approx: numericSum(20000) }); }
    steps.push(p.sign() > 0 ? 'p ≤ 1, so the series diverges (it is a multiple of a divergent p-series).' : 'p ≤ 0, so the terms do not tend to 0 and the series diverges.');
    return done('diverges', 'p-series');
  }
  // telescoping rational terms
  const rt = toRational(t, v);
  if (rt && pdeg(rt.d) >= pdeg(rt.n) + 2 && rt.n.coeffs.length > 0) {
    const rr = rationalRoots(rt.d);
    if (rr && pdeg(rr.rest) === 0 && rr.roots.length >= 2 && rr.roots.every((x) => x.m === 1 && x.r.isInt()) && rr.roots.every((x) => x.r.lt(Rat.of(start)))) {
      const dd = P(polyDerivative(rt.d).coeffs);
      const A = rr.roots.map((x) => pEval(rt.n, x.r).div(pEval(dd, x.r)));
      const maxM = Math.max(...rr.roots.map((x) => start - 1 - Number(x.r.n)));
      if (maxM <= 5000) {
        let sum = Rat.ZERO;
        rr.roots.forEach((x, i) => { sum = sum.sub(A[i].mul(harmonic(start - 1 - Number(x.r.n)))); });
        const pf = rr.roots.map((x, i) => `${ratText(A[i])}/(${v}${x.r.sign() === 0 ? '' : x.r.sign() < 0 ? ` + ${ratText(x.r.neg())}` : ` − ${ratText(x.r)}`})`).join(' + ').replace(/\+ −/g, '− ');
        steps.push(`Telescoping: partial fractions give ${pf}.`);
        steps.push('The partial sums collapse, leaving only a few terms that survive as the upper limit grows; the rest cancel because the coefficients add to 0.');
        steps.push(`The sum is ${ratText(sum)}.`);
        return done('converges', 'telescoping', { sum });
      }
    }
  }
  // divergence test
  const lim = limit(t, 'inf', 'both', v);
  steps.push(...[`Divergence test: lim ${v}→∞ of the term ${lim.kind === 'value' ? `is ${lim.value ? ratText(lim.value) : lim.exactText ?? numText(lim.approx ?? NaN)}` : lim.kind === 'dne' ? 'does not exist' : `is ${lim.kind === 'inf' ? '∞' : '−∞'}`}.`]);
  const limZero = lim.kind === 'value' && (lim.value ? lim.value.sign() === 0 : Math.abs(lim.approx ?? 1) < 1e-9);
  const altFactor = hasAlternatingFactor(t, v);
  if (!limZero) {
    const oscillating = lim.kind === 'dne' && !altFactor && !isMonotoneSample(t, v);
    if (lim.kind !== 'dne' || oscillating) {
      steps.push('The terms do not tend to 0, so the series diverges.');
      return done('diverges', 'divergence');
    }
    if (lim.kind === 'dne' && !altFactor) steps.push('The limit of the terms could not be determined numerically (they change very slowly); other tests follow.');
  }
  // alternating
  const alt = alternatingPart(t, v);
  if (alt) {
    const b = simplify(alt);
    const bl = limit(b, 'inf', 'both', v);
    const zero = bl.kind === 'value' && (bl.value ? bl.value.sign() === 0 : Math.abs(bl.approx ?? 1) < 1e-9);
    let decreasing = true;
    let prev = Math.abs(evalExpr(b, { [v]: start + 2 }));
    for (let n = start + 3; n < start + 400; n++) { const cur = Math.abs(evalExpr(b, { [v]: n })); if (!(cur <= prev * (1 + 1e-12))) { decreasing = false; break; } prev = cur; }
    steps.push(`Alternating series with bₙ = ${formatExpr(b)}: bₙ → 0 is ${zero ? 'true' : 'false'}, and bₙ is ${decreasing ? '' : 'not '}decreasing.`);
    if (zero && decreasing) {
      const positive = Array.from({ length: 30 }, (_, i) => evalExpr(b, { [v]: start + i })).every((y) => y > 0);
      const abs = seriesTest(positive ? b : simplify(fn('abs', b)), v, start);
      const absolute = abs.verdict === 'converges';
      steps.push(absolute ? 'The alternating series test says it converges; the series of absolute values also converges, so it converges absolutely.' : abs.verdict === 'diverges' ? 'The alternating series test says it converges; the series of absolute values diverges, so it converges conditionally.' : 'The alternating series test says it converges.');
      const s1 = numericSum(4000);
      const s2 = numericSum(4001);
      return done('converges', 'alternating', { approx: (s1 + s2) / 2 });
    }
  }
  // ratio / root
  const hasFact = anyNode(t, (x) => x.t === 'fn' && x.name === 'fact');
  const hasVarExp = anyNode(t, (x) => x.t === 'pow' && dependsOn(x.exp, v));
  const powPow = anyNode(t, (x) => x.t === 'pow' && dependsOn(x.exp, v) && dependsOn(x.base, v));
  if (powPow) {
    const rootExpr = rootBase(t, v);
    const rl = rootExpr ? limit(rootExpr, 'inf', 'both', v) : { kind: 'dne' as LimitKind, steps: [] as string[], approx: undefined, value: undefined, exactText: undefined };
    const rho = rl.kind === 'value' ? rl.approx ?? NaN : rl.kind === 'inf' ? Infinity : NaN;
    steps.push(`Root test: lim ⁿ√|term| = ${rl.kind === 'value' ? rl.exactText ?? (rl.value ? ratText(rl.value) : numText(rho)) : limText(rl)}.`);
    if (rho < 1 - 1e-9) { steps.push('This limit is < 1, so the series converges absolutely.'); return done('converges', 'root', { approx: numericSum(300) }); }
    if (rho > 1 + 1e-9) { steps.push('This limit is > 1, so the series diverges.'); return done('diverges', 'root'); }
    steps.push('The limit is 1, so the root test is inconclusive.');
  } else if (hasFact || hasVarExp) {
    const ratio = simplify(fn('abs', mul(substitute(t, v, add(vr(v), ONE)), inv(t))));
    const rl = limit(ratio, 'inf', 'both', v);
    const rho = rl.kind === 'value' ? rl.approx ?? NaN : rl.kind === 'inf' ? Infinity : NaN;
    steps.push(`Ratio test: lim |aₙ₊₁/aₙ| = ${rl.kind === 'value' ? rl.exactText ?? (rl.value ? ratText(rl.value) : numText(rho)) : limText(rl)}.`);
    if (rho < 1 - 1e-9) { steps.push('This limit is < 1, so the series converges absolutely.'); return done('converges', 'ratio', { approx: numericSum(300) }); }
    if (rho > 1 + 1e-9) { steps.push('This limit is > 1, so the series diverges.'); return done('diverges', 'ratio'); }
    steps.push('The limit is 1, so the ratio test is inconclusive.');
  }
  // comparison with a p-series (rational terms)
  if (rt && rt.n.coeffs.length > 0) {
    const p = pdeg(rt.d) - pdeg(rt.n);
    steps.push(`Limit comparison with 1/${v}^${p}: the term behaves like ${ratText(pLead(rt.n).div(pLead(rt.d)))}/${v}^${p} for large ${v}.`);
    if (p > 1) { steps.push(`${p} > 1, so the comparison p-series converges and so does this series.`); return done('converges', 'comparison', { approx: numericSum(20000) }); }
    steps.push(`${p} ≤ 1, so the comparison p-series diverges and so does this series (the terms are eventually of one sign).`);
    return done('diverges', 'comparison');
  }
  // power times logs
  if (pl && pl.k > 0 && start >= 2) {
    if (pl.q.lt(Rat.of(-1))) { steps.push(`Comparison: ln(${v})^${pl.k} grows slower than any power, so the term is smaller than ${v}^(−1−ε) for a small ε; the series converges.`); return done('converges', 'comparison', { approx: numericSum(20000) }); }
    if (pl.q.gt(Rat.of(-1)) || pl.q.eq(Rat.of(-1))) { steps.push(`Comparison: for ${v} ≥ 3 the term is at least 1/${v}, the harmonic series, so it diverges.`); return done('diverges', 'comparison'); }
  }
  if (pl && pl.k < 0 && pl.q.eq(Rat.of(-1)) && start >= 2) {
    const kk = -pl.k;
    steps.push(`Integral test: ∫ dx/(x·ln(x)^${kk}) ${kk > 1 ? 'converges' : 'diverges'} (substitute u = ln x).`);
    return done(kk > 1 ? 'converges' : 'diverges', 'integral', { approx: kk > 1 ? numericSum(20000) : undefined });
  }
  // bounded oscillating factor (sin, cos) times a convergent rational term: absolute comparison
  if (t.t === 'mul') {
    const isBounded = (f: Expr): boolean => (f.t === 'fn' && (f.name === 'sin' || f.name === 'cos')) || (f.t === 'pow' && f.exp.t === 'num' && f.exp.v.isInt() && f.exp.v.sign() > 0 && f.base.t === 'fn' && (f.base.name === 'sin' || f.base.name === 'cos'));
    const bounded = t.args.filter(isBounded);
    const rest = t.args.filter((f) => !isBounded(f));
    if (bounded.length > 0 && rest.length > 0) {
      const rr2 = toRational(simplify(mul(...rest)), v);
      if (rr2 && rr2.n.coeffs.length > 0 && pdeg(rr2.d) - pdeg(rr2.n) > 1) {
        steps.push(`Comparison: |${formatExpr(simplify(mul(...bounded)))}| ≤ 1, so the terms are bounded in absolute value by a constant times ${formatExpr(simplify(mul(...rest)))}, a convergent p-series; the series converges absolutely.`);
        return done('converges', 'comparison', { approx: numericSum(20000) });
      }
    }
  }
  // power-log forms with negative powers of ln
  if (pl && pl.k < 0 && !pl.q.eq(Rat.of(-1)) && start >= 2) {
    if (pl.q.lt(Rat.of(-1))) { steps.push(`Comparison: for ${v} ≥ 3 the term is at most ${v}^(${ratText(pl.q)}) (up to a constant), a convergent p-series.`); return done('converges', 'comparison', { approx: numericSum(20000) }); }
    steps.push(`Comparison: for large ${v} the term is larger than 1/${v}, the harmonic series, so it diverges.`);
    return done('diverges', 'comparison');
  }
  // numeric fallback
  const s1 = numericSum(2000);
  const s2 = numericSum(4000);
  const s3 = numericSum(8000);
  const settled = Number.isFinite(s3) && Math.abs(s3 - s2) < 0.6 * Math.abs(s2 - s1) + 1e-12;
  steps.push(`No standard test decided this series. Partial sums: S(2000) ≈ ${numText(s1)}, S(4000) ≈ ${numText(s2)}, S(8000) ≈ ${numText(s3)}${settled ? ' — they appear to level off, but that is not a proof.' : '.'}`);
  return done('inconclusive', 'numeric', { approx: settled ? s3 : undefined });
}

/** True when the sampled terms around n = 1000 move in one direction (no sign changes, no zig-zag): slow convergence, not oscillation. */
function isMonotoneSample(t: Expr, v: string): boolean {
  const ys = Array.from({ length: 8 }, (_, i) => evalExpr(t, { [v]: 1000 + i * 37 }));
  if (ys.some((y) => !Number.isFinite(y))) return false;
  const ds = ys.slice(1).map((y, i) => y - ys[i]);
  return ds.every((d) => d >= 0) || ds.every((d) => d <= 0);
}

/** True when some node of e satisfies pred. */
function anyNode(e: Expr, pred: (x: Expr) => boolean): boolean {
  if (pred(e)) return true;
  switch (e.t) {
    case 'add': case 'mul': return e.args.some((x) => anyNode(x, pred));
    case 'pow': return anyNode(e.base, pred) || anyNode(e.exp, pred);
    case 'fn': return anyNode(e.arg, pred);
    default: return false;
  }
}

/** |aₙ|^(1/n) as n → ∞ for products of powers B^(a·n + b) times polynomial/log factors, as an expression in v; null when not of that shape. */
function rootBase(t: Expr, v: string): Expr | null {
  const factors = t.t === 'mul' ? t.args : [t];
  const parts: Expr[] = [];
  for (const f of factors) {
    if (!dependsOn(f, v) || f.t === 'num') continue;
    if (f.t === 'pow' && dependsOn(f.exp, v)) {
      const lin = linearIn(f.exp, v);
      if (!lin) return null;
      parts.push(pw(fn('abs', f.base), num(lin.a)));
    } else if (!(f.t === 'var' || (f.t === 'pow' && f.exp.t === 'num' && !dependsOn(f.exp, v)) || (f.t === 'fn' && f.name === 'ln'))) return null;
  }
  return parts.length === 0 ? null : simplify(mul(...parts));
}

/** True when the term contains a (−1)^(linear in v) factor. */
function hasAlternatingFactor(t: Expr, v: string): boolean {
  const fs = t.t === 'mul' ? t.args : [t];
  return fs.some((f) => f.t === 'pow' && f.base.t === 'num' && f.base.v.eq(Rat.of(-1)) && dependsOn(f.exp, v));
}
/** The term with its (−1)^n factor removed (the "bₙ" part), or null. */
function alternatingPart(t: Expr, v: string): Expr | null {
  if (!hasAlternatingFactor(t, v)) return null;
  const fs = t.t === 'mul' ? t.args : [t];
  const rest = fs.filter((f) => !(f.t === 'pow' && f.base.t === 'num' && f.base.v.eq(Rat.of(-1)) && dependsOn(f.exp, v)));
  return rest.length === 0 ? ONE : rest.length === 1 ? rest[0] : mul(...rest);
}

// ---------------------------------------------------------------------------
// Numerical calculus tools: extrema, Newton, Riemann sums, roots
// ---------------------------------------------------------------------------

export interface CriticalPoint { x: number; y: number; kind: 'min' | 'max' | 'inflection' | 'flat' }

const grid = (lo: number, hi: number, n: number): number[] => Array.from({ length: n + 1 }, (_, i) => lo + ((hi - lo) * i) / n);
const sgn = (x: number): number => (x > 0 ? 1 : x < 0 ? -1 : 0);

/** Bisection of a continuous sign change of g between l and r. */
function bisect(g: (x: number) => number, l: number, r: number): number {
  let gl = g(l);
  for (let k = 0; k < 70; k++) {
    const m = (l + r) / 2;
    const gm = g(m);
    if (gm === 0) return m;
    if (sgn(gm) === sgn(gl)) { l = m; gl = gm; } else r = m;
  }
  return (l + r) / 2;
}

/**
 * Stationary points of e on [lo, hi] (interior points where e′ = 0 or changes sign at a corner such as |x|).
 * 'min' / 'max' by the sign change of e′; 'inflection' for a stationary point without a sign change (x³ at 0);
 * a constant function yields a single 'flat' entry. Poles are ignored; endpoints are not reported.
 */
export function criticalPoints(e: Expr, lo: number, hi: number, v = 'x'): CriticalPoint[] {
  if (!(hi > lo) || !Number.isFinite(lo) || !Number.isFinite(hi)) return [];
  const se = simplify(e);
  let d: Expr;
  try { d = derivativeExpr(se, v); } catch { return []; }
  const f = (x: number): number => evalExpr(se, { [v]: x });
  const g = (x: number): number => evalExpr(d, { [v]: x });
  if (isZero(d)) { const y = f((lo + hi) / 2); return Number.isFinite(y) ? [{ x: (lo + hi) / 2, y, kind: 'flat' }] : []; }
  const N = 1200;
  const xs = grid(lo, hi, N);
  const gs = xs.map(g);
  const scale = Math.max(1e-12, ...gs.filter(Number.isFinite).map(Math.abs));
  const out: CriticalPoint[] = [];
  const push = (x: number, kind: CriticalPoint['kind']): void => {
    const y = f(x);
    if (!Number.isFinite(y)) return;
    const w = (hi - lo) * 1e-7;
    const side = [f(x - w), f(x + w)];
    if (side.some((s) => !Number.isFinite(s)) || side.some((s) => Math.abs(s - y) > 1e-3 * Math.max(1, Math.abs(y)))) return;
    if (out.some((o) => Math.abs(o.x - x) < 1e-6 * Math.max(1, hi - lo))) return;
    out.push({ x, y, kind });
  };
  const classify = (before: number, after: number): CriticalPoint['kind'] => (before < 0 && after > 0 ? 'min' : before > 0 && after < 0 ? 'max' : 'inflection');
  for (let i = 0; i <= N; i++) {
    const gi = gs[i];
    if (!Number.isFinite(gi)) {
      // e′ undefined exactly on a grid point (corner such as |x| at 0): look across the gap
      if (i > 0 && i < N && Number.isFinite(gs[i - 1]) && Number.isFinite(gs[i + 1]) && gs[i - 1] * gs[i + 1] < 0) push(bisect(g, xs[i - 1], xs[i + 1]), classify(sgn(gs[i - 1]), sgn(gs[i + 1])));
      continue;
    }
    if (Math.abs(gi) <= 1e-13 * scale && i > 0 && i < N) {
      let b = 0; for (let k = i - 1; k >= 0 && b === 0; k--) b = Number.isFinite(gs[k]) ? sgn(gs[k]) : 0;
      let a = 0; for (let k = i + 1; k <= N && a === 0; k++) a = Number.isFinite(gs[k]) ? sgn(gs[k]) : 0;
      push(xs[i], classify(b, a));
    } else if (i < N && Number.isFinite(gs[i + 1]) && gi * gs[i + 1] < 0) {
      const r = bisect(g, xs[i], xs[i + 1]);
      push(r, classify(sgn(gi), sgn(gs[i + 1])));
    }
  }
  // stationary points where e′ touches zero without changing sign (e.g. e′ = 3x²)
  for (let i = 1; i < N; i++) {
    const [p, c, q] = [gs[i - 1], gs[i], gs[i + 1]];
    if (![p, c, q].every(Number.isFinite) || p * c <= 0 || c * q <= 0) continue;
    if (!(Math.abs(c) <= Math.abs(p) && Math.abs(c) <= Math.abs(q))) continue;
    let l = xs[i - 1]; let r = xs[i + 1];
    for (let k = 0; k < 80; k++) {
      const m1 = l + (r - l) / 3; const m2 = r - (r - l) / 3;
      if (Math.abs(g(m1)) < Math.abs(g(m2))) r = m2; else l = m1;
    }
    const x = (l + r) / 2;
    if (Math.abs(g(x)) <= 1e-7 * scale) push(x, 'inflection');
  }
  return out.sort((a, b) => a.x - b.x);
}

/** Points in (lo, hi) where e″ changes sign (concavity changes). */
export function inflectionPoints(e: Expr, lo: number, hi: number, v = 'x'): { x: number; y: number }[] {
  if (!(hi > lo)) return [];
  let d2: Expr;
  try { d2 = nthDerivative(e, 2, v).result; } catch { return []; }
  const f = (x: number): number => evalExpr(e, { [v]: x });
  const g = (x: number): number => evalExpr(d2, { [v]: x });
  const N = 1200;
  const xs = grid(lo, hi, N);
  const gs = xs.map(g);
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < N; i++) {
    if (!Number.isFinite(gs[i]) || !Number.isFinite(gs[i + 1])) continue;
    let r: number | null = null;
    if (gs[i] * gs[i + 1] < 0) r = bisect(g, xs[i], xs[i + 1]);
    else if (gs[i] === 0 && i > 0 && gs[i - 1] * gs[i + 1] < 0) r = xs[i];
    if (r !== null && Number.isFinite(f(r)) && Math.abs(g(r)) < 1e-4 * Math.max(1, Math.abs(gs[i]), Math.abs(gs[i + 1])) && !out.some((o) => Math.abs(o.x - r!) < 1e-6)) out.push({ x: r, y: f(r) });
  }
  return out;
}

/** Newton's method from x0: the iterates xₖ with f(xₖ), stopping early once |f| < 1e-13. */
export function newton(e: Expr, x0: number, steps = 8, v = 'x'): { iterations: { x: number; fx: number }[]; converged: boolean; root: number | null } {
  const se = simplify(e);
  let d: Expr;
  try { d = derivativeExpr(se, v); } catch { return { iterations: [], converged: false, root: null }; }
  const n = Math.max(1, Math.min(60, Math.floor(Number.isFinite(steps) ? steps : 8)));
  let x = x0;
  const iterations = [{ x, fx: evalExpr(se, { [v]: x }) }];
  for (let k = 0; k < n; k++) {
    const fx = iterations[iterations.length - 1].fx;
    if (!Number.isFinite(fx)) break;
    if (Math.abs(fx) < 1e-13) break;
    const dfx = evalExpr(d, { [v]: x });
    if (!Number.isFinite(dfx) || dfx === 0) break;
    x -= fx / dfx;
    iterations.push({ x, fx: evalExpr(se, { [v]: x }) });
  }
  const last = iterations[iterations.length - 1];
  const converged = Number.isFinite(last.fx) && Math.abs(last.fx) < 1e-9;
  return { iterations, converged, root: converged ? last.x : null };
}

/**
 * Riemann-type approximation of ∫ₐᵇ e dv with n sub-intervals: 'left' | 'right' | 'mid' | 'trap' | 'simpson'.
 * Simpson needs an even n, so an odd n is bumped up by one; the n actually used is returned. n is clamped to 1…1,000,000.
 */
export function riemann(e: Expr, a: number, b: number, n: number, kind: 'left' | 'right' | 'mid' | 'trap' | 'simpson', v = 'x'): { value: number; n: number } {
  const se = simplify(e);
  let m = Math.max(1, Math.min(1000000, Math.floor(Number.isFinite(n) ? n : 1)));
  if (kind === 'simpson' && m % 2 === 1) m += 1;
  const f = (x: number): number => evalExpr(se, { [v]: x });
  const h = (b - a) / m;
  let s = 0;
  switch (kind) {
    case 'left': for (let i = 0; i < m; i++) s += f(a + i * h); s *= h; break;
    case 'right': for (let i = 1; i <= m; i++) s += f(a + i * h); s *= h; break;
    case 'mid': for (let i = 0; i < m; i++) s += f(a + (i + 0.5) * h); s *= h; break;
    case 'trap': s = (f(a) + f(b)) / 2; for (let i = 1; i < m; i++) s += f(a + i * h); s *= h; break;
    case 'simpson': s = f(a) + f(b); for (let i = 1; i < m; i++) s += (i % 2 === 1 ? 4 : 2) * f(a + i * h); s *= h / 3; break;
  }
  return { value: s, n: m };
}

/** Real solutions of e = 0 in [lo, hi], ascending (sign changes by bisection, plus tangential roots such as x² = 0). Poles are rejected. */
export function solveEquation(e: Expr, lo: number, hi: number, v = 'x'): number[] {
  if (!(hi > lo) || !Number.isFinite(lo) || !Number.isFinite(hi)) return [];
  const se = simplify(e);
  const f = (x: number): number => evalExpr(se, { [v]: x });
  const N = 2400;
  const xs = grid(lo, hi, N);
  const ys = xs.map(f);
  const scale = Math.max(1e-12, ...ys.filter(Number.isFinite).map(Math.abs));
  const out: number[] = [];
  const add1 = (x: number): void => { if (!out.some((o) => Math.abs(o - x) < 1e-7 * Math.max(1, Math.abs(x)))) out.push(x); };
  for (let i = 0; i <= N; i++) {
    if (!Number.isFinite(ys[i])) continue;
    if (ys[i] === 0) { add1(xs[i]); continue; }
    if (i < N && Number.isFinite(ys[i + 1]) && ys[i] * ys[i + 1] < 0) {
      const r = bisect(f, xs[i], xs[i + 1]);
      if (Math.abs(f(r)) <= 1e-6 * Math.max(1, scale * 1e-3) + 1e-9) add1(r);
    }
  }
  for (let i = 1; i < N; i++) {
    const [p, c, q] = [ys[i - 1], ys[i], ys[i + 1]];
    if (![p, c, q].every(Number.isFinite) || p * c <= 0 || c * q <= 0) continue;
    if (!(Math.abs(c) <= Math.abs(p) && Math.abs(c) <= Math.abs(q))) continue;
    let l = xs[i - 1]; let r = xs[i + 1];
    for (let k = 0; k < 80; k++) { const m1 = l + (r - l) / 3; const m2 = r - (r - l) / 3; if (Math.abs(f(m1)) < Math.abs(f(m2))) r = m2; else l = m1; }
    const x = (l + r) / 2;
    if (Math.abs(f(x)) <= 1e-9 * scale + 1e-14) add1(x);
  }
  return out.sort((a, b) => a - b);
}

// ---------------------------------------------------------------------------
// Parametric and polar curves
// ---------------------------------------------------------------------------

/**
 * Slope of the parametric curve (x(t), y(t)): dy/dx = y′(t)/x′(t), and d²y/dx² = (d/dt)(dy/dx)/x′(t).
 * `slope` is null when x′(t) is identically 0 (a vertical line).
 */
export function parametricSlope(xt: Expr, yt: Expr, v = 't'): { dxdt: Expr; dydt: Expr; slope: Expr | null; text: string; d2: Expr | null; d2Text: string; steps: string[] } {
  const dx = derivativeExpr(xt, v);
  const dy = derivativeExpr(yt, v);
  const steps = [`dx/d${v} = ${formatExpr(dx)}`, `dy/d${v} = ${formatExpr(dy)}`];
  if (isZero(dx)) { steps.push(`dx/d${v} is identically 0, so the curve is vertical and dy/dx is undefined.`); return { dxdt: dx, dydt: dy, slope: null, text: 'undefined', d2: null, d2Text: 'undefined', steps }; }
  const slope = simplify(mul(dy, inv(dx)));
  const text = formatExpr(slope);
  steps.push(`dy/dx = (dy/d${v})/(dx/d${v}) = ${text}`);
  const d2 = simplify(mul(derivativeExpr(slope, v), inv(dx)));
  const d2Text = formatExpr(d2);
  steps.push(`d²y/dx² = (d/d${v})(dy/dx) / (dx/d${v}) = ${d2Text}`);
  return { dxdt: dx, dydt: dy, slope, text, d2, d2Text, steps };
}

/** Arc length of (x(t), y(t)) for t in [a, b]: Simpson's rule on √(x′² + y′²) with n panels (default 400, made even). */
export function arcLengthApprox(xt: Expr, yt: Expr, a: number, b: number, n = 400, v = 't'): number {
  const dx = derivativeExpr(xt, v);
  const dy = derivativeExpr(yt, v);
  const speed = (t: number): number => Math.hypot(evalExpr(dx, { [v]: t }), evalExpr(dy, { [v]: t }));
  const m = Math.max(2, 2 * Math.ceil(Math.min(Math.max(1, Math.floor(n)), 200000) / 2));
  const h = (b - a) / m;
  let s = speed(a) + speed(b);
  for (let i = 1; i < m; i++) s += (i % 2 === 1 ? 4 : 2) * speed(a + i * h);
  return (s * h) / 3;
}

/** Area enclosed by the polar curve r(θ) for θ in [a, b]: ½∫ r² dθ by Simpson's rule (variable named `v`, default t, stands for θ). */
export function polarArea(r: Expr, a: number, b: number, n = 400, v = 't'): number {
  const sq = pw(r, num(2));
  const m = Math.max(2, 2 * Math.ceil(Math.min(Math.max(1, Math.floor(n)), 200000) / 2));
  const h = (b - a) / m;
  const f = (t: number): number => evalExpr(sq, { [v]: t });
  let s = f(a) + f(b);
  for (let i = 1; i < m; i++) s += (i % 2 === 1 ? 4 : 2) * f(a + i * h);
  return ((s * h) / 3) / 2;
}
