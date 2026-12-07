/**
 * Order-of-operations breakdown ("show precedence": why 1 + 2 × 3 = 7), as data. No prose: the UI looks up its
 * own text by `rule` / `op`.
 *
 * Implementation choice: option (a), a trace callback on the real evaluator. `calculate()` in parse.ts takes an
 * optional observer that is told every reduction (literal, bracket, unary, postfix, binary, call) in evaluation
 * order together with the value the evaluator itself produced. explain() runs `calculate()` once with that observer,
 * rebuilds the expression tree from the events and then only decides (1) the order in which to SHOW the reductions
 * and (2) how to draw each line. It never tokenises, parses or computes anything itself, so:
 *   - the final value is `calculate()`'s value, and every step result is one of its intermediate values;
 *   - errors are `calculate()`'s errors (same code and position), and its guards (input length, depth, work
 *     budget, overflow caps) apply unchanged.
 *
 * Shown order (school order, not the evaluator's left-to-right order): the leftmost innermost bracket pair or
 * function call first; inside a bracket-free stretch by rank (postfix ! % and √, then ^, then unary minus, then
 * × ÷ mod, then + −), leftmost first among the operations that are ready.
 *
 * Lines are redrawn from the tree in one normal form: `1 + 2 × 3`, `2^3`, `7 mod 3`, `sqrt(16)`, `√16`, `5!`,
 * `10%`; binary minus is U+2212, a sign is whatever formatValue().plain writes ("-"). Every line can be typed back
 * into the calculator and gives the same value. Values are formatValue(...).plain in the given NumberSyntax and
 * stay exact. A substituted value keeps brackets wherever dropping them would change the meaning: `(-2)^2`,
 * `3 ÷ (1/2)`, `(1/20)%`.
 *
 * Decisions (see also the tests):
 *   - `a + b%` / `a − b%` is ONE step (op 'percent', rule 'plus-minus'): b% alone would read as b/100, which is
 *     not what the calculator adds. A `%` anywhere else is its own step (rule 'percent').
 *   - rule 'brackets' marks the step that finishes a bracket pair; `op` still names the operation done. Earlier
 *     steps inside the same brackets carry their own rule and `depth` > 0.
 *   - implicit multiplication is drawn with an explicit × in every line (op 'implicit-multiply').
 *   - `a/b` typed with a slash between two whole numbers is a fraction, not a step, unless it divides evenly
 *     (`1/3 + 1/6` is one step; `6/2` and anything typed with ÷ or : is a divide step).
 *   - unary minus in front of a plain value is part of the number (`-2^2` → exponent → `-4`); it is a step of its
 *     own (rule 'unary', op 'negate') only when it changes the line: `-(-3)` → `3`.
 *   - `n!`, `√x`, named functions and infix `mod` are op 'function' (mod ranks with × ÷).
 *   - number literals are redrawn canonically: `1.50` → `1.5`, `1,234` (en) → `1234`, `1½` → `1 1/2`.
 */
import { calculate } from './parse';
import type { CalcOptions, TraceEvent } from './parse';
import { EN } from './numberSyntax';
import type { NumberSyntax } from './numberSyntax';
import type { CalcErrorCode, Value } from './value';
import { formatValue, UNICODE_FRACTIONS } from './format';

/** Why a step comes when it does: the rank of the operation. 'left-to-right' is only ever the value of `tie`. */
export type StepRule = 'brackets' | 'function' | 'percent' | 'power' | 'unary' | 'times-divide' | 'plus-minus' | 'left-to-right';
export const STEP_RULES: readonly StepRule[] = Object.freeze(['brackets', 'function', 'percent', 'power', 'unary', 'times-divide', 'plus-minus', 'left-to-right']);

/** What the step does. */
export type StepOp = 'exponent' | 'multiply' | 'divide' | 'add' | 'subtract' | 'percent' | 'function' | 'negate' | 'implicit-multiply';
export const STEP_OPS: readonly StepOp[] = Object.freeze(['exponent', 'multiply', 'divide', 'add', 'subtract', 'percent', 'function', 'negate', 'implicit-multiply']);

export interface ExplainStep {
  /** Stable id of the reason this step is done now. */
  rule: StepRule;
  /** Set when another operation of the same rank waits further right in the same bracket level. */
  tie?: 'left-to-right';
  op: StepOp;
  /** The whole line before the step. */
  before: string;
  /** The part of `before` being worked on: before.slice(start, end). For 'brackets' it includes the brackets. */
  focus: { start: number; end: number };
  /** The sub-expression being done, e.g. "2 × 3" (for 'brackets': without the brackets). */
  operation: string;
  /** formatValue(value, syntax).plain */
  result: string;
  /** The whole line after the step; equals the next step's `before`. */
  after: string;
  value: Value;
  /** How many bracket pairs (grouping or function call) enclose the operation; 0 at the top level. */
  depth: number;
}

