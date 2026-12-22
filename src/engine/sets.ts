/**
 * Sets: read a set expression, compute it on real sets, draw it as Venn regions, test identities, and the
 * counting that goes with them (inclusion-exclusion, power sets, relations, functions).
 *
 * Writing: sets A to F (capital letters), U = everything, ∅ or {} = nothing. Operators, with the
 * plain-keyboard spellings that are also accepted:
 *     ∪  union                  |   ∨
 *     ∩  intersection           &   ∧
 *     −  difference             \   -
 *     Δ  symmetric difference   ^   ⊕  △
 *     ′  complement, after the thing it complements:  A'   ′   ᶜ   ’
 * (∨ and ∧ are accepted because the logic keyboard's prettify turns | and & into them.)
 * Binding, tightest first: complement, then ∩, then ∪ − Δ, which share one level and group left to right:
 *     A ∪ B ∩ C is A ∪ (B ∩ C)        A − B ∪ C is (A − B) ∪ C        A ∪ B Δ C is (A ∪ B) Δ C
 * Brackets override. A complement may repeat: A'' is A.
 *
 * Exact and deterministic: every list is sorted (numbers first, ascending, then text by code unit).
 * No prose: laws are ids, steps are symbols.
 */

/** An element of a set. 1 and '1' are different elements. */
export type Elem = string | number;

export const SET_NAMES = ['A', 'B', 'C', 'D', 'E', 'F'] as const;
export const MAX_SET_EXPR_LENGTH = 200;
/** subsetsOf lists at most this many elements' subsets (2^10 = 1024). */
export const MAX_SUBSET_ELEMENTS = 10;

export type SetExpr =
  | { k: 'set'; name: string }
  | { k: 'universe' }
  | { k: 'empty' }
  | { k: 'comp'; a: SetExpr }
  | { k: 'union' | 'inter' | 'diff' | 'sym'; a: SetExpr; b: SetExpr };

export type SetParseResult = { ok: true; expr: SetExpr } | { ok: false; code: 'empty' | 'syntax' | 'too-long'; pos: number };

// ---------------------------------------------------------------------------------------------
// reading and writing expressions

type Tok = { t: 'set'; name: string; pos: number } | { t: 'U' | 'empty' | 'union' | 'inter' | 'diff' | 'sym' | 'comp' | '(' | ')'; pos: number };

const SPELLINGS: readonly [string, Exclude<Tok['t'], 'set'>][] = [
  ['∪', 'union'], ['|', 'union'], ['∨', 'union'],
  ['∩', 'inter'], ['&', 'inter'], ['∧', 'inter'],
  ['−', 'diff'], ['–', 'diff'], ['-', 'diff'], ['\\', 'diff'],
  ['Δ', 'sym'], ['∆', 'sym'], ['△', 'sym'], ['⊕', 'sym'], ['^', 'sym'],
  ["'", 'comp'], ['′', 'comp'], ['ᶜ', 'comp'], ['’', 'comp'],
  ['∅', 'empty'], ['Ø', 'empty'], ['U', 'U'],
  ['(', '('], [')', ')'],
];

function tokenize(text: string): Tok[] | { pos: number } {
  const out: Tok[] = [];
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (/\s/.test(ch)) { i += 1; continue; }
    if (ch === '{') {
      let j = i + 1;
      while (j < text.length && /\s/.test(text[j])) j += 1;
      if (text[j] !== '}') return { pos: j };
      out.push({ t: 'empty', pos: i });
      i = j + 1;
      continue;
    }
    if ((SET_NAMES as readonly string[]).includes(ch)) { out.push({ t: 'set', name: ch, pos: i }); i += 1; continue; }
    const hit = SPELLINGS.find(([s]) => text.startsWith(s, i));
    if (!hit) return { pos: i };
    out.push({ t: hit[1], pos: i });
    i += hit[0].length;
  }
  return out;
}

