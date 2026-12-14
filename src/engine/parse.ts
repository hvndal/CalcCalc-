// Tokenizer + Pratt parser that evaluates while parsing (no AST: long chains stay iterative).
import { Rat } from './rat';
import { EN } from './numberSyntax';
import type { NumberSyntax } from './numberSyntax';
import type { CalcErrorCode, CalcResult, Value } from './value';
import { digitsToRat, isSpaceChar, normalizeDigits, scanNumber, UNICODE_FRACTIONS } from './format';
import {
  CalcError, isCalcError, workOf, absV, add, approxV, cbrtV, div, expV, factorial, gcdV, intV, inverseTrigV, lcmV,
  lnV, log10V, maxV, minV, MAX_EXP, mod, mul, neg, piV, pow, roundingV, sqrtV, sub, trigV,
} from './ops';

export interface CalcOptions { syntax?: NumberSyntax; angle?: 'deg' | 'rad' }

/**
 * One reduction of the evaluator, reported in evaluation (post-)order with the value it produced; explain.ts rebuilds
 * the expression tree from these. `pos`/`end` index the input. Observation only: a tracer never changes a result.
 */
export type TraceEvent =
  | { t: 'num'; pos: number; end: number; v: Value }
  | { t: 'const'; name: 'pi' | 'e'; v: Value }
  | { t: 'group'; v: Value }
  | { t: 'unary'; op: '-' | '+' | 'sqrt'; v: Value }
  | { t: 'postfix'; op: '!' | '%'; v: Value }
  | { t: 'binary'; op: BinOp; pos: number; implicit: boolean; pct: boolean; v: Value } // pct: "a + b%" / "a - b%"
  | { t: 'call'; name: string; argc: number; v: Value };
export type Trace = (e: TraceEvent) => void;
type BinOp = '+' | '-' | '*' | '/' | '^' | 'mod';

const MAX_INPUT = 10_000;
const MAX_DEPTH = 200;
const WORK_BUDGET = 1e10; // sum of squared bit sizes of fraction results; keeps adversarial input to a few seconds

type Tok =
  | { t: 'num'; v: Rat; pos: number; err?: CalcErrorCode }
  | { t: 'op'; op: '+' | '-' | '*' | '/' | '^'; pos: number }
  | { t: 'ident'; name: string; pos: number }
  | { t: 'lp' | 'rp' | 'comma' | 'fact' | 'pct' | 'sqrt' | 'pi' | 'eof'; pos: number };

