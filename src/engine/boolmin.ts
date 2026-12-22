/**
 * Boolean minimisation and the tools around it, on top of the propositional engine in logic.ts.
 *
 * Same input as logic.ts (a Formula from parseFormula, so the same symbols and keyboard spellings), and the
 * same notation out: anything printed through formatFormula uses ¬ ∧ ∨ → ↔. The one deliberate exception is
 * the circuit-style `text` of a minimised form, written the way a Karnaugh-map course does: "a·b + ¬c"
 * (· = and, + = or) for a sum of products and "(a + ¬c)·b" for a product of sums. Letters keep the case they
 * have in the Formula (a to z).
 *
 * Row numbers ("minterms") use the first letter as the most significant bit and true = 1, so with the letters
 * a, b, c the row a=1, b=0, c=1 is minterm 5. That is NOT the row order of truthTable (all true first).
 *
 * No prose: ids (laws, step kinds) are kebab-case words the UI looks up; `steps` hold symbols only.
 * Results are plain data. Everything works for at most MAX_LETTERS letters (64 rows); the one-formula tools
 * throw a RangeError beyond that, the two-formula tools (findLaw, entails) return null like checkArgument.
 */
import {
  cases, checkArgument, equalFormula, evaluate, formatFormula, lettersOf, parseFormula, MAX_LETTERS,
  type ArgumentRow, type Env, type Formula, type FormulaKind,
} from './logic';

// ---------------------------------------------------------------------------------------------
// rows

const popcount = (n: number): number => { let c = 0; for (let x = n; x > 0; x >>= 1) c += x & 1; return c; };

/** The letters a row-number tool will use: those given (or a to z), plus any letter of f that was left out. */
function resolveLetters(f: Formula, given?: readonly string[]): string[] {
  const own = lettersOf([f]);
  const out = given ? [...new Set(given)] : own;
  if (given) for (const l of own) if (!out.includes(l)) out.push(l);
  if (out.length > MAX_LETTERS) throw new RangeError(`at most ${MAX_LETTERS} letters`);
  return out;
}

/** The case a row number stands for: the first letter is the highest bit, 1 = true. */
function envOf(letters: readonly string[], row: number): Env {
  const n = letters.length;
  const env: Record<string, boolean> = {};
  letters.forEach((name, j) => { env[name] = ((row >> (n - 1 - j)) & 1) === 1; });
  return env;
}

/** f's value in every row, by row number. */
const vector = (f: Formula, letters: readonly string[]): boolean[] =>
  Array.from({ length: 2 ** letters.length }, (_, m) => evaluate(f, envOf(letters, m)));

const kindOf = (trueRows: number, total: number): FormulaKind => (trueRows === total ? 'always' : trueRows === 0 ? 'never' : 'sometimes');

/** Row numbers where f is true, ascending. Letters: those given (first = highest bit) or a to z. */
export function minterms(f: Formula, letters?: readonly string[]): number[] {
  const v = vector(f, resolveLetters(f, letters));
  return v.flatMap((x, m) => (x ? [m] : []));
}

/** Row numbers where f is false, ascending. */
export function maxterms(f: Formula, letters?: readonly string[]): number[] {
  const v = vector(f, resolveLetters(f, letters));
  return v.flatMap((x, m) => (x ? [] : [m]));
}

const bitString = (m: number, n: number): string => Array.from({ length: n }, (_, j) => String((m >> (n - 1 - j)) & 1)).join('');

// ---------------------------------------------------------------------------------------------
// Quine-McCluskey

/** A cube: `dash` marks the letters that do not matter, `value` the others (dash bits are 0 in value). */
interface Cube { value: number; dash: number }

const patternOf = (c: Cube, n: number): string =>
  Array.from({ length: n }, (_, j) => {
    const bit = n - 1 - j;
    return (c.dash >> bit) & 1 ? '-' : String((c.value >> bit) & 1);
  }).join('');

const coverOf = (c: Cube, n: number): number[] => {
  const out: number[] = [];
  for (let m = 0; m < 2 ** n; m += 1) if ((m & ~c.dash) === c.value) out.push(m);
  return out;
};

const RANK: Record<string, number> = { '1': 0, '-': 1, '0': 2 };
const RANK_FLIPPED: Record<string, number> = { '0': 0, '-': 1, '1': 2 };
/**
 * 1 before - before 0, letter by letter: the order a person writes terms in (ab + ac + bc, a¬b + ¬ab).
 * For clauses (`flipped`) it is 0 before - before 1: (a + b)·(a + c)·(b + c).
 */
const comparePattern = (a: string, b: string, flipped = false): number => {
  const rank = flipped ? RANK_FLIPPED : RANK;
  for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) return rank[a[i]] - rank[b[i]];
  return 0;
};

export interface QmImplicant {
  /** One character per letter: 1, 0, or - (does not matter). */
  pattern: string;
  /** The row numbers it stands for. */
  covers: number[];
  /** It was merged into a bigger one in the next pass (so it is not a prime implicant). */
  used: boolean;
}
export interface QmGroup { ones: number; implicants: QmImplicant[] }
export interface QmMerge { a: string; b: string; to: string }
/** One pass of the table: implicants grouped by their number of ones, and the pairs merged into the next pass. */
export interface QmPass { level: number; groups: QmGroup[]; merges: QmMerge[] }

export interface PrimeImplicant {
  /** For a sum of products: 1 = the letter, 0 = ¬letter. For a product of sums (clauses): 1 = ¬letter, 0 = the letter. */
  pattern: string;
  covers: number[];
  /** "a·¬c" (a term) or "a + ¬c" (a clause); "1" / "0" when nothing is left (all dashes). */
  text: string;
}

export type MinStepId = 'rows' | 'primes' | 'essential' | 'cover' | 'result';
export interface MinStep { id: MinStepId; text: string }

interface QmBase {
  letters: string[];
  minterms: number[];
  maxterms: number[];
  /** The Quine-McCluskey table, pass by pass. Empty when there is nothing to cover. */
  groups: QmPass[];
  /** Sorted the way the terms are written: 1 before - before 0 (clauses of a product of sums: 0 before - before 1). */
  primeImplicants: PrimeImplicant[];
  /** Indices into primeImplicants: the ones that alone cover some row. */
  essential: number[];
  /** Indices into primeImplicants: the cover that was picked (fewest terms, then fewest letters). */
  chosen: number[];
  kind: FormulaKind;
  /** "a·b + ¬c" (sum of products) or "(a + ¬c)·b" (product of sums); "1" always true, "0" never. */
  text: string;
  steps: MinStep[];
}
export interface MinimizeResult extends QmBase {
  form: 'sop';
  /** The minimal sum of products as a Formula (∧ inside ∨). null when f is always true or never true. */
  sop: Formula | null;
}
export interface MinimizeProductResult extends QmBase {
  form: 'pos';
  /** The minimal product of sums as a Formula (∨ inside ∧). null when f is always true or never true. */
  pos: Formula | null;
}