export type ExplainResult =
  | { ok: true; steps: ExplainStep[]; value: Value; truncated: boolean }
  | { ok: false; code: CalcErrorCode; pos?: number };

export const MAX_EXPLAIN_STEPS = 200;

// ---------- tree (flat, in the evaluator's post-order, so a subtree is the block [first, index]) ----------

type Kind = 'val' | 'group' | 'neg' | 'pos' | 'sqrt' | 'fact' | 'pct' | 'bin' | 'call';
/** How a value's text behaves next to operators: a plain number; "√2"; text with its own operators ("1/2", "2π", "1 1/2"); "1e+21". */
type Shape = 'atom' | 'root' | 'compound' | 'sci';

interface Node {
  k: Kind;
  v: Value; // the evaluator's value of this sub-expression
  kids: number[];
  parent: number;
  first: number;
  dead: boolean; // swallowed by an ancestor that has become a value
  text: string; // 'val' only
  shape: Shape;
  negative: boolean;
  whole: boolean; // a whole-number literal (possibly signed), for the slash-fraction rule
  op: string; // 'bin': + - * / ^ mod; 'call': function name
  implicit: boolean;
  pct: boolean; // 'bin': a ± b%
}

const mapDigits = (s: string, syn: NumberSyntax): string => (syn.digits[1] === '1' ? s : s.replace(/[0-9]/g, (d) => syn.digits[d.charCodeAt(0) - 48]));
const plain = (v: Value, syn: NumberSyntax): string => formatValue(v, syn).plain;
const isZero = (v: Value): boolean => (v.kind === 'rat' ? v.r.n === 0n : v.kind === 'approx' ? v.x === 0 : false);

function shapeOf(v: Value, text: string): Shape {
  switch (v.kind) {
    case 'rat': return v.r.isInt() ? 'atom' : 'compound';
    case 'surd': return v.coef.abs().n === 1n && v.coef.d === 1n ? 'root' : 'compound';
    case 'pi': return v.coef.abs().n === 1n && v.coef.d === 1n ? 'atom' : 'compound';
    case 'approx': return text.includes('e') ? 'sci' : 'atom';
  }
}

const FRACTION_GLYPHS = Object.keys(UNICODE_FRACTIONS);

/** A literal as the calculator read it, in canonical form: "1.5", "1234", "1 1/2", "3/4". */
function literalText(v: Value, source: string, syn: NumberSyntax): string {
  if (v.kind !== 'rat') return plain(v, syn);
  if (source.includes('/') || FRACTION_GLYPHS.some((g) => source.includes(g))) return formatValue(v, syn, { mixed: true }).plain;
  // typed as a whole number or a decimal: the denominator is 2^a·5^b
  let d = v.r.d, twos = 0, fives = 0;
  while (d % 2n === 0n) { d /= 2n; twos++; }
  while (d % 5n === 0n) { d /= 5n; fives++; }
  if (d !== 1n || v.r.n < 0n) return plain(v, syn);
  const places = Math.max(twos, fives);
  const digits = ((v.r.n * 10n ** BigInt(places)) / v.r.d).toString().padStart(places + 1, '0');
  const int = digits.slice(0, digits.length - places), frac = digits.slice(digits.length - places);
  return mapDigits(int, syn) + (frac ? syn.decimal + mapDigits(frac, syn) : '');
}

class Tree {
  readonly nodes: Node[] = [];
  root = -1;
  constructor(readonly syn: NumberSyntax) {}

  private add(k: Kind, v: Value, kids: number[], extra: Partial<Node> = {}): number {
    const i = this.nodes.length;
    for (const c of kids) this.nodes[c].parent = i;
    this.nodes.push({
      k, v, kids, parent: -1, first: kids.length ? this.nodes[kids[0]].first : i, dead: false,
      text: '', shape: 'atom', negative: false, whole: false, op: '', implicit: false, pct: false, ...extra,
    });
    return i;
  }

  /** Turn node i into a value leaf and swallow everything below it. */
  private settle(i: number, text: string, shape: Shape, negative: boolean, whole = false): void {
    const n = this.nodes[i];
    const todo = [...n.kids];
    while (todo.length) {
      const c = this.nodes[todo.pop() as number];
      if (c.dead) continue;
      c.dead = true;
      if (c.k !== 'val') todo.push(...c.kids);
    }
    n.k = 'val'; n.text = text; n.shape = shape; n.negative = negative; n.whole = whole;
  }