/** Reads one set expression. `pos` in an error is the index in `text` where reading stopped. */
export function parseSetExprResult(text: string): SetParseResult {
  if (text.length > MAX_SET_EXPR_LENGTH) return { ok: false, code: 'too-long', pos: MAX_SET_EXPR_LENGTH };
  const toks = tokenize(text);
  if (!Array.isArray(toks)) return { ok: false, code: 'syntax', pos: toks.pos };
  if (toks.length === 0) return { ok: false, code: 'empty', pos: 0 };
  let i = 0;
  let failAt = -1;
  const peek = () => toks[i];
  const fail = (): null => { if (failAt < 0) failAt = peek()?.pos ?? text.length; return null; };

  const atom = (): SetExpr | null => {
    const tk = peek();
    if (!tk) return fail();
    if (tk.t === 'set') { i += 1; return { k: 'set', name: tk.name }; }
    if (tk.t === 'U') { i += 1; return { k: 'universe' }; }
    if (tk.t === 'empty') { i += 1; return { k: 'empty' }; }
    if (tk.t === '(') {
      i += 1;
      const inner = additive();
      if (!inner) return null;
      if (peek()?.t !== ')') return fail();
      i += 1;
      return inner;
    }
    return fail();
  };
  const factor = (): SetExpr | null => {
    let a = atom();
    while (a && peek()?.t === 'comp') { i += 1; a = { k: 'comp', a }; }
    return a;
  };
  const inter = (): SetExpr | null => {
    let a = factor();
    while (a && peek()?.t === 'inter') {
      i += 1;
      const b = factor();
      if (!b) return null;
      a = { k: 'inter', a, b };
    }
    return a;
  };
  const additive = (): SetExpr | null => {
    let a = inter();
    for (;;) {
      const op = peek()?.t;
      if (!a || (op !== 'union' && op !== 'diff' && op !== 'sym')) return a;
      i += 1;
      const b = inter();
      if (!b) return null;
      a = { k: op, a, b };
    }
  };

  const expr = additive();
  if (!expr) return { ok: false, code: 'syntax', pos: failAt };
  if (i < toks.length) return { ok: false, code: 'syntax', pos: toks[i].pos };
  return { ok: true, expr };
}

/** Reads one set expression; null when it cannot be read. */
export function parseSetExpr(text: string): SetExpr | null {
  const r = parseSetExprResult(text);
  return r.ok ? r.expr : null;
}

const RANK: Record<SetExpr['k'], number> = { union: 1, diff: 1, sym: 1, inter: 2, comp: 3, set: 3, universe: 3, empty: 3 };
const SYMBOL = { union: '∪', inter: '∩', diff: '−', sym: 'Δ' } as const;

/** Writes an expression back in symbols with the fewest brackets that keep its structure: parseSetExpr(formatSetExpr(e)) equals e. */
export function formatSetExpr(e: SetExpr): string {
  switch (e.k) {
    case 'set': return e.name;
    case 'universe': return 'U';
    case 'empty': return '∅';
    case 'comp': return `${RANK[e.a.k] < RANK.comp ? `(${formatSetExpr(e.a)})` : formatSetExpr(e.a)}'`;
    default: {
      const mine = RANK[e.k];
      const left = RANK[e.a.k] < mine ? `(${formatSetExpr(e.a)})` : formatSetExpr(e.a);
      const right = RANK[e.b.k] <= mine ? `(${formatSetExpr(e.b)})` : formatSetExpr(e.b);
      return `${left} ${SYMBOL[e.k]} ${right}`;
    }
  }
}

/** Turns plain-keyboard spellings into the symbols as someone types: "A | B'" becomes "A ∪ B'". */
export function prettifySetExpr(text: string): string {
  return text
    .replace(/[|∨]/g, '∪')
    .replace(/[&∧]/g, '∩')
    .replace(/[\\\-–]/g, '−')
    .replace(/[\^⊕△∆]/g, 'Δ')
    .replace(/[′ᶜ’]/g, "'");
}

export const structurallyEqual = (x: SetExpr, y: SetExpr): boolean => {
  if (x.k !== y.k) return false;
  if (x.k === 'set') return x.name === (y as typeof x).name;
  if (x.k === 'comp') return structurallyEqual(x.a, (y as typeof x).a);
  if (x.k === 'universe' || x.k === 'empty') return true;
  return structurallyEqual(x.a, (y as typeof x).a) && structurallyEqual(x.b, (y as typeof x).b);
};

/** The sets (A to F) an expression uses, once each, in order. */
export function setsOf(e: SetExpr): string[] {
  const seen = new Set<string>();
  const walk = (x: SetExpr): void => {
    if (x.k === 'set') seen.add(x.name);
    else if (x.k === 'comp') walk(x.a);
    else if (x.k !== 'universe' && x.k !== 'empty') { walk(x.a); walk(x.b); }
  };
  walk(e);
  return [...seen].sort();
}