function runQm(target: readonly number[], n: number, flipped: boolean): { passes: QmPass[]; primes: Cube[] } {
  const passes: QmPass[] = [];
  const primes: Cube[] = [];
  const keyOf = (c: Cube) => c.dash * 64 + c.value;
  let level: Cube[] = target.map((m) => ({ value: m, dash: 0 }));
  let depth = 0;
  while (level.length > 0) {
    level.sort((x, y) => popcount(x.value) - popcount(y.value) || x.dash - y.dash || x.value - y.value);
    const used = new Set<number>();
    const next = new Map<number, Cube>();
    const merges: QmMerge[] = [];
    for (const x of level) {
      for (const y of level) {
        if (x.dash !== y.dash || popcount(y.value) !== popcount(x.value) + 1) continue;
        const diff = x.value ^ y.value;
        if (popcount(diff) !== 1) continue;
        const merged: Cube = { dash: x.dash | diff, value: x.value & ~diff };
        used.add(keyOf(x));
        used.add(keyOf(y));
        next.set(keyOf(merged), merged);
        merges.push({ a: patternOf(x, n), b: patternOf(y, n), to: patternOf(merged, n) });
      }
    }
    const groups = new Map<number, QmImplicant[]>();
    for (const c of level) {
      const ones = popcount(c.value);
      const list = groups.get(ones) ?? [];
      list.push({ pattern: patternOf(c, n), covers: coverOf(c, n), used: used.has(keyOf(c)) });
      groups.set(ones, list);
    }
    passes.push({
      level: depth,
      groups: [...groups.entries()].sort((x, y) => x[0] - y[0]).map(([ones, implicants]) => ({
        ones,
        implicants: implicants.sort((x, y) => x.covers[0] - y.covers[0] || comparePattern(x.pattern, y.pattern, flipped)),
      })),
      merges,
    });
    for (const c of level) if (!used.has(keyOf(c))) primes.push(c);
    level = [...next.values()];
    depth += 1;
  }
  primes.sort((x, y) => comparePattern(patternOf(x, n), patternOf(y, n), flipped));
  return { passes, primes };
}

/**
 * Essential primes first, then an exact branch-and-bound over the rest: fewest terms, then fewest letters.
 * Ties go to the first cover found, which is deterministic (candidates are tried by letters, then pattern order).
 */
function chooseCover(primes: readonly Cube[], target: readonly number[], n: number): { essential: number[]; chosen: number[] } {
  const pos = new Map(target.map((m, i) => [m, i] as const));
  const masks = primes.map((c) => coverOf(c, n).reduce((acc, m) => acc | (1n << BigInt(pos.get(m) ?? 0)), 0n));
  const lits = primes.map((c) => n - popcount(c.dash));
  const has = (mask: bigint, t: number) => ((mask >> BigInt(t)) & 1n) === 1n;
  const essential = new Set<number>();
  for (let t = 0; t < target.length; t += 1) {
    const who = masks.flatMap((m, p) => (has(m, t) ? [p] : []));
    if (who.length === 1) essential.add(who[0]);
  }
  let covered = 0n;
  essential.forEach((p) => { covered |= masks[p]; });
  const full = (1n << BigInt(target.length)) - 1n;
  const candidates = masks.flatMap((m, p) => (!essential.has(p) && (m & ~covered) !== 0n ? [p] : []));

  const state: { best: { picks: number[]; lits: number } | null } = { best: null };
  const dfs = (remaining: bigint, picks: number[], litSum: number): void => {
    if (remaining === 0n) {
      const b = state.best;
      if (!b || picks.length < b.picks.length || (picks.length === b.picks.length && litSum < b.lits)) state.best = { picks: [...picks], lits: litSum };
      return;
    }
    const b = state.best;
    if (b && (picks.length + 1 > b.picks.length || (picks.length + 1 === b.picks.length && litSum >= b.lits))) return;
    // branch on the row that the fewest candidates can cover
    let pick: number[] | null = null;
    for (let t = 0; t < target.length; t += 1) {
      if (!has(remaining, t)) continue;
      const who = candidates.filter((p) => has(masks[p], t));
      if (!pick || who.length < pick.length) pick = who;
    }
    for (const p of (pick ?? []).sort((x, y) => lits[x] - lits[y] || x - y)) {
      picks.push(p);
      dfs(remaining & ~masks[p], picks, litSum + lits[p]);
      picks.pop();
    }
  };
  dfs(full & ~covered, [], 0);
  const extra = state.best ? state.best.picks : [];
  return { essential: [...essential].sort((x, y) => x - y), chosen: [...essential, ...extra].sort((x, y) => x - y) };
}

const literal = (letter: string, positive: boolean): Formula => (positive ? { k: 'var', name: letter } : { k: 'not', a: { k: 'var', name: letter } });
const fold = (k: 'and' | 'or', xs: readonly Formula[]): Formula => xs.slice(1).reduce<Formula>((a, b) => ({ k, a, b }), xs[0]);

/** The literals a pattern stands for, in letter order. `invert` flips 1 and 0 (clauses of a product of sums). */
function literalsOf(pattern: string, letters: readonly string[], invert: boolean): Formula[] {
  return [...pattern].flatMap((ch, j) => (ch === '-' ? [] : [literal(letters[j], (ch === '1') !== invert)]));
}
const literalText = (pattern: string, letters: readonly string[], invert: boolean): string[] =>
  [...pattern].flatMap((ch, j) => (ch === '-' ? [] : [`${(ch === '1') !== invert ? '' : '¬'}${letters[j]}`]));

function analyse(target: readonly number[], letters: string[], form: 'sop' | 'pos'): Omit<QmBase, 'minterms' | 'maxterms' | 'kind'> & { formula: Formula | null } {
  const n = letters.length;
  const { passes, primes } = runQm(target, n, form === 'pos');
  const { essential, chosen } = chooseCover(primes, target, n);
  const invert = form === 'pos';
  const glue = invert ? ' + ' : '·';
  const emptyText = invert ? '0' : '1';
  const primeImplicants: PrimeImplicant[] = primes.map((c) => {
    const pattern = patternOf(c, n);
    const lits = literalText(pattern, letters, invert);
    return { pattern, covers: coverOf(c, n), text: lits.length === 0 ? emptyText : lits.join(glue) };
  });
  const total = 2 ** n;
  const constant = target.length === 0 || target.length === total;
  let text: string;
  let formula: Formula | null = null;
  if (target.length === 0) text = invert ? '1' : '0';
  else if (target.length === total) text = invert ? '0' : '1';
  else {
    const parts = chosen.map((i) => primeImplicants[i].text);
    if (invert) {
      const wrap = chosen.length > 1;
      text = chosen.map((i, t) => (wrap && literalText(primeImplicants[i].pattern, letters, true).length > 1 ? `(${parts[t]})` : parts[t])).join('·');
      formula = fold('and', chosen.map((i) => fold('or', literalsOf(primeImplicants[i].pattern, letters, true))));
    } else {
      text = parts.join(' + ');
      formula = fold('or', chosen.map((i) => fold('and', literalsOf(primeImplicants[i].pattern, letters, false))));
    }
  }
  const list = (xs: readonly number[]) => xs.join(', ');
  const steps: MinStep[] = [
    { id: 'rows', text: `${invert ? 'ΠM' : 'Σm'}(${list(target)})` },
    { id: 'primes', text: primeImplicants.map((p) => p.pattern).join(', ') },
    { id: 'essential', text: essential.map((i) => primeImplicants[i].pattern).join(', ') },
    { id: 'cover', text: chosen.map((i) => primeImplicants[i].pattern).join(', ') },
    { id: 'result', text },
  ];
  return { letters, groups: passes, primeImplicants, essential, chosen, text, steps, formula: constant ? null : formula };
}