  /**
   * Brackets around a value, a sign in front of a positive value, a unary plus and a root that stays a root
   * (√2) are not steps, because the line would not change: fold them.
   */
  private fold(i: number): boolean {
    const n = this.nodes[i];
    if (n.k !== 'group' && n.k !== 'neg' && n.k !== 'pos' && n.k !== 'sqrt') return false;
    const c = this.nodes[n.kids[0]];
    if (c.k !== 'val') return false;
    if (n.k === 'sqrt') {
      const text = plain(n.v, this.syn);
      if (text !== '√' + c.text) return false;
      this.settle(i, text, shapeOf(n.v, text), false);
    } else if (n.k === 'neg') {
      if (c.negative || isZero(c.v)) return false; // -(-3) and -0 change the line: a real step
      this.settle(i, '-' + c.text, c.shape, true, c.whole);
    } else this.settle(i, c.text, c.shape, c.negative, n.k === 'pos' && c.whole);
    return true;
  }

  build(events: readonly TraceEvent[], input: string): void {
    const stack: number[] = [];
    const pop = (): number => {
      const i = stack.pop();
      if (i === undefined) throw new Error('explain: unbalanced trace');
      return i;
    };
    for (const e of events) {
      let i: number;
      switch (e.t) {
        case 'num': {
          const text = literalText(e.v, input.slice(e.pos, e.end), this.syn);
          const shape: Shape = /[/ ]/.test(text) ? 'compound' : 'atom';
          i = this.add('val', e.v, [], { text, shape, whole: shape === 'atom' && e.v.kind === 'rat' && e.v.r.isInt() });
          break;
        }
        case 'const': i = this.add('val', e.v, [], { text: e.name === 'pi' ? 'π' : 'e' }); break;
        case 'group': i = this.add('group', e.v, [pop()]); this.fold(i); break;
        case 'unary': i = this.add(e.op === '-' ? 'neg' : e.op === '+' ? 'pos' : 'sqrt', e.v, [pop()]); this.fold(i); break;
        case 'postfix': i = this.add(e.op === '!' ? 'fact' : 'pct', e.v, [pop()]); break;
        case 'binary': {
          const r = pop(), l = pop();
          i = this.add('bin', e.v, [l, r], { op: e.op, implicit: e.implicit, pct: e.pct });
          const L = this.nodes[l], R = this.nodes[r];
          const slash = input[e.pos] === '/' || input[e.pos] === '∕';
          if (e.op === '/' && slash && L.k === 'val' && R.k === 'val' && L.whole && R.whole && !R.negative && e.v.kind === 'rat' && !e.v.r.isInt()) {
            this.settle(i, `${L.text}/${R.text}`, 'compound', L.negative); // "3/4" as typed: a fraction, not a division step
          }
          break;
        }
        case 'call': {
          const kids: number[] = [];
          for (let k = 0; k < e.argc; k++) kids.unshift(pop());
          i = this.add('call', e.v, kids, { op: e.name });
          break;
        }
      }
      stack.push(i);
    }
    if (stack.length !== 1) throw new Error('explain: unbalanced trace');
    this.root = stack[0];
  }

  // ----- choosing the next step -----

  private cursor = 0; // every bracket pair / call before this index is done

  private ready(i: number): boolean {
    const n = this.nodes[i], N = this.nodes;
    switch (n.k) {
      case 'fact': case 'sqrt': case 'neg': return N[n.kids[0]].k === 'val';
      case 'pct': {
        const p = n.parent < 0 ? null : N[n.parent];
        return N[n.kids[0]].k === 'val' && !(p !== null && p.k === 'bin' && p.pct && p.kids[1] === i);
      }
      case 'bin': {
        const l = N[n.kids[0]], r = N[n.kids[1]];
        return l.k === 'val' && (n.pct ? r.k === 'pct' && N[r.kids[0]].k === 'val' : r.k === 'val');
      }
      default: return false;
    }
  }

  rule(i: number): Exclude<StepRule, 'brackets' | 'left-to-right'> {
    const n = this.nodes[i];
    switch (n.k) {
      case 'neg': return 'unary';
      case 'pct': return 'percent';
      case 'bin': return n.op === '^' ? 'power' : n.op === '+' || n.op === '-' ? 'plus-minus' : 'times-divide';
      default: return 'function';
    }
  }