const MIXED = /(\d+)[   ]+([1-9]\d*)[\/⁄](\d+)/y;
/** Scientific-notation exponent glued to a number: "1e3" is 1000. Unsigned only: "2e" and "2e-3" stay 2·e. */
const EXP_SUFFIX = /[eE]\d+/y;
const isLetter = (c: string) => (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z');
const isDigitCh = (c: string | undefined) => c !== undefined && c >= '0' && c <= '9';
const CONSTS = new Set(['pi', 'e']);

const endsOperand = (t: Tok | undefined): boolean =>
  t !== undefined && (t.t === 'num' || t.t === 'rp' || t.t === 'pi' || t.t === 'fact' || t.t === 'pct' || (t.t === 'ident' && CONSTS.has(t.name)));

function tokenize(src: string, syn: NumberSyntax): Tok[] {
  const s = normalizeDigits(src, syn);
  const D = syn.decimal;
  const toks: Tok[] = [];
  const calls: boolean[] = []; // open parens: true when it follows a function name
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    const prev = toks[toks.length - 1];
    if (/\s/.test(c)) { i++; continue; }
    const startsNumber = isDigitCh(c) || ((c === D || c === '.') && isDigitCh(s[i + 1]));
    if (startsNumber) {
      // "1 1/2" (integer, space, integer/integer, nothing else adjacent) is one mixed number
      if (isDigitCh(c) && prev?.t !== 'num' && prev?.t !== 'sqrt' && !(prev?.t === 'op' && (prev.op === '^' || prev.op === '/'))) {
        MIXED.lastIndex = i;
        const m = MIXED.exec(s);
        if (m && !(m[2].length === 3 && m[1].length <= 3 && m[1][0] !== '0')) {
          let k = i + m[0].length;
          // An exponent glued to the denominator scales it: "1 1/2e3" is 1 + 1/2000, as "1/2e3" is 1/2000.
          EXP_SUFFIX.lastIndex = k;
          const ex = EXP_SUFFIX.exec(s);
          const exp = ex ? BigInt(ex[0].slice(1)) : 0n;
          if (ex) k += ex[0].length;
          const nx = s[k];
          if (nx !== '/' && nx !== '⁄' && nx !== '^' && !(( nx === '.' || nx === ',') && isDigitCh(s[k + 1]))) {
            const zero = /^0+$/.test(m[3]);
            const over = exp > BigInt(MAX_EXP);
            const den = Rat.of(m[3]).mul(Rat.of(10).pow(over ? 0 : Number(exp)));
            const mv = zero || over ? Rat.ZERO : Rat.of(m[1]).add(Rat.of(m[2]).div(den));
            toks.push({ t: 'num', v: mv, pos: i, err: zero ? 'divByZero' : over ? 'overflow' : undefined });
            i = k;
            continue;
          }
        }
      }
      const inCall = D === '.' && calls[calls.length - 1] === true;
      const sc = scanNumber(s, i, syn, !inCall, inCall);
      if (!sc) throw new CalcError('syntax', i);
      let v = digitsToRat(sc.int, sc.frac);
      let end = sc.end;
      let err: CalcErrorCode | undefined;
      EXP_SUFFIX.lastIndex = end;
      const ex = EXP_SUFFIX.exec(s);
      if (ex) {
        end += ex[0].length;
        const exp = BigInt(ex[0].slice(1));
        if (exp > BigInt(MAX_EXP)) { v = Rat.ZERO; err = 'overflow'; } // reported when the parser reaches it, like a divByZero
        else v = v.mul(Rat.of(10).pow(Number(exp)));
      } else if (sc.frac === '') { // "1½", "1 ½"
        let k = end;
        while (isSpaceChar(s[k])) k++;
        const uf = UNICODE_FRACTIONS[s[k]];
        if (uf) { v = v.add(Rat.of(uf[0], uf[1])); end = k + 1; }
      }
      toks.push({ t: 'num', v, pos: i, err });
      i = end;
      continue;
    }
    const uf = UNICODE_FRACTIONS[c];
    if (uf) { toks.push({ t: 'num', v: Rat.of(uf[0], uf[1]), pos: i }); i++; continue; }
    if (isLetter(c)) {
      let k = i;
      while (k < s.length && isLetter(s[k])) k++;
      const word = s.slice(i, k).toLowerCase();
      if (word === 'x') toks.push({ t: 'op', op: '*', pos: i });
      else toks.push({ t: 'ident', name: word, pos: i });
      i = k;
      continue;
    }
    i++;
    switch (c) {
      case '(': calls.push(prev?.t === 'ident' && !CONSTS.has(prev.name) && (prev.name !== 'mod' || !endsOperand(toks[toks.length - 2]))); toks.push({ t: 'lp', pos: i - 1 }); break;
      case ')': calls.pop(); toks.push({ t: 'rp', pos: i - 1 }); break;
      case ',': case ';': toks.push({ t: 'comma', pos: i - 1 }); break;
      case '+': toks.push({ t: 'op', op: '+', pos: i - 1 }); break;
      case '-': case '−': case '–': case '‒': toks.push({ t: 'op', op: '-', pos: i - 1 }); break;
      case '*': case '×': case '·': case '⋅': case '∙': toks.push({ t: 'op', op: '*', pos: i - 1 }); break;
      case '/': case '÷': case ':': case '∕': case '⁄': toks.push({ t: 'op', op: '/', pos: i - 1 }); break;
      case '^': toks.push({ t: 'op', op: '^', pos: i - 1 }); break;
      case '!': toks.push({ t: 'fact', pos: i - 1 }); break;
      case '%': toks.push({ t: 'pct', pos: i - 1 }); break;
      case '√': toks.push({ t: 'sqrt', pos: i - 1 }); break;
      case 'π': toks.push({ t: 'pi', pos: i - 1 }); break;
      default: throw new CalcError('syntax', i - 1);
    }
  }
  toks.push({ t: 'eof', pos: s.length });
  return toks;
}

interface PV { v: Value; pct: boolean }
const POISON: Value = { kind: 'approx', x: 0 };
const toIntArg = (v: Value): number => {
  if (v.kind !== 'rat' || !v.r.isInt()) throw new CalcError('domain');
  return Number(v.r.n);
};