/** Minimal sum of products by Quine-McCluskey, with the table and the choice of cover. Throws RangeError beyond MAX_LETTERS letters. */
export function minimize(f: Formula): MinimizeResult {
  const letters = resolveLetters(f);
  const ones = minterms(f, letters);
  const zeros = maxterms(f, letters);
  const { formula, ...rest } = analyse(ones, letters, 'sop');
  return { form: 'sop', ...rest, minterms: ones, maxterms: zeros, kind: kindOf(ones.length, 2 ** letters.length), sop: formula };
}

/** Minimal product of sums: minimise the rows where f is false, then flip every literal. Same shape as minimize. */
export function minimizeProduct(f: Formula): MinimizeProductResult {
  const letters = resolveLetters(f);
  const ones = minterms(f, letters);
  const zeros = maxterms(f, letters);
  const { formula, ...rest } = analyse(zeros, letters, 'pos');
  return { form: 'pos', ...rest, minterms: ones, maxterms: zeros, kind: kindOf(ones.length, 2 ** letters.length), pos: formula };
}

// ---------------------------------------------------------------------------------------------
// canonical forms

export interface CanonicalForm {
  letters: string[];
  /** The row numbers it is built from: minterms (DNF) or maxterms (CNF). */
  rows: number[];
  /** Every term written out: "a·b·¬c + …" (DNF) or "(a + b + ¬c)·…" (CNF). "0" / "1" when there are no terms. */
  text: string;
  /** "Σm(1, 3, 7)" or "ΠM(0, 2)". */
  shorthand: string;
  /** null when there are no terms (DNF of a contradiction, CNF of a tautology). */
  formula: Formula | null;
  kind: FormulaKind;
}

/** Canonical sum of products: one full term per true row. */
export function canonicalDnf(f: Formula, letters?: readonly string[]): CanonicalForm {
  const ls = resolveLetters(f, letters);
  const rows = minterms(f, ls);
  const patterns = rows.map((m) => bitString(m, ls.length));
  return {
    letters: ls, rows,
    text: rows.length === 0 ? '0' : patterns.map((p) => literalText(p, ls, false).join('·')).join(' + '),
    shorthand: `Σm(${rows.join(', ')})`,
    formula: rows.length === 0 ? null : fold('or', patterns.map((p) => fold('and', literalsOf(p, ls, false)))),
    kind: kindOf(rows.length, 2 ** ls.length),
  };
}

/** Canonical product of sums: one full clause per false row (a clause is false in exactly that row). */
export function canonicalCnf(f: Formula, letters?: readonly string[]): CanonicalForm {
  const ls = resolveLetters(f, letters);
  const rows = maxterms(f, ls);
  const patterns = rows.map((m) => bitString(m, ls.length));
  const wrap = rows.length > 1 && ls.length > 1;
  return {
    letters: ls, rows,
    text: rows.length === 0 ? '1' : patterns.map((p) => { const t = literalText(p, ls, true).join(' + '); return wrap ? `(${t})` : t; }).join('·'),
    shorthand: `ΠM(${rows.join(', ')})`,
    formula: rows.length === 0 ? null : fold('and', patterns.map((p) => fold('or', literalsOf(p, ls, true)))),
    kind: kindOf(2 ** ls.length - rows.length, 2 ** ls.length),
  };
}

// ---------------------------------------------------------------------------------------------
// Karnaugh map

export interface KmapGroup {
  /** [row, col] of every cell of the group, row by row. */
  cells: [number, number][];
  /** The term it stands for: "a·¬c" ("1" when it is the whole map). */
  text: string;
  pattern: string;
  /** The same cells as a rectangle that may wrap round the edge: it starts at (row, col) and runs height × width, wrapping. */
  rect: { row: number; col: number; height: number; width: number };
}
export interface Kmap {
  letters: string[];
  rowLetters: string[];
  colLetters: string[];
  /** Gray code, so neighbours differ in one letter: "0", "1" or "00", "01", "11", "10". */
  rowLabels: string[];
  colLabels: string[];
  /** cells[row][col]: f is true there. */
  cells: boolean[][];
  /** cellMinterm[row][col]: the row number (minterm) of that cell. */
  cellMinterm: number[][];
  /** A minimal cover from minimize(): rectangles of 1, 2, 4, 8 or 16 cells, wrapping allowed. */
  groups: KmapGroup[];
  kind: FormulaKind;
}

const GRAY: Record<number, string[]> = { 1: ['0', '1'], 2: ['00', '01', '11', '10'] };

/** The cyclic run of positions (0..size-1) that a set of positions forms. */
function cyclicRun(positions: readonly number[], size: number): { start: number; length: number } {
  const set = new Set(positions);
  const length = set.size;
  if (length === size) return { start: 0, length };
  const start = [...set].find((s) => Array.from({ length }, (_, i) => (s + i) % size).every((p) => set.has(p)));
  return { start: start ?? 0, length };
}

/** The Karnaugh grid for 2, 3 or 4 letters; null for any other number of letters. */
export function kmap(f: Formula): Kmap | null {
  const letters = lettersOf([f]);
  const n = letters.length;
  if (n < 2 || n > 4) return null;
  const rowBits = n === 4 ? 2 : 1;
  const colBits = n - rowBits;
  const rowLabels = GRAY[rowBits];
  const colLabels = GRAY[colBits];
  const cellMinterm = rowLabels.map((r) => colLabels.map((c) => (parseInt(r, 2) << colBits) | parseInt(c, 2)));
  const v = vector(f, letters);
  const min = minimize(f);
  const groups: KmapGroup[] = min.kind === 'never' ? [] : min.chosen.map((i) => {
    const p = min.primeImplicants[i];
    const inside = new Set(p.covers);
    const cells: [number, number][] = [];
    cellMinterm.forEach((row, r) => row.forEach((m, c) => { if (inside.has(m)) cells.push([r, c]); }));
    const rows = cyclicRun(cells.map(([r]) => r), rowLabels.length);
    const cols = cyclicRun(cells.map(([, c]) => c), colLabels.length);
    return { cells, text: p.text, pattern: p.pattern, rect: { row: rows.start, col: cols.start, height: rows.length, width: cols.length } };
  });
  return {
    letters,
    rowLetters: letters.slice(0, rowBits),
    colLetters: letters.slice(rowBits),
    rowLabels, colLabels,
    cells: cellMinterm.map((row) => row.map((m) => v[m])),
    cellMinterm, groups, kind: min.kind,
  };
}

// ---------------------------------------------------------------------------------------------
// algebraic simplification