// ---------------------------------------------------------------------------------------------
// real sets

/** Numbers first, ascending; then text by code unit (never locale order). */
export const compareElems = (x: Elem, y: Elem): number => {
  if (typeof x === 'number' && typeof y === 'number') return x - y;
  if (typeof x === 'number') return -1;
  if (typeof y === 'number') return 1;
  return x < y ? -1 : x > y ? 1 : 0;
};
export const sortElems = (s: Iterable<Elem>): Elem[] => [...new Set(s)].sort(compareElems);

/**
 * The expression on real sets. A set that is not in `env` is empty; an element of a set that is not in the universe
 * is ignored (so A'' = A always); the complement is taken inside the universe.
 */
export function evalSets(expr: SetExpr, env: Readonly<Record<string, ReadonlySet<Elem>>>, universe: ReadonlySet<Elem>): Set<Elem> {
  const go = (e: SetExpr): Set<Elem> => {
    switch (e.k) {
      case 'set': return new Set([...(env[e.name] ?? [])].filter((x) => universe.has(x)));
      case 'universe': return new Set(universe);
      case 'empty': return new Set();
      case 'comp': { const a = go(e.a); return new Set([...universe].filter((x) => !a.has(x))); }
      default: {
        const a = go(e.a);
        const b = go(e.b);
        switch (e.k) {
          case 'union': return new Set([...a, ...b]);
          case 'inter': return new Set([...a].filter((x) => b.has(x)));
          case 'diff': return new Set([...a].filter((x) => !b.has(x)));
          case 'sym': return new Set([...[...a].filter((x) => !b.has(x)), ...[...b].filter((x) => !a.has(x))]);
        }
      }
    }
  };
  return go(expr);
}

/** Splits "a, 'b,c', 3" at the commas that are outside quotes; null when a quote is left open. */
function splitElements(body: string): string[] | null {
  const out: string[] = [];
  let cur = '';
  let quote = '';
  for (const ch of body) {
    if (quote) { cur += ch; if (ch === quote) quote = ''; continue; }
    if (ch === '"' || ch === "'") { quote = ch; cur += ch; continue; }
    if (ch === ',') { out.push(cur); cur = ''; continue; }
    cur += ch;
  }
  if (quote) return null;
  out.push(cur);
  return out;
}

const NUMBER = /^[+-]?\d+(\.\d+)?$/;
/**
 * Reads "{1, 2, 3}", "{a, b}", "{}" or "∅". A number is a number; anything else is text; "…" or '…' forces text
 * ("{'1'}" holds the text 1). null when it is not a set, an element is missing ("{1,,2}") or the text is too long.
 */