  opOf(i: number): StepOp {
    const n = this.nodes[i];
    switch (n.k) {
      case 'neg': return 'negate';
      case 'pct': return 'percent';
      case 'bin':
        if (n.pct) return 'percent';
        if (n.implicit) return 'implicit-multiply';
        return n.op === '^' ? 'exponent' : n.op === '*' ? 'multiply' : n.op === '/' ? 'divide' : n.op === '+' ? 'add' : n.op === '-' ? 'subtract' : 'function';
      default: return 'function';
    }
  }

  private static readonly RANK: Record<string, number> = { function: 5, percent: 5, power: 4, unary: 3, 'times-divide': 2, 'plus-minus': 1 };

  /** Index of the operation to show next, or -1 when the whole line is a value. `scope` receives the bracket-free block it was chosen from. */
  next(scope: { from: number; to: number }): number {
    const N = this.nodes;
    if (N[this.root].k === 'val') return -1;
    while (this.cursor < N.length && (N[this.cursor].dead || (N[this.cursor].k !== 'group' && N[this.cursor].k !== 'call'))) this.cursor++;
    // the first open bracket pair / call in post-order has no other one inside it and is the leftmost such
    let top = this.root;
    if (this.cursor < N.length) {
      const x = N[this.cursor];
      const open = x.kids.find((c) => N[c].k !== 'val');
      if (open === undefined) { scope.from = scope.to = this.cursor; return this.cursor; } // a call with all its arguments known
      top = open;
    }
    scope.from = N[top].first; scope.to = top;
    let best = -1, bestRank = 0;
    for (let i = scope.from; i <= scope.to; i++) {
      if (N[i].dead || N[i].k === 'val' || !this.ready(i)) continue;
      const rank = Tree.RANK[this.rule(i)];
      if (rank > bestRank) { best = i; bestRank = rank; }
    }
    if (best < 0) throw new Error('explain: nothing ready');
    return best;
  }

  /** Does another operation of the same rank wait further right in the same bracket-free block? */
  tied(i: number, scope: { from: number; to: number }): boolean {
    const N = this.nodes, rule = this.rule(i);
    for (let j = i + 1; j <= scope.to; j++) {
      const o = N[j];
      if (o.dead || o.k === 'val' || o.k === 'group' || o.k === 'call' || o.k === 'pos' || this.rule(j) !== rule) continue;
      if (o.k === 'pct' && o.parent >= 0 && N[o.parent].pct && N[o.parent].kids[1] === j) continue; // part of an "a ± b%" step
      if (o.first > i) return true; // a separate sub-expression to the right
      // an ancestor: its operator is to the right when i sits in its left operand (or it is a postfix)
      if (o.k === 'fact' || o.k === 'pct') return true;
      if (o.k === 'bin' && N[o.kids[0]].first <= i && i <= o.kids[0]) return true;
    }
    return false;
  }

  /** The outermost bracket pair that node i is the whole content of, or -1. */
  enclosing(i: number): number {
    let g = -1;
    for (let p = this.nodes[i].parent; p >= 0 && this.nodes[p].k === 'group'; p = this.nodes[p].parent) g = p;
    return g;
  }

  depth(i: number): number {
    let d = 0;
    for (let p = this.nodes[i].parent; p >= 0; p = this.nodes[p].parent) if (this.nodes[p].k === 'group' || this.nodes[p].k === 'call') d++;
    return d;
  }

  /** Replace node i by its value, then fold the brackets and signs that now wrap a plain value. */
  apply(i: number): void {
    const n = this.nodes[i];
    const text = plain(n.v, this.syn);
    this.settle(i, text, shapeOf(n.v, text), text.startsWith('-'));
    for (let p = n.parent; p >= 0 && this.fold(p); p = this.nodes[p].parent);
  }

  // ----- drawing a line -----