/** ⊤ and ⊥ can show up inside steps (a ∧ ⊤); they are not part of the Formula type and cannot be typed back in. */
export type SimplifyLaw =
  | 'double-negation' | 'de-morgan' | 'identity' | 'domination' | 'idempotent' | 'complement' | 'absorption'
  | 'distributive' | 'implication' | 'biconditional' | 'commutative' | 'associative' | 'negated-constant'
  | 'quine-mccluskey';

export interface SimplifyStep {
  law: SimplifyLaw;
  /** The whole formula before and after this step, in logic.ts notation (⊤ / ⊥ for constants). Operands of ∧ ∨ ↔ are kept in a stable order. */
  from: string;
  to: string;
  /** Just the part that was rewritten. */
  sub: { from: string; to: string };
}
export interface SimplifyResult {
  steps: SimplifyStep[];
  /** The simplified formula; null when it is always true (text ⊤) or never true (text ⊥). */
  result: Formula | null;
  text: string;
  kind: FormulaKind;
  /** 'laws' = every step is a named law; 'quine-mccluskey' = the law search did not beat the minimal sum of products. */
  method: 'laws' | 'quine-mccluskey';
}

/** Working tree: ∧ and ∨ are n-ary and flat; constants are variables named ⊤ and ⊥. */
type N =
  | { k: 'v'; name: string }
  | { k: 'not'; a: N }
  | { k: 'and' | 'or'; xs: N[] }
  | { k: 'imp' | 'iff'; a: N; b: N };

const TOP: N = { k: 'v', name: '⊤' };
const BOT: N = { k: 'v', name: '⊥' };
const isConst = (n: N): boolean => n.k === 'v' && (n.name === '⊤' || n.name === '⊥');
const neg = (a: N): N => ({ k: 'not', a });
const isList = (n: N): n is { k: 'and' | 'or'; xs: N[] } => n.k === 'and' || n.k === 'or';
const make = (k: 'and' | 'or', xs: N[], empty: N): N => (xs.length === 0 ? empty : xs.length === 1 ? xs[0] : { k, xs });

const keyCache = new WeakMap<N, string>();
/** Structural key: equal keys = same formula. */
function keyN(n: N): string {
  const hit = keyCache.get(n);
  if (hit !== undefined) return hit;
  let s: string;
  switch (n.k) {
    case 'v': s = n.name; break;
    case 'not': s = `!${keyN(n.a)}`; break;
    case 'and': s = `&(${n.xs.map(keyN).join(',')})`; break;
    case 'or': s = `|(${n.xs.map(keyN).join(',')})`; break;
    case 'imp': s = `>(${keyN(n.a)},${keyN(n.b)})`; break;
    case 'iff': s = `=(${keyN(n.a)},${keyN(n.b)})`; break;
  }
  keyCache.set(n, s);
  return s;
}

const orderCache = new WeakMap<N, string>();
/** Sort key: letters in a to z order with ¬x right after x, then compound parts (compared part by part). */
function orderKey(n: N): string {
  const hit = orderCache.get(n);
  if (hit !== undefined) return hit;
  let s: string;
  switch (n.k) {
    case 'v': s = isConst(n) ? `~~${n.name}` : `${n.name}0`; break;
    case 'not': s = n.a.k === 'v' && !isConst(n.a) ? `${n.a.name}1` : `~!${orderKey(n.a)}`; break;
    case 'and': s = `~&(${n.xs.map(orderKey).join(' ')})`; break;
    case 'or': s = `~|(${n.xs.map(orderKey).join(' ')})`; break;
    case 'imp': s = `~>(${orderKey(n.a)} ${orderKey(n.b)})`; break;
    case 'iff': s = `~=(${orderKey(n.a)} ${orderKey(n.b)})`; break;
  }
  orderCache.set(n, s);
  return s;
}

/** Flatten nested ∧ / ∨ and (when `sort`) put operands in the stable order. */
function norm(n: N, sort: boolean): N {
  switch (n.k) {
    case 'v': return n;
    case 'not': return { k: 'not', a: norm(n.a, sort) };
    case 'imp': return { k: 'imp', a: norm(n.a, sort), b: norm(n.b, sort) };
    case 'iff': {
      const a = norm(n.a, sort);
      const b = norm(n.b, sort);
      return sort && orderKey(a) > orderKey(b) ? { k: 'iff', a: b, b: a } : { k: 'iff', a, b };
    }
    default: {
      const xs: N[] = [];
      for (const c of n.xs) {
        const m = norm(c, sort);
        if (isList(m) && m.k === n.k) xs.push(...m.xs);
        else xs.push(m);
      }
      if (sort) {
        const keyed = xs.map((x) => [orderKey(x), x] as const);
        keyed.sort((p, q) => (p[0] < q[0] ? -1 : p[0] > q[0] ? 1 : 0));
        return { k: n.k, xs: keyed.map(([, x]) => x) };
      }
      return { k: n.k, xs };
    }
  }
}

function fromFormula(f: Formula): N {
  switch (f.k) {
    case 'var': return { k: 'v', name: f.name };
    case 'not': return { k: 'not', a: fromFormula(f.a) };
    case 'and': case 'or': return { k: f.k, xs: [fromFormula(f.a), fromFormula(f.b)] };
    default: return { k: f.k, a: fromFormula(f.a), b: fromFormula(f.b) };
  }
}
function toFormula(n: N): Formula {
  switch (n.k) {
    case 'v': return { k: 'var', name: n.name };
    case 'not': return { k: 'not', a: toFormula(n.a) };
    case 'and': case 'or': return fold(n.k, n.xs.map((x) => toFormula(x)));
    default: return { k: n.k, a: toFormula(n.a), b: toFormula(n.b) };
  }
}
const textOf = (n: N): string => formatFormula(toFormula(n));

const evalN = (n: N, env: Env): boolean => {
  switch (n.k) {
    case 'v': return n.name === '⊤' ? true : n.name === '⊥' ? false : env[n.name] === true;
    case 'not': return !evalN(n.a, env);
    case 'and': return n.xs.every((x) => evalN(x, env));
    case 'or': return n.xs.some((x) => evalN(x, env));
    case 'imp': return !evalN(n.a, env) || evalN(n.b, env);
    case 'iff': return evalN(n.a, env) === evalN(n.b, env);
  }
};

/** Binary node count: what the formula would cost as a Formula tree. */
function sizeN(n: N): number {
  switch (n.k) {
    case 'v': return 1;
    case 'not': return 1 + sizeN(n.a);
    case 'and': case 'or': return n.xs.length - 1 + n.xs.reduce((s, x) => s + sizeN(x), 0);
    default: return 1 + sizeN(n.a) + sizeN(n.b);
  }
}
function litsN(n: N): number {
  switch (n.k) {
    case 'v': return isConst(n) ? 0 : 1;
    case 'not': return litsN(n.a);
    case 'and': case 'or': return n.xs.reduce((s, x) => s + litsN(x), 0);
    default: return litsN(n.a) + litsN(n.b);
  }
}
/** What the search minimises: size, with every letter occurrence counting extra. */
const costN = (n: N): number => sizeN(n) + 2 * litsN(n);

interface Rewrite { law: SimplifyLaw; to: N }