export function parseSetLiteral(text: string): Set<Elem> | null {
  const s = text.trim();
  if (s.length > 2000) return null;
  if (s === '∅' || s === 'Ø') return new Set();
  if (!s.startsWith('{') || !s.endsWith('}')) return null;
  const body = s.slice(1, -1).trim();
  if (body === '') return new Set();
  const out = new Set<Elem>();
  const parts = splitElements(body);
  if (!parts) return null;
  for (const raw of parts) {
    const part = raw.trim();
    if (part === '' || /[{}]/.test(part)) return null;
    const quoted = /^(["'])(.*)\1$/.exec(part);
    if (quoted) out.add(quoted[2]);
    else if (/["']/.test(part)) return null;
    else out.add(NUMBER.test(part) ? Number(part) : part);
  }
  return out;
}

/** "{1, 2, 3}" in sorted order; "∅" for nothing. Text that would read back as a number or breaks the syntax is quoted. */
export function formatSet(s: ReadonlySet<Elem> | readonly Elem[]): string {
  const items = sortElems(s);
  if (items.length === 0) return '∅';
  const show = (e: Elem): string => {
    if (typeof e === 'number') return String(e);
    const risky = e === '' || NUMBER.test(e) || /[,{}'"]/.test(e) || e !== e.trim();
    if (!risky) return e;
    return e.includes('"') ? `'${e}'` : `"${e}"`;
  };
  return `{${items.map(show).join(', ')}}`;
}

// ---------------------------------------------------------------------------------------------
// Venn regions

/**
 * A region is a mask over the sets, first set = highest bit: with A, B, C the mask 0b110 is "in A and B, not in C".
 * Mask 0 is outside every set.
 */
export interface VennRegion {
  mask: number;
  /** The sets the region lies in. */
  sets: string[];
  /** "outside", "A only", "A∩B only" (in A and B and no other set); the region in all the sets has no "only". */
  label: string;
  /** The expression holds for every element of this region. */
  inside: boolean;
}
export interface VennDiagram {
  sets: string[];
  /** All 2^n regions, mask 0 first. */
  regions: VennRegion[];
  /** Masks of the regions inside the expression. */
  insideMasks: number[];
}

const regionSets = (mask: number, sets: readonly string[]): string[] => sets.filter((_, j) => ((mask >> (sets.length - 1 - j)) & 1) === 1);
function regionLabel(mask: number, sets: readonly string[]): string {
  if (mask === 0) return 'outside';
  const names = regionSets(mask, sets);
  return `${names.join('∩')}${names.length === sets.length ? '' : ' only'}`;
}

/** Does an element in this region belong to the expression? */
function inRegion(e: SetExpr, sets: readonly string[], mask: number): boolean {
  switch (e.k) {
    case 'set': return ((mask >> (sets.length - 1 - sets.indexOf(e.name))) & 1) === 1;
    case 'universe': return true;
    case 'empty': return false;
    case 'comp': return !inRegion(e.a, sets, mask);
    case 'union': return inRegion(e.a, sets, mask) || inRegion(e.b, sets, mask);
    case 'inter': return inRegion(e.a, sets, mask) && inRegion(e.b, sets, mask);
    case 'diff': return inRegion(e.a, sets, mask) && !inRegion(e.b, sets, mask);
    case 'sym': return inRegion(e.a, sets, mask) !== inRegion(e.b, sets, mask);
  }
}

/** The sets used, topped up from A, B, C… to at least two (a diagram needs two circles). */
function padded(used: readonly string[]): string[] {
  const out = [...used];
  for (const name of SET_NAMES) if (out.length < 2 && !out.includes(name)) out.push(name);
  return out.sort();
}

/**
 * Which regions of a 2- or 3-set Venn diagram the expression covers. The sets are those the expression uses
 * (topped up to two, so "A'" is drawn with A and B); pass `sets` to draw more circles than it uses.
 * null when the expression needs more than three sets or uses one that is not in `sets`.
 */
export function vennRegions(expr: SetExpr, sets?: readonly string[]): VennDiagram | null {
  const used = setsOf(expr);
  const names = sets ? [...new Set(sets)].sort() : padded(used);
  if (names.length < 2 || names.length > 3 || used.some((u) => !names.includes(u))) return null;
  const regions: VennRegion[] = Array.from({ length: 2 ** names.length }, (_, mask) => ({
    mask, sets: regionSets(mask, names), label: regionLabel(mask, names), inside: inRegion(expr, names, mask),
  }));
  return { sets: names, regions, insideMasks: regions.filter((r) => r.inside).map((r) => r.mask) };
}

export interface SameRegionsResult {
  /** a and b are the same set whatever the sets are: an identity. */
  same: boolean;
  /** The sets compared (every one either side uses; at least two). */
  sets: string[];
  /** When they differ: the first region (lowest mask) where one holds and the other does not. */
  witness: { mask: number; label: string; inA: boolean; inB: boolean } | null;
}

/**
 * Set-identity test: two expressions are the same set for all sets exactly when they agree on every region
 * of the Venn diagram. Works for up to six sets.
 */
export function sameRegions(a: SetExpr, b: SetExpr): SameRegionsResult {
  const sets = padded([...new Set([...setsOf(a), ...setsOf(b)])]);
  for (let mask = 0; mask < 2 ** sets.length; mask += 1) {
    const inA = inRegion(a, sets, mask);
    const inB = inRegion(b, sets, mask);
    if (inA !== inB) return { same: false, sets, witness: { mask, label: regionLabel(mask, sets), inA, inB } };
  }
  return { same: true, sets, witness: null };
}

export type SetLaw =
  | 'identical' | 'de-morgan' | 'distributive' | 'absorption' | 'double-complement' | 'complement' | 'identity' | 'domination'
  | 'idempotent' | 'difference' | 'symmetric-difference' | 'commutative' | 'associative' | 'equal';

type Binding = ReadonlyMap<string, SetExpr>;
function unify(p: SetExpr, e: SetExpr, b: Binding): Binding | null {
  if (p.k === 'set') {
    const cur = b.get(p.name);
    if (cur) return structurallyEqual(cur, e) ? b : null;
    return new Map(b).set(p.name, e);
  }
  if (p.k !== e.k) return null;
  if (p.k === 'universe' || p.k === 'empty') return b;
  if (p.k === 'comp') return unify(p.a, (e as typeof p).a, b);
  const g = e as typeof p;
  const straight = unify(p.a, g.a, b);
  const both = straight && unify(p.b, g.b, straight);
  if (both) return both;
  if (p.k === 'diff') return null;
  const crossed = unify(p.a, g.b, b);
  return crossed && unify(p.b, g.a, crossed);
}

const TEMPLATES: readonly (readonly [SetLaw, string, string])[] = [
  ['double-complement', "A''", 'A'],
  ['de-morgan', "(A ∪ B)'", "A' ∩ B'"],
  ['de-morgan', "(A ∩ B)'", "A' ∪ B'"],
  ['de-morgan', 'A − (B ∪ C)', '(A − B) ∩ (A − C)'],
  ['de-morgan', 'A − (B ∩ C)', '(A − B) ∪ (A − C)'],
  ['distributive', 'A ∩ (B ∪ C)', '(A ∩ B) ∪ (A ∩ C)'],
  ['distributive', 'A ∪ (B ∩ C)', '(A ∪ B) ∩ (A ∪ C)'],
  ['distributive', 'A ∩ (B Δ C)', '(A ∩ B) Δ (A ∩ C)'],
  ['distributive', 'A ∩ (B − C)', '(A ∩ B) − (A ∩ C)'],
  ['absorption', 'A ∪ (A ∩ B)', 'A'],
  ['absorption', 'A ∩ (A ∪ B)', 'A'],
  ['complement', "A ∪ A'", 'U'],
  ['complement', "A ∩ A'", '∅'],
  ['complement', "U'", '∅'],
  ['complement', "∅'", 'U'],
  ['identity', 'A ∪ ∅', 'A'],
  ['identity', 'A ∩ U', 'A'],
  ['identity', 'A Δ ∅', 'A'],
  ['identity', 'A − ∅', 'A'],
  ['domination', 'A ∪ U', 'U'],
  ['domination', 'A ∩ ∅', '∅'],
  ['idempotent', 'A ∪ A', 'A'],
  ['idempotent', 'A ∩ A', 'A'],
  ['difference', 'A − B', "A ∩ B'"],
  ['symmetric-difference', 'A Δ B', '(A − B) ∪ (B − A)'],
  ['symmetric-difference', 'A Δ B', '(A ∪ B) − (A ∩ B)'],
  ['associative', '(A ∪ B) ∪ C', 'A ∪ (B ∪ C)'],
  ['associative', '(A ∩ B) ∩ C', 'A ∩ (B ∩ C)'],
  ['associative', '(A Δ B) Δ C', 'A Δ (B Δ C)'],
  ['commutative', 'A ∪ B', 'B ∪ A'],
  ['commutative', 'A ∩ B', 'B ∩ A'],
  ['commutative', 'A Δ B', 'B Δ A'],
];

let compiled: { law: SetLaw; a: SetExpr; b: SetExpr }[] | null = null;
const templates = () => {
  if (!compiled) {
    compiled = TEMPLATES.map(([law, x, y]) => {
      const a = parseSetExpr(x);
      const b = parseSetExpr(y);
      if (!a || !b) throw new Error(`bad law template ${x}`);
      return { law, a, b };
    });
  }
  return compiled;
};

/**
 * Names the law that makes a and b the same set: De Morgan, distributive, absorption, … It has to match the whole
 * expressions (∪ ∩ Δ may be swapped). 'identical' for the same expression, 'equal' when they are equal but no named
 * law fits, null when they are not the same set at all.
 */
export function identityLaw(a: SetExpr, b: SetExpr): SetLaw | null {
  if (!sameRegions(a, b).same) return null;
  if (structurallyEqual(a, b)) return 'identical';
  for (const t of templates()) {
    for (const [l, r] of [[a, b], [b, a]] as const) {
      const left = unify(t.a, l, new Map());
      if (left && unify(t.b, r, left)) return t.law;
    }
  }
  return 'equal';
}

// ---------------------------------------------------------------------------------------------
// counting

/** How many different elements. */
export const cardinality = (s: ReadonlySet<Elem> | readonly Elem[]): number => new Set(s).size;

/** 2^n: how many subsets an n-element set has (the empty set and the set itself included). */
export function powerSetSize(n: number): bigint {
  if (!Number.isInteger(n) || n < 0 || n > 10000) throw new RangeError('n must be a whole number from 0 to 10000');
  return 2n ** BigInt(n);
}

/** |A × B × …| = the product of the sizes (1 for no sets). */
export function cartesianProductSize(sizes: readonly number[]): bigint {
  return sizes.reduce((acc, n) => {
    if (!Number.isInteger(n) || n < 0) throw new RangeError('sizes must be whole numbers, 0 or more');
    return acc * BigInt(n);
  }, 1n);
}

/** The ordered pairs of A × B, A's elements in order and B's within each; null when there would be more than `max`. */
export function cartesianProduct(a: ReadonlySet<Elem> | readonly Elem[], b: ReadonlySet<Elem> | readonly Elem[], max = 100): [Elem, Elem][] | null {
  const xs = sortElems(a);
  const ys = sortElems(b);
  if (xs.length * ys.length > max) return null;
  return xs.flatMap((x) => ys.map((y): [Elem, Elem] => [x, y]));
}

/** Every subset, smallest first (and by position in the sorted elements within a size); null for more than 10 elements. */
export function subsetsOf(elems: ReadonlySet<Elem> | readonly Elem[], max: number = MAX_SUBSET_ELEMENTS): Elem[][] | null {
  const items = sortElems(elems);
  if (items.length > Math.min(max, MAX_SUBSET_ELEMENTS)) return null;
  const out: Elem[][] = [];
  const pick = (size: number, from: number, chosen: Elem[]): void => {
    if (chosen.length === size) { out.push([...chosen]); return; }
    for (let i = from; i < items.length; i += 1) {
      chosen.push(items[i]);
      pick(size, i + 1, chosen);
      chosen.pop();
    }
  };
  for (let size = 0; size <= items.length; size += 1) pick(size, 0, []);
  return out;
}

export interface IeSizes2 { a: number; b: number; ab: number; /** Everything under discussion, to count what is in neither set. */ total?: number }
export interface IeSizes3 { a: number; b: number; c: number; ab: number; ac: number; bc: number; abc: number; total?: number }
export interface IeRegion { mask: number; label: string; count: number }
export interface IeResult {
  sets: string[];
  /** |A ∪ B| or |A ∪ B ∪ C|. */
  union: number;
  /** What is in none of the sets; null when `total` was not given. */
  outside: number | null;
  /** How many elements lie in exactly each region (masks as in VennRegion), outside last when `total` is given. */
  regions: IeRegion[];
  /** false when the sizes cannot all be true together (a negative region count, a size that is not a whole number, a total that is too small). */
  consistent: boolean;
  /** The rule, e.g. "|A∪B| = |A| + |B| − |A∩B|". */
  formula: string;
  /** The numbers put in, then the answer: ["|A∪B| = 5 + 4 − 2", "= 7"]. */
  steps: string[];
}

/** |A ∪ B| = |A| + |B| − |A∩B| and the three-set version, with the size of every Venn region worked out. */
export function inclusionExclusion(s: IeSizes2 | IeSizes3): IeResult {
  const three = 'c' in s;
  const sets = three ? ['A', 'B', 'C'] : ['A', 'B'];
  let union: number;
  let counts: number[]; // by mask, from 1 up
  let formula: string;
  let steps: string[];
  const pos = (x: number) => (x < 0 ? `(${x})` : String(x));
  if (!three) {
    const { a, b, ab } = s;
    union = a + b - ab;
    counts = [b - ab, a - ab, ab]; // masks 01 (B only), 10 (A only), 11
    formula = '|A∪B| = |A| + |B| − |A∩B|';
    steps = [`|A∪B| = ${pos(a)} + ${pos(b)} − ${pos(ab)}`, `= ${union}`];
  } else {
    const t = s as IeSizes3;
    const { a, b, c, ab, ac, bc, abc } = t;
    union = a + b + c - ab - ac - bc + abc;
    counts = [c - ac - bc + abc, b - ab - bc + abc, bc - abc, a - ab - ac + abc, ac - abc, ab - abc, abc]; // masks 1..7
    formula = '|A∪B∪C| = |A| + |B| + |C| − |A∩B| − |A∩C| − |B∩C| + |A∩B∩C|';
    steps = [`|A∪B∪C| = ${pos(a)} + ${pos(b)} + ${pos(c)} − ${pos(ab)} − ${pos(ac)} − ${pos(bc)} + ${pos(abc)}`, `= ${union}`];
  }
  const regions: IeRegion[] = counts.map((count, i) => ({ mask: i + 1, label: regionLabel(i + 1, sets), count }));
  const total = s.total;
  const outside = total === undefined ? null : total - union;
  if (outside !== null) regions.push({ mask: 0, label: 'outside', count: outside });
  const given = Object.values(s).filter((x): x is number => typeof x === 'number');
  const consistent = given.every((x) => Number.isInteger(x) && x >= 0) && regions.every((r) => r.count >= 0);
  return { sets, union, outside, regions, consistent, formula, steps };
}

// ---------------------------------------------------------------------------------------------
// relations and functions

export type Pair = readonly [Elem, Elem];

export interface RelationWitness {
  /** Pairs that are in the relation and cause the failure. */
  given: Pair[];
  /** The pair that should be there and is not (null for antisymmetry, where the two given pairs are the problem). */
  missing: Pair | null;
}
export interface RelationCheck { holds: boolean; witness: RelationWitness | null }
export interface RelationProperties {
  /** The domain, sorted. */
  domain: Elem[];
  /** Pairs that mention something outside the domain; the checks leave them out. */
  outside: Pair[];
  /** Every x has (x, x). Witness: the x with no (x, x). */
  reflexive: RelationCheck;
  /** (x, y) gives (y, x). Witness: (x, y) given and (y, x) missing. */
  symmetric: RelationCheck;
  /** (x, y) and (y, x) only for x = y. Witness: both given with x ≠ y. */
  antisymmetric: RelationCheck;
  /** (x, y) and (y, z) give (x, z). Witness: both given and (x, z) missing. */
  transitive: RelationCheck;
  /** Reflexive, symmetric and transitive. */
  equivalence: boolean;
  /** Reflexive, antisymmetric and transitive. */
  partialOrder: boolean;
  /** The equivalence classes, each sorted, in order of their first element; null unless it is an equivalence. */
  classes: Elem[][] | null;
}

/** Which of the usual properties a relation on `domain` has, and for each one that fails, the first counterexample in sorted order. */
export function relationProperties(pairs: readonly Pair[], domain: ReadonlySet<Elem> | readonly Elem[]): RelationProperties {
  const dom = sortElems(domain);
  const inDomain = new Set(dom);
  const outside: Pair[] = [];
  const next = new Map<Elem, Set<Elem>>();
  for (const [x, y] of pairs) {
    if (!inDomain.has(x) || !inDomain.has(y)) { outside.push([x, y]); continue; }
    next.set(x, (next.get(x) ?? new Set()).add(y));
  }
  const has = (x: Elem, y: Elem) => next.get(x)?.has(y) === true;
  const holds = (): RelationCheck => ({ holds: true, witness: null });
  const fails = (given: Pair[], missing: Pair | null): RelationCheck => ({ holds: false, witness: { given, missing } });

  let reflexive = holds();
  for (const x of dom) if (!has(x, x)) { reflexive = fails([], [x, x]); break; }
  let symmetric = holds();
  let antisymmetric = holds();
  let transitive = holds();
  for (const x of dom) {
    for (const y of dom) {
      if (!has(x, y)) continue;
      if (symmetric.holds && !has(y, x)) symmetric = fails([[x, y]], [y, x]);
      if (antisymmetric.holds && x !== y && has(y, x)) antisymmetric = fails([[x, y], [y, x]], null);
      if (transitive.holds) {
        for (const z of dom) if (has(y, z) && !has(x, z)) { transitive = fails([[x, y], [y, z]], [x, z]); break; }
      }
    }
  }
  const equivalence = reflexive.holds && symmetric.holds && transitive.holds;
  let classes: Elem[][] | null = null;
  if (equivalence) {
    const placed = new Set<Elem>();
    classes = [];
    for (const x of dom) {
      if (placed.has(x)) continue;
      const cls = dom.filter((y) => has(x, y));
      cls.forEach((y) => placed.add(y));
      classes.push(cls);
    }
  }
  return { domain: dom, outside, reflexive, symmetric, antisymmetric, transitive, equivalence, partialOrder: reflexive.holds && antisymmetric.holds && transitive.holds, classes };
}

export type FunctionProblem =
  | { kind: 'outside-domain'; x: Elem }
  | { kind: 'two-images'; x: Elem; y1: Elem; y2: Elem }
  | { kind: 'outside-codomain'; x: Elem; y: Elem }
  | { kind: 'unmapped'; x: Elem };
export interface FunctionProperties {
  domain: Elem[];
  codomain: Elem[];
  /** Every element of the domain has exactly one image, and it is in the codomain. */
  isFunction: boolean;
  /** The first thing wrong when it is not a function (checked in the order outside-domain, two-images, outside-codomain, unmapped). */
  problem: FunctionProblem | null;
  /** No two inputs share an output. Witness: x1 ≠ x2 with the same image y. */
  injective: { holds: boolean; witness: { x1: Elem; x2: Elem; y: Elem } | null };
  /** Every element of the codomain is hit. Witness: a y that is not. */
  surjective: { holds: boolean; witness: { y: Elem } | null };
  /** A function that is injective and surjective. */
  bijective: boolean;
  /** The outputs actually reached, sorted. */
  image: Elem[];
  /** When bijective: the inverse as pairs (y, x), sorted by y. */
  inverse: [Elem, Elem][] | null;
}

/**
 * Injective / surjective / bijective for a rule from `domain` to `codomain`, given as pairs (x, f(x)) or a Map.
 * Pairs with an input outside the domain or an output outside the codomain are reported as a problem and left out
 * of the injective / surjective checks, which judge the pairs that remain.
 */
export function functionProperties(
  map: ReadonlyMap<Elem, Elem> | readonly Pair[],
  domain: ReadonlySet<Elem> | readonly Elem[],
  codomain: ReadonlySet<Elem> | readonly Elem[],
): FunctionProperties {
  const dom = sortElems(domain);
  const cod = sortElems(codomain);
  const inDom = new Set(dom);
  const inCod = new Set(cod);
  const pairs: Pair[] = [...(map instanceof Map ? map.entries() : (map as readonly Pair[]))].sort((p, q) => compareElems(p[0], q[0]) || compareElems(p[1], q[1]));
  const images = new Map<Elem, Elem[]>();
  const found: { first: FunctionProblem | null } = { first: null };
  const note = (p: FunctionProblem): void => { found.first ??= p; };
  const strays = pairs.filter(([x]) => !inDom.has(x));
  if (strays.length > 0) note({ kind: 'outside-domain', x: strays[0][0] });
  for (const [x, y] of pairs) {
    if (!inDom.has(x)) continue;
    const list = images.get(x) ?? [];
    if (!list.includes(y)) list.push(y);
    images.set(x, list);
  }
  for (const x of dom) { const ys = images.get(x) ?? []; if (ys.length > 1) { note({ kind: 'two-images', x, y1: ys[0], y2: ys[1] }); break; } }
  const badOut = pairs.find(([x, y]) => inDom.has(x) && !inCod.has(y));
  if (badOut) note({ kind: 'outside-codomain', x: badOut[0], y: badOut[1] });
  const unmapped = dom.find((x) => !images.has(x));
  if (unmapped !== undefined) note({ kind: 'unmapped', x: unmapped });

  const valid = pairs.filter(([x, y]) => inDom.has(x) && inCod.has(y));
  const owner = new Map<Elem, Elem>();
  let injective: FunctionProperties['injective'] = { holds: true, witness: null };
  for (const [x, y] of valid) {
    const prior = owner.get(y);
    if (prior !== undefined && prior !== x && injective.holds) injective = { holds: false, witness: { x1: prior, x2: x, y } };
    if (prior === undefined) owner.set(y, x);
  }
  const missed = cod.find((y) => !owner.has(y));
  const surjective: FunctionProperties['surjective'] = missed === undefined ? { holds: true, witness: null } : { holds: false, witness: { y: missed } };
  const problem = found.first;
  const isFunction = problem === null;
  const bijective = isFunction && injective.holds && surjective.holds;
  return {
    domain: dom, codomain: cod, isFunction, problem, injective, surjective, bijective,
    image: sortElems(valid.map(([, y]) => y)),
    inverse: bijective ? valid.map(([x, y]): [Elem, Elem] => [y, x]).sort((p, q) => compareElems(p[0], q[0])) : null,
  };
}