interface Fn { min: number; max: number; f: (a: Value[], angle: 'deg' | 'rad') => Value }
const FUNCS: Record<string, Fn> = {
  sqrt: { min: 1, max: 1, f: (a) => sqrtV(a[0]) },
  cbrt: { min: 1, max: 1, f: (a) => cbrtV(a[0]) },
  abs: { min: 1, max: 1, f: (a) => absV(a[0]) },
  floor: { min: 1, max: 1, f: (a) => roundingV(a[0], 'floor') },
  ceil: { min: 1, max: 1, f: (a) => roundingV(a[0], 'ceil') },
  round: { min: 1, max: 2, f: (a) => roundingV(a[0], 'round', a.length > 1 ? toIntArg(a[1]) : 0) },
  sin: { min: 1, max: 1, f: (a, g) => trigV('sin', a[0], g) },
  cos: { min: 1, max: 1, f: (a, g) => trigV('cos', a[0], g) },
  tan: { min: 1, max: 1, f: (a, g) => trigV('tan', a[0], g) },
  asin: { min: 1, max: 1, f: (a, g) => inverseTrigV('asin', a[0], g) },
  acos: { min: 1, max: 1, f: (a, g) => inverseTrigV('acos', a[0], g) },
  atan: { min: 1, max: 1, f: (a, g) => inverseTrigV('atan', a[0], g) },
  ln: { min: 1, max: 1, f: (a) => lnV(a[0]) },
  log: { min: 1, max: 1, f: (a) => log10V(a[0]) },
  exp: { min: 1, max: 1, f: (a) => expV(a[0]) },
  gcd: { min: 1, max: 64, f: (a) => gcdV(a) },
  lcm: { min: 1, max: 64, f: (a) => lcmV(a) },
  min: { min: 1, max: 64, f: (a) => minV(a) },
  max: { min: 1, max: 64, f: (a) => maxV(a) },
  mod: { min: 2, max: 2, f: (a) => mod(a[0], a[1]) },
};

// binding powers: additive < multiplicative (incl. implicit, mod) < unary minus < power
const P_ADD = 10, P_MUL = 20, P_UNARY = 30, P_POW = 40, P_ATOM = 45;

class Parser {
  i = 0;
  depth = 0;
  err: { code: CalcErrorCode; pos?: number } | null = null;
  work = 0;
  constructor(readonly toks: Tok[], readonly angle: 'deg' | 'rad', readonly trace?: Trace) {}

  peek(): Tok { return this.toks[this.i]; }

  /** Evaluate; evaluation errors are recorded (first wins) so that a later syntax error still takes priority. */
  run(pos: number, f: () => Value): Value {
    if (this.err) return POISON;
    try {
      const v = f();
      this.work += workOf(v);
      if (this.work > WORK_BUDGET) { this.err = { code: 'overflow', pos }; return POISON; }
      return v;
    } catch (e) {
      if (isCalcError(e)) { this.err = { code: e.code, pos: e.pos ?? pos }; return POISON; }
      if (e instanceof RangeError) {
        this.err = { code: /division by zero/.test(e.message) ? 'divByZero' : 'overflow', pos };
        return POISON;
      }
      throw e;
    }
  }

  parseExpr(minPrec: number): PV {
    if (++this.depth > MAX_DEPTH) throw new CalcError('syntax', this.peek().pos);
    try {
      let left = this.parsePrefix();
      for (;;) {
        const t = this.peek();
        let prec = -1, right = false, kind: BinOp, implicit = false;
        if (t.t === 'op') {
          kind = t.op;
          prec = t.op === '+' || t.op === '-' ? P_ADD : t.op === '^' ? P_POW : P_MUL;
          right = t.op === '^';
        } else if (t.t === 'ident' && t.name === 'mod') { kind = 'mod'; prec = P_MUL; }
        else if (t.t === 'lp' || t.t === 'ident' || t.t === 'sqrt' || t.t === 'pi' || (t.t === 'num' && this.toks[this.i - 1]?.t !== 'num')) {
          kind = '*'; prec = P_MUL; implicit = true;
        } else break;
        if (prec < minPrec) break;
        if (!implicit) this.i++;
        const rhs = this.parseExpr(right ? prec : prec + 1);
        const a = left.v, b = rhs.v;
        const pos = t.pos;
        let v: Value;
        switch (kind) {
          case '+': v = this.run(pos, () => (rhs.pct ? add(a, mul(a, b)) : add(a, b))); break; // a + b% = a + a·b/100
          case '-': v = this.run(pos, () => (rhs.pct ? sub(a, mul(a, b)) : sub(a, b))); break;
          case '/': v = this.run(pos, () => div(a, b)); break;
          case 'mod': v = this.run(pos, () => mod(a, b)); break;
          case '^': v = this.run(pos, () => pow(a, b)); break;
          default: v = this.run(pos, () => mul(a, b));
        }
        this.trace?.({ t: 'binary', op: kind, pos, implicit, pct: rhs.pct && (kind === '+' || kind === '-'), v });
        left = { v, pct: false };
      }
      return left;
    } finally {
      this.depth--;
    }
  }

  parsePrefix(): PV {
    const t = this.peek();
    if (t.t === 'op' && (t.op === '-' || t.op === '+')) {
      this.i++;
      const operand = this.parseExpr(P_UNARY);
      const v = t.op === '-' ? this.run(t.pos, () => neg(operand.v)) : operand.v;
      this.trace?.({ t: 'unary', op: t.op, v });
      return { v, pct: false };
    }
    if (t.t === 'sqrt') {
      this.i++;
      const operand = this.parseExpr(P_ATOM);
      const v = this.run(t.pos, () => sqrtV(operand.v));
      this.trace?.({ t: 'unary', op: 'sqrt', v });
      return { v, pct: false };
    }
    return this.parsePostfix();
  }