/** Every way a named law rewrites this node (not its children). */
function rewritesAt(n: N): Rewrite[] {
  const out: Rewrite[] = [];
  if (n.k === 'not') {
    const a = n.a;
    if (a.k === 'not') out.push({ law: 'double-negation', to: a.a });
    if (isConst(a)) out.push({ law: 'negated-constant', to: a.k === 'v' && a.name === '⊤' ? BOT : TOP });
    if (isList(a)) out.push({ law: 'de-morgan', to: { k: a.k === 'and' ? 'or' : 'and', xs: a.xs.map(neg) } });
  } else if (isList(n)) {
    const isAnd = n.k === 'and';
    const other: 'and' | 'or' = isAnd ? 'or' : 'and';
    const unit = isAnd ? TOP : BOT;
    const zero = isAnd ? BOT : TOP;
    const otherUnit = isAnd ? BOT : TOP;
    const xs = n.xs;
    const keys = xs.map(keyN);
    const kUnit = keyN(unit);
    if (keys.includes(keyN(zero))) out.push({ law: 'domination', to: zero });
    if (keys.includes(kUnit)) out.push({ law: 'identity', to: make(n.k, xs.filter((_, i) => keys[i] !== kUnit), unit) });
    const seen = new Set<string>();
    const uniq = xs.filter((_, i) => (seen.has(keys[i]) ? false : (seen.add(keys[i]), true)));
    if (uniq.length < xs.length) out.push({ law: 'idempotent', to: make(n.k, uniq, unit) });
    for (let i = 0; i < xs.length; i += 1) {
      for (let j = i + 1; j < xs.length; j += 1) {
        const x = xs[i];
        const y = xs[j];
        if ((x.k === 'not' && keyN(x.a) === keys[j]) || (y.k === 'not' && keyN(y.a) === keys[i])) {
          out.push({ law: 'complement', to: make(n.k, [...xs.filter((_, t) => t !== i && t !== j), zero], unit) });
        }
      }
    }
    // absorption: x ∨ (x ∧ y) = x and x ∧ (x ∨ y) = x
    for (let j = 0; j < xs.length; j += 1) {
      const y = xs[j];
      if (!isList(y) || y.k !== other) continue;
      if (xs.some((x, i) => i !== j && y.xs.some((c) => keyN(c) === keys[i]))) out.push({ law: 'absorption', to: make(n.k, xs.filter((_, t) => t !== j), unit) });
    }
    // distributive, multiplying out: x ∧ (y ∨ z) = (x ∧ y) ∨ (x ∧ z)
    xs.forEach((c, i) => {
      if (!isList(c) || c.k !== other) return;
      const rest = xs.filter((_, t) => t !== i);
      out.push({ law: 'distributive', to: { k: other, xs: c.xs.map((y) => make(n.k, [...rest, y], unit)) } });
    });
    // distributive, factoring out: (x ∧ y) ∨ (x ∧ z) = x ∧ (y ∨ z)
    const holders = new Map<string, number[]>();
    xs.forEach((c, i) => {
      if (!isList(c) || c.k !== other) return;
      for (const ck of new Set(c.xs.map(keyN))) holders.set(ck, [...(holders.get(ck) ?? []), i]);
    });
    for (const [ck, idx] of holders) {
      if (idx.length < 2) continue;
      const first = xs[idx[0]];
      if (!isList(first)) continue;
      const common = first.xs.find((c) => keyN(c) === ck);
      if (!common) continue;
      const rests = idx.map((i) => {
        const c = xs[i];
        return isList(c) ? make(other, c.xs.filter((x) => keyN(x) !== ck), otherUnit) : c;
      });
      const merged: N = { k: other, xs: [common, make(n.k, rests, unit)] };
      out.push({ law: 'distributive', to: make(n.k, [...xs.filter((_, i) => !idx.includes(i)), merged], unit) });
    }
    // De Morgan, folding: ¬x ∨ ¬y = ¬(x ∧ y)
    if (xs.length >= 2 && xs.every((x) => x.k === 'not')) {
      out.push({ law: 'de-morgan', to: neg({ k: other, xs: xs.flatMap((x) => (x.k === 'not' ? [x.a] : [])) }) });
    }
    // (x → y) ∧ (y → x) = x ↔ y
    if (isAnd) {
      for (let i = 0; i < xs.length; i += 1) {
        for (let j = i + 1; j < xs.length; j += 1) {
          const x = xs[i];
          const y = xs[j];
          if (x.k === 'imp' && y.k === 'imp' && keyN(x.a) === keyN(y.b) && keyN(x.b) === keyN(y.a)) {
            out.push({ law: 'biconditional', to: make('and', [...xs.filter((_, t) => t !== i && t !== j), { k: 'iff', a: x.a, b: x.b }], TOP) });
          }
        }
      }
    }
  } else if (n.k === 'imp') {
    out.push({ law: 'implication', to: { k: 'or', xs: [neg(n.a), n.b] } });
  } else if (n.k === 'iff') {
    out.push({ law: 'biconditional', to: { k: 'and', xs: [{ k: 'imp', a: n.a, b: n.b }, { k: 'imp', a: n.b, b: n.a }] } });
    out.push({ law: 'biconditional', to: { k: 'or', xs: [{ k: 'and', xs: [n.a, n.b] }, { k: 'and', xs: [neg(n.a), neg(n.b)] }] } });
  }
  return out;
}

interface Move { law: SimplifyLaw; root: N; subFrom: N; subTo: N }

/** Every whole formula reachable by one law applied anywhere in `root`. */
function neighbours(root: N): Move[] {
  const out: Move[] = [];
  const visit = (n: N, wrap: (x: N) => N): void => {
    for (const r of rewritesAt(n)) out.push({ law: r.law, root: norm(wrap(r.to), true), subFrom: n, subTo: r.to });
    switch (n.k) {
      case 'v': break;
      case 'not': visit(n.a, (x) => wrap({ k: 'not', a: x })); break;
      case 'and': case 'or': {
        const k = n.k;
        n.xs.forEach((c, i) => visit(c, (x) => wrap({ k, xs: n.xs.map((y, j) => (j === i ? x : y)) })));
        break;
      }
      default: {
        const k = n.k;
        visit(n.a, (x) => wrap({ k, a: x, b: n.b }));
        visit(n.b, (x) => wrap({ k, a: n.a, b: x }));
      }
    }
  };
  visit(root, (x) => x);
  return out;
}

interface SearchNode { n: N; cost: number; depth: number; parent: number; move: Move | null }

const MAX_STEPS = 40;
const MAX_STATE_SIZE = 260;
const MAX_SEARCH_SIZE = 40;
const SEARCH_WORK = 35000;