  /** The whole line; `a` and `b` (node indices or -1) get their [start, end) offsets reported. */
  render(a = -1, b = -1): { text: string; a: [number, number]; b: [number, number] } {
    const N = this.nodes;
    const out: string[] = [];
    let len = 0;
    const span = { a: [0, 0] as [number, number], b: [0, 0] as [number, number] };
    type Ctx = 'top' | 'addL' | 'addR' | 'mulL' | 'mulR' | 'divR' | 'tight' | 'post';
    type Item = string | { n: number; ctx: Ctx; start: boolean } | { end: 'a' | 'b' };
    const stack: Item[] = [{ n: this.root, ctx: 'top', start: true }];
    const sep = this.syn.decimal === ',' ? '; ' : ', ';
    while (stack.length) {
      const it = stack.pop() as Item;
      if (typeof it === 'string') { out.push(it); len += it.length; continue; }
      if ('end' in it) { span[it.end][1] = len; continue; }
      const n = N[it.n];
      // pushed in reverse: the stack pops the leftmost part first
      if (it.n === a) { span.a[0] = len; stack.push({ end: 'a' }); }
      if (it.n === b) { span.b[0] = len; stack.push({ end: 'b' }); }
      const kid = (k: number, ctx: Ctx, start = false): Item => ({ n: n.kids[k], ctx, start });
      switch (n.k) {
        case 'val': {
          let wrap: boolean;
          if (it.ctx === 'top') wrap = false;
          else if (n.negative) wrap = !(it.start && (it.ctx === 'addL' || it.ctx === 'mulL'));
          else if (n.shape === 'atom') wrap = false;
          else if (n.shape === 'root') wrap = it.ctx === 'post';
          else if (n.shape === 'sci') wrap = true;
          else wrap = it.ctx === 'divR' || it.ctx === 'tight' || it.ctx === 'post';
          stack.push(wrap ? `(${n.text})` : n.text);
          break;
        }
        case 'group': stack.push(')', kid(0, 'top', true), '('); break;
        case 'neg': stack.push(kid(0, 'tight'), '-'); break;
        case 'pos': stack.push(kid(0, 'tight'), '+'); break;
        case 'sqrt': stack.push(kid(0, 'tight'), '√'); break;
        case 'fact': stack.push('!', kid(0, 'post')); break;
        case 'pct': stack.push('%', kid(0, 'post')); break;
        case 'call':
          stack.push(')');
          for (let k = n.kids.length - 1; k >= 0; k--) { stack.push(kid(k, 'top', true)); if (k > 0) stack.push(sep); }
          stack.push(`${n.op}(`);
          break;
        case 'bin':
          switch (n.op) {
            case '+': stack.push(kid(1, 'addR'), ' + ', kid(0, 'addL', it.start)); break;
            case '-': stack.push(kid(1, 'addR'), ' − ', kid(0, 'addL', it.start)); break;
            case '*': stack.push(kid(1, 'mulR'), ' × ', kid(0, 'mulL', it.start)); break;
            case '/': stack.push(kid(1, 'divR'), ' ÷ ', kid(0, 'mulL', it.start)); break;
            case 'mod': stack.push(kid(1, 'divR'), ' mod ', kid(0, 'mulL', it.start)); break;
            default: stack.push(kid(1, 'tight'), '^', kid(0, 'tight'));
          }
          break;
      }
    }
    return { text: out.join(''), a: span.a, b: span.b };
  }
}

function steps(events: readonly TraceEvent[], input: string, syn: NumberSyntax): { steps: ExplainStep[]; truncated: boolean } {
  const tree = new Tree(syn);
  tree.build(events, input);
  const out: ExplainStep[] = [];
  const scope = { from: 0, to: 0 };
  let last: ExplainStep | null = null;
  for (;;) {
    const i = tree.next(scope);
    if (i < 0 || out.length >= MAX_EXPLAIN_STEPS) {
      if (last) last.after = tree.render().text;
      return { steps: out, truncated: i >= 0 };
    }
    const group = tree.enclosing(i);
    const line = tree.render(group >= 0 ? group : i, i);
    if (last) last.after = line.text;
    const rule = tree.rule(i);
    const value = tree.nodes[i].v;
    last = {
      rule: group >= 0 ? 'brackets' : rule,
      op: tree.opOf(i),
      before: line.text,
      focus: { start: line.a[0], end: line.a[1] },
      operation: line.text.slice(line.b[0], line.b[1]),
      result: plain(value, syn),
      after: '',
      value,
      depth: tree.depth(i),
    };
    if (group < 0 && tree.tied(i, scope)) last.tie = 'left-to-right';
    out.push(last);
    tree.apply(i);
  }
}

/**
 * The steps that take `input` to its value, in school order. Agrees with calculate() by construction (see the
 * header). A lone number, or a line with nothing to do, gives no steps. Never throws.
 */
export function explain(input: string, opts: CalcOptions = {}): ExplainResult {
  const events: TraceEvent[] = [];
  const res = calculate(input, opts, (e) => { events.push(e); });
  if (!res.ok) return res.pos === undefined ? { ok: false, code: res.code } : { ok: false, code: res.code, pos: res.pos };
  try {
    return { ok: true, value: res.value, ...steps(events, input, opts.syntax ?? EN) };
  } catch {
    return { ok: true, value: res.value, steps: [], truncated: true }; // the value is still right; only the breakdown is missing
  }
}