  parsePostfix(): PV {
    let pv = this.parsePrimary();
    for (;;) {
      const t = this.peek();
      if (t.t === 'fact') { this.i++; const a = pv.v; pv = { v: this.run(t.pos, () => factorial(a)), pct: false }; }
      else if (t.t === 'pct') { this.i++; const a = pv.v; pv = { v: this.run(t.pos, () => div(a, intV(100))), pct: true }; }
      else return pv;
      this.trace?.({ t: 'postfix', op: t.t === 'fact' ? '!' : '%', v: pv.v });
    }
  }

  /** A literal or constant: reports it to the tracer (if any) and returns it. */
  leaf(v: Value, e: { t: 'num'; pos: number; end: number } | { t: 'const'; name: 'pi' | 'e' }): PV {
    this.trace?.({ ...e, v });
    return { v, pct: false };
  }

  expectClose(): void {
    const t = this.peek();
    if (t.t === 'rp') { this.i++; return; }
    throw new CalcError(t.t === 'eof' ? 'unbalanced' : 'syntax', t.pos);
  }

  parsePrimary(): PV {
    const t = this.peek();
    switch (t.t) {
      case 'num':
        this.i++;
        if (t.err && !this.err) this.err = { code: t.err, pos: t.pos };
        return this.leaf({ kind: 'rat', r: t.v }, { t: 'num', pos: t.pos, end: this.peek().pos });
      case 'pi': this.i++; return this.leaf(piV(Rat.ONE), { t: 'const', name: 'pi' });
      case 'lp': {
        this.i++;
        const inner = this.parseExpr(0);
        this.expectClose();
        this.trace?.({ t: 'group', v: inner.v });
        return { v: inner.v, pct: false };
      }
      case 'ident': {
        this.i++;
        const next = this.peek();
        if (next.t === 'lp' && !CONSTS.has(t.name)) {
          const fn = Object.prototype.hasOwnProperty.call(FUNCS, t.name) ? FUNCS[t.name] : undefined;
          if (!fn) throw new CalcError('unknownFunction', t.pos);
          this.i++;
          const args: Value[] = [];
          if (this.peek().t === 'rp') throw new CalcError('syntax', this.peek().pos);
          for (;;) {
            args.push(this.parseExpr(0).v);
            if (this.peek().t === 'comma') { this.i++; continue; }
            break;
          }
          this.expectClose();
          if (args.length < fn.min || args.length > fn.max) throw new CalcError('syntax', t.pos);
          const v = this.run(t.pos, () => fn.f(args, this.angle));
          this.trace?.({ t: 'call', name: t.name, argc: args.length, v });
          return { v, pct: false };
        }
        if (t.name === 'pi') return this.leaf(piV(Rat.ONE), { t: 'const', name: 'pi' });
        if (t.name === 'e') return this.leaf(approxV(Math.E), { t: 'const', name: 'e' });
        throw new CalcError('syntax', t.pos);
      }
      default:
        throw new CalcError('syntax', t.pos);
    }
  }
}

function fail(code: CalcErrorCode, pos?: number): CalcResult {
  return pos === undefined ? { ok: false, code } : { ok: false, code, pos };
}

/** `trace` (optional, used by explain.ts) observes every reduction; it must not throw. Results are identical with or without it. */
export function calculate(input: string, opts: CalcOptions = {}, trace?: Trace): CalcResult {
  try {
    if (input.length > MAX_INPUT) return fail('overflow');
    if (/^\s*$/.test(input)) return fail('empty');
    const syntax = opts.syntax ?? EN;
    const toks = tokenize(input, syntax);
    const parser = new Parser(toks, opts.angle ?? 'deg', trace);
    try {
      const pv = parser.parseExpr(0);
      const t = parser.peek();
      if (t.t !== 'eof') throw new CalcError(t.t === 'rp' ? 'unbalanced' : 'syntax', t.pos);
      if (parser.err) return fail(parser.err.code, parser.err.pos);
      return { ok: true, value: pv.v };
    } catch (e) {
      if (isCalcError(e) && e.code === 'syntax') {
        const opens = toks.filter((k) => k.t === 'lp').length, closes = toks.filter((k) => k.t === 'rp').length;
        if (opens !== closes) return fail('unbalanced', e.pos);
      }
      throw e;
    }
  } catch (e) {
    if (isCalcError(e)) return fail(e.code, e.pos);
    if (e instanceof RangeError) return fail(/call stack/i.test(e.message) ? 'syntax' : 'overflow');
    return fail('syntax');
  }
}