/** Cheapest first, shallowest first, oldest first. */
class Frontier {
  private heap: number[] = [];
  constructor(private readonly pool: SearchNode[]) {}
  private less(a: number, b: number): boolean {
    const x = this.pool[a];
    const y = this.pool[b];
    return x.cost < y.cost || (x.cost === y.cost && (x.depth < y.depth || (x.depth === y.depth && a < b)));
  }
  get size(): number { return this.heap.length; }
  push(i: number): void {
    const h = this.heap;
    h.push(i);
    let c = h.length - 1;
    while (c > 0) {
      const p = (c - 1) >> 1;
      if (!this.less(h[c], h[p])) break;
      [h[c], h[p]] = [h[p], h[c]];
      c = p;
    }
  }
  pop(): number {
    const h = this.heap;
    const top = h[0];
    const last = h.pop() as number;
    if (h.length > 0) {
      h[0] = last;
      let p = 0;
      for (;;) {
        const l = 2 * p + 1;
        const r = l + 1;
        let m = p;
        if (l < h.length && this.less(h[l], h[m])) m = l;
        if (r < h.length && this.less(h[r], h[m])) m = r;
        if (m === p) break;
        [h[p], h[m]] = [h[m], h[p]];
        p = m;
      }
    }
    return top;
  }
}

/** Letter-free (constant) formulas are written ⊤ / ⊥. */
const constText = (always: boolean): string => (always ? '⊤' : '⊥');

function qmFallback(f: Formula): SimplifyResult {
  const m = minimize(f);
  const to = m.sop ? formatFormula(m.sop) : constText(m.kind === 'always');
  const from = formatFormula(f);
  return { steps: [{ law: 'quine-mccluskey', from, to, sub: { from, to } }], result: m.sop, text: to, kind: m.kind, method: 'quine-mccluskey' };
}

/**
 * Algebraic simplification by named laws, found by a bounded best-first search (at most 40 steps).
 * Every step and the end result are checked against f's truth table; if anything is off, or the search
 * ends with more letters than the minimal sum of products has, the answer is the Quine-McCluskey result as one step.
 */
export function simplifySteps(f: Formula): SimplifyResult {
  const letters = resolveLetters(f);
  const rows = Array.from({ length: 2 ** letters.length }, (_, m) => envOf(letters, m));
  const truth = rows.map((env) => evaluate(f, env));
  const ones = truth.filter(Boolean).length;
  const kind = kindOf(ones, truth.length);

  const start0 = fromFormula(f);
  const flat = norm(start0, false);
  const start = norm(start0, true);
  if (sizeN(start) > MAX_SEARCH_SIZE) return qmFallback(f);

  const prefix: SimplifyStep[] = [];
  const original = formatFormula(f);
  if (textOf(flat) !== original) prefix.push({ law: 'associative', from: original, to: textOf(flat), sub: { from: original, to: textOf(flat) } });
  if (textOf(start) !== textOf(flat)) prefix.push({ law: 'commutative', from: textOf(flat), to: textOf(start), sub: { from: textOf(flat), to: textOf(start) } });

  // the cheapest possible answer, when it is known: a constant, or a single letter
  const ideal = ((): string | null => {
    if (kind !== 'sometimes') return keyN(kind === 'always' ? TOP : BOT);
    for (const name of letters) {
      if (rows.every((env, i) => truth[i] === env[name])) return name;
      if (rows.every((env, i) => truth[i] !== env[name])) return `!${name}`;
    }
    return null;
  })();

  const pool: SearchNode[] = [{ n: start, cost: costN(start), depth: 0, parent: -1, move: null }];
  const seen = new Set<string>([keyN(start)]);
  const frontier = new Frontier(pool);
  frontier.push(0);
  let best = 0;
  const size0 = sizeN(start);
  const budget = Math.max(40, Math.min(ideal === null ? 400 : 1500, Math.floor((SEARCH_WORK * (ideal === null ? 1 : 3)) / (size0 * size0))));
  const depthCap = MAX_STEPS - prefix.length;
  for (let spent = 0; spent < budget && frontier.size > 0 && (ideal === null || keyN(pool[best].n) !== ideal); spent += 1) {
    const cur = frontier.pop();
    const node = pool[cur];
    if (node.depth >= depthCap) continue;
    for (const mv of neighbours(node.n)) {
      const k = keyN(mv.root);
      if (seen.has(k) || sizeN(mv.root) > MAX_STATE_SIZE) continue;
      seen.add(k);
      pool.push({ n: mv.root, cost: costN(mv.root), depth: node.depth + 1, parent: cur, move: mv });
      const idx = pool.length - 1;
      frontier.push(idx);
      if (pool[idx].cost < pool[best].cost || (pool[idx].cost === pool[best].cost && pool[idx].depth < pool[best].depth)) best = idx;
    }
  }

  const path: SearchNode[] = [];
  for (let i = best; i >= 0; i = pool[i].parent) path.push(pool[i]);
  path.reverse();
  const steps: SimplifyStep[] = [...prefix];
  for (let t = 1; t < path.length; t += 1) {
    const mv = path[t].move as Move;
    steps.push({
      law: mv.law,
      from: textOf(path[t - 1].n),
      to: textOf(path[t].n),
      sub: { from: textOf(norm(mv.subFrom, true)), to: textOf(norm(mv.subTo, true)) },
    });
  }

  // check every state on the way against the truth table; refuse anything that is not f
  const states = [start, ...path.slice(1).map((p) => p.n)];
  const sound = states.every((s) => rows.every((env, i) => evalN(s, env) === truth[i]));
  const final = path[path.length - 1].n;
  const constantAnswer = isConst(final);
  const clean = constantAnswer || !/[⊤⊥]/.test(keyN(final));
  if (!sound || !clean || steps.length > MAX_STEPS) return qmFallback(f);

  const result = constantAnswer ? null : toFormula(final);
  if (result && !equalFormula(result, f)) {
    if (!vector(result, letters).every((v, i) => v === truth[i])) return qmFallback(f);
  }
  const qm = minimize(f);
  if (qm.sop && result && litsN(final) > litsN(fromFormula(qm.sop))) return qmFallback(f);
  if (constantAnswer !== (kind !== 'sometimes')) return qmFallback(f);
  return { steps, result, text: constantAnswer ? constText(kind === 'always') : textOf(final), kind, method: 'laws' };
}

// ---------------------------------------------------------------------------------------------
// gates

export type GateOp = 'AND' | 'OR' | 'NOT' | 'NAND' | 'NOR';
export interface Gate {
  /** g1, g2, … in evaluation order. */
  id: string;
  op: GateOp;
  /** Letters or earlier gate ids. */
  inputs: string[];
  /** "g3 = NAND(a, g1)". */
  text: string;
}
export interface GateNetlist {
  gates: Gate[];
  gateCount: number;
  /** The letter or gate id that carries the result. */
  output: string;
  /** The whole circuit as one nested expression, e.g. "NAND(a, NAND(b, b))"; when that would be longer than 600 characters, the gate lines joined with "; ". */
  text: string;
  /** One line per gate, in evaluation order. */
  lines: string[];
}

type GateStyle = 'nand' | 'nor' | 'basic';
const NESTED_LIMIT = 600;

function buildNetlist(f: Formula, style: GateStyle): GateNetlist {
  const raw: { op: GateOp; inputs: string[] }[] = [];
  const ids = new Map<string, string>();
  const keyFor = (op: GateOp, inputs: readonly string[]) => `${op}:${(op === 'NOT' ? inputs : [...inputs].sort()).join(',')}`;
  const gate = (op: GateOp, inputs: string[]): string => {
    const k = keyFor(op, inputs);
    const hit = ids.get(k);
    if (hit) return hit;
    raw.push({ op, inputs });
    const id = `#${raw.length - 1}`;
    ids.set(k, id);
    return id;
  };
  const notOp: GateOp = style === 'nand' ? 'NAND' : style === 'nor' ? 'NOR' : 'NOT';
  const isNot = (s: string): string | null => {
    if (!s.startsWith('#')) return null;
    const g = raw[Number(s.slice(1))];
    if (g.op !== notOp) return null;
    if (notOp === 'NOT') return g.inputs[0];
    return g.inputs[0] === g.inputs[1] ? g.inputs[0] : null;
  };
  const not = (s: string): string => isNot(s) ?? gate(notOp, notOp === 'NOT' ? [s] : [s, s]);
  const and = (x: string, y: string): string =>
    style === 'nand' ? not(gate('NAND', [x, y])) : style === 'nor' ? gate('NOR', [not(x), not(y)]) : gate('AND', [x, y]);
  const or = (x: string, y: string): string =>
    style === 'nand' ? gate('NAND', [not(x), not(y)]) : style === 'nor' ? not(gate('NOR', [x, y])) : gate('OR', [x, y]);
  const xnor = (x: string, y: string): string => {
    if (style === 'nand') {
      const n1 = gate('NAND', [x, y]);
      return not(gate('NAND', [gate('NAND', [x, n1]), gate('NAND', [y, n1])])); // XOR, then NOT
    }
    if (style === 'nor') {
      const n1 = gate('NOR', [x, y]);
      return gate('NOR', [gate('NOR', [x, n1]), gate('NOR', [y, n1])]);
    }
    return or(and(x, y), and(not(x), not(y)));
  };
  const build = (g: Formula): string => {
    switch (g.k) {
      case 'var': return g.name;
      case 'not': return not(build(g.a));
      case 'and': return and(build(g.a), build(g.b));
      case 'or': return or(build(g.a), build(g.b));
      case 'imp': {
        const a = build(g.a);
        const b = build(g.b);
        return style === 'nand' ? gate('NAND', [a, not(b)]) : or(not(a), b);
      }
      case 'iff': return xnor(build(g.a), build(g.b));
    }
  };
  const out = build(f);

  // keep only what the output needs, in the order the gates were made, and number them
  const live = new Set<number>();
  const mark = (s: string): void => {
    if (!s.startsWith('#')) return;
    const i = Number(s.slice(1));
    if (live.has(i)) return;
    live.add(i);
    raw[i].inputs.forEach(mark);
  };
  mark(out);
  const newId = new Map<string, string>();
  let count = 0;
  raw.forEach((_, i) => { if (live.has(i)) { count += 1; newId.set(`#${i}`, `g${count}`); } });
  const name = (s: string): string => newId.get(s) ?? s;
  const gates: Gate[] = raw.flatMap((g, i) => {
    if (!live.has(i)) return [];
    const id = name(`#${i}`);
    const inputs = g.inputs.map(name);
    return [{ id, op: g.op, inputs, text: `${id} = ${g.op}(${inputs.join(', ')})` }];
  });
  const byId = new Map(gates.map((g) => [g.id, g] as const));
  const lengths = new Map<string, number>();
  const lengthOf = (s: string): number => {
    const g = byId.get(s);
    if (!g) return s.length;
    const hit = lengths.get(s);
    if (hit !== undefined) return hit;
    const len = g.op.length + 2 + g.inputs.reduce((sum, x) => sum + lengthOf(x), 0) + 2 * (g.inputs.length - 1);
    lengths.set(s, len);
    return len;
  };
  const nest = (s: string): string => {
    const g = byId.get(s);
    return g ? `${g.op}(${g.inputs.map(nest).join(', ')})` : s;
  };
  const output = name(out);
  const lines = gates.map((g) => g.text);
  return { gates, gateCount: gates.length, output, text: lengthOf(output) <= NESTED_LIMIT ? nest(output) : lines.join('; '), lines };
}

/** f built from two-input NAND gates only (¬x = NAND(x, x)); equal gates are shared and counted once. */
export const toNand = (f: Formula): GateNetlist => buildNetlist(f, 'nand');
/** f built from two-input NOR gates only (¬x = NOR(x, x)). */
export const toNor = (f: Formula): GateNetlist => buildNetlist(f, 'nor');
/** f as a list of two-input AND / OR gates and one-input NOT gates, in the order they are evaluated; equal gates are shared. */
export const toGatesText = (f: Formula): GateNetlist => buildNetlist(f, 'basic');

/** Runs a netlist for one case of its letters. */
export function evaluateGates(net: GateNetlist, env: Env): boolean {
  const value = new Map<string, boolean>();
  const get = (s: string): boolean => value.get(s) ?? env[s] === true;
  for (const g of net.gates) {
    const [x, y] = g.inputs.map(get);
    const v = g.op === 'NOT' ? !x : g.op === 'AND' ? x && y : g.op === 'OR' ? x || y : g.op === 'NAND' ? !(x && y) : !(x || y);
    value.set(g.id, v);
  }
  return get(net.output);
}

export type GateName = 'not' | 'and' | 'or' | 'imp' | 'iff' | 'xor' | 'nand' | 'nor';
const GATES: Record<GateName, { arity: number; fn: (x: readonly boolean[]) => boolean }> = {
  not: { arity: 1, fn: (x) => !x[0] },
  and: { arity: 2, fn: (x) => x[0] && x[1] },
  or: { arity: 2, fn: (x) => x[0] || x[1] },
  imp: { arity: 2, fn: (x) => !x[0] || x[1] },
  iff: { arity: 2, fn: (x) => x[0] === x[1] },
  xor: { arity: 2, fn: (x) => x[0] !== x[1] },
  nand: { arity: 2, fn: (x) => !(x[0] && x[1]) },
  nor: { arity: 2, fn: (x) => !(x[0] || x[1]) },
};

/** Post's test: can these gates build every Boolean function? (Not all keep 0, not all keep 1, not all monotone, self-dual or affine.) */
export function isFunctionallyComplete(ops: readonly GateName[]): boolean {
  if (ops.length === 0) return false;
  const inputs = (k: number): boolean[][] => Array.from({ length: 2 ** k }, (_, m) => Array.from({ length: k }, (_, j) => ((m >> j) & 1) === 1));
  const keepsZero = (g: GateName) => !GATES[g].fn(Array(GATES[g].arity).fill(false));
  const keepsOne = (g: GateName) => GATES[g].fn(Array(GATES[g].arity).fill(true));
  const monotone = (g: GateName) => {
    const { arity, fn } = GATES[g];
    const all = inputs(arity);
    return all.every((x) => all.every((y) => !x.every((b, j) => !b || y[j]) || !fn(x) || fn(y)));
  };
  const selfDual = (g: GateName) => inputs(GATES[g].arity).every((x) => GATES[g].fn(x.map((b) => !b)) === !GATES[g].fn(x));
  const affine = (g: GateName) => {
    const { arity, fn } = GATES[g];
    const c0 = fn(Array(arity).fill(false));
    const coef = Array.from({ length: arity }, (_, j) => fn(Array.from({ length: arity }, (_, i) => i === j)) !== c0);
    return inputs(arity).every((x) => fn(x) === (x.reduce((acc, b, j) => (b && coef[j] ? !acc : acc), c0)));
  };
  return [keepsZero, keepsOne, monotone, selfDual, affine].every((inClass) => ops.some((g) => !inClass(g)));
}

// ---------------------------------------------------------------------------------------------
// laws between two formulas

export type LawName =
  | 'identical' | 'double-negation' | 'de-morgan' | 'distributive' | 'absorption' | 'contrapositive' | 'implication'
  | 'negated-implication' | 'biconditional' | 'exportation' | 'associative' | 'commutative' | 'idempotent'
  | 'both-tautologies' | 'both-contradictions' | 'equivalent';

export type LawResult =
  | { equivalent: true; law: LawName }
  | { equivalent: false; counterexample: { env: Env; a: boolean; b: boolean } };

type Binding = ReadonlyMap<string, Formula>;
function unify(p: Formula, f: Formula, b: Binding): Binding | null {
  if (p.k === 'var') {
    const cur = b.get(p.name);
    if (cur) return equalFormula(cur, f) ? b : null;
    return new Map(b).set(p.name, f);
  }
  if (f.k !== p.k) return null;
  if (p.k === 'not') return unify(p.a, (f as typeof p).a, b);
  const g = f as typeof p;
  const straight = unify(p.a, g.a, b);
  const both = straight && unify(p.b, g.b, straight);
  if (both) return both;
  if (p.k === 'imp') return null;
  const crossed = unify(p.a, g.b, b);
  return crossed && unify(p.b, g.a, crossed);
}

// templates are read once, with the real parser, so they use exactly the notation of logic.ts
const read = (text: string): Formula => {
  const r = parseFormula(text);
  if (!r.ok) throw new Error(`bad law template ${text}`);
  return r.formula;
};

const TEMPLATES: readonly (readonly [LawName, string, string])[] = [
  ['double-negation', '¬¬p', 'p'],
  ['de-morgan', '¬(p ∧ q)', '¬p ∨ ¬q'],
  ['de-morgan', '¬(p ∨ q)', '¬p ∧ ¬q'],
  ['distributive', 'p ∧ (q ∨ r)', '(p ∧ q) ∨ (p ∧ r)'],
  ['distributive', 'p ∨ (q ∧ r)', '(p ∨ q) ∧ (p ∨ r)'],
  ['distributive', 'p → (q ∧ r)', '(p → q) ∧ (p → r)'],
  ['distributive', '(p ∨ q) → r', '(p → r) ∧ (q → r)'],
  ['absorption', 'p ∨ (p ∧ q)', 'p'],
  ['absorption', 'p ∧ (p ∨ q)', 'p'],
  ['contrapositive', 'p → q', '¬q → ¬p'],
  ['implication', 'p → q', '¬p ∨ q'],
  ['implication', 'p → q', '¬(p ∧ ¬q)'],
  ['negated-implication', '¬(p → q)', 'p ∧ ¬q'],
  ['biconditional', 'p ↔ q', '(p → q) ∧ (q → p)'],
  ['biconditional', 'p ↔ q', '(p ∧ q) ∨ (¬p ∧ ¬q)'],
  ['biconditional', '¬(p ↔ q)', 'p ↔ ¬q'],
  ['biconditional', '¬(p ↔ q)', '(p ∧ ¬q) ∨ (¬p ∧ q)'],
  ['exportation', '(p ∧ q) → r', 'p → (q → r)'],
  ['associative', '(p ∧ q) ∧ r', 'p ∧ (q ∧ r)'],
  ['associative', '(p ∨ q) ∨ r', 'p ∨ (q ∨ r)'],
  ['commutative', 'p ∧ q', 'q ∧ p'],
  ['commutative', 'p ∨ q', 'q ∨ p'],
  ['commutative', 'p ↔ q', 'q ↔ p'],
  ['idempotent', 'p ∧ p', 'p'],
  ['idempotent', 'p ∨ p', 'p'],
];

let compiled: { law: LawName; a: Formula; b: Formula }[] | null = null;
const templates = (): { law: LawName; a: Formula; b: Formula }[] => {
  if (!compiled) compiled = TEMPLATES.map(([law, a, b]) => ({ law, a: read(a), b: read(b) }));
  return compiled;
};

/**
 * Are a and b the same formula in disguise? If so, name the law that turns one into the other (it must match
 * the whole formulas, ∧ ∨ ↔ may be swapped); if no named law fits, 'equivalent'. If not, a case where they differ.
 * null when a and b together use more than MAX_LETTERS letters.
 */
export function findLaw(a: Formula, b: Formula): LawResult | null {
  const letters = lettersOf([a, b]);
  if (letters.length > MAX_LETTERS) return null;
  for (const env of cases(letters)) {
    const x = evaluate(a, env);
    const y = evaluate(b, env);
    if (x !== y) return { equivalent: false, counterexample: { env, a: x, b: y } };
  }
  if (equalFormula(a, b)) return { equivalent: true, law: 'identical' };
  for (const t of templates()) {
    for (const [l, r] of [[a, b], [b, a]] as const) {
      const left = unify(t.a, l, new Map());
      if (left && unify(t.b, r, left)) return { equivalent: true, law: t.law };
    }
  }
  const ones = cases(letters).filter((env) => evaluate(a, env)).length;
  const total = 2 ** letters.length;
  if (ones === total) return { equivalent: true, law: 'both-tautologies' };
  if (ones === 0) return { equivalent: true, law: 'both-contradictions' };
  return { equivalent: true, law: 'equivalent' };
}

// ---------------------------------------------------------------------------------------------
// satisfiability and entailment

export interface SatisfyResult {
  letters: string[];
  /** Every case that makes f true, in the order of truth tables (all true first). */
  models: Env[];
  count: number;
  /** Number of cases. */
  total: number;
  /** The first of `models`; null when f is never true. */
  model: Env | null;
  kind: FormulaKind;
}

export function satisfy(f: Formula): SatisfyResult {
  const letters = resolveLetters(f);
  const models = cases(letters).filter((env) => evaluate(f, env));
  const total = 2 ** letters.length;
  return { letters, models, count: models.length, total, model: models[0] ?? null, kind: kindOf(models.length, total) };
}

export interface EntailResult {
  letters: string[];
  /** The conclusion follows from the premises. */
  valid: boolean;
  /** The first case with every premise true and the conclusion false; null when valid. */
  counterexample: ArgumentRow | null;
  /** The premises can never all be true together (so any conclusion "follows"). */
  vacuous: boolean;
}

/** checkArgument boiled down to the answer and the counterexample. null when more than MAX_LETTERS letters. */
export function entails(premises: readonly Formula[], conclusion: Formula): EntailResult | null {
  const check = checkArgument(premises, conclusion);
  if (!check) return null;
  return {
    letters: check.letters,
    valid: check.valid,
    counterexample: check.counterexamples.length > 0 ? check.rows[check.counterexamples[0]] : null,
    vacuous: check.supporting.length === 0,
  };
}
