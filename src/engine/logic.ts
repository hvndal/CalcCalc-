/**
 * Propositional logic: read a formula, build its truth table, and check whether an argument follows.
 *
 * Pure and exact (booleans only, every case enumerated). No prose: the UI looks up its own words
 * from the ids returned here (`ArgumentForm`, `FormulaKind`, error codes).
 *
 * Writing: letters a to z are statements. Operators, with the plain-keyboard spellings that are
 * also accepted:
 *     ¬  not        !  ~
 *     ∧  and        &
 *     ∨  or         |
 *     →  if/then    ->  =>
 *     ↔  exactly when   <->  <=>
 * Binding, tightest first: ¬, ∧, ∨, →, ↔. → groups to the right (p → q → r is p → (q → r)),
 * the others to the left. Brackets override.
 */

export type Formula =
  | { k: 'var'; name: string }
  | { k: 'not'; a: Formula }
  | { k: 'and' | 'or' | 'imp' | 'iff'; a: Formula; b: Formula };

export type LogicErrorCode = 'empty' | 'syntax' | 'too-many-letters';
export type ParseResult = { ok: true; formula: Formula } | { ok: false; code: LogicErrorCode; pos: number };

/** 6 letters = 64 rows: the most a phone screen can show and the most anyone reads. */
export const MAX_LETTERS = 6;
export const MAX_FORMULA_LENGTH = 200;

type Tok = { t: 'var'; name: string; pos: number } | { t: 'not' | 'and' | 'or' | 'imp' | 'iff' | '(' | ')'; pos: number };

const SPELLINGS: readonly [string, Tok['t']][] = [
  ['<->', 'iff'], ['<=>', 'iff'], ['↔', 'iff'], ['⇔', 'iff'],
  ['->', 'imp'], ['=>', 'imp'], ['→', 'imp'], ['⇒', 'imp'],
  ['¬', 'not'], ['!', 'not'], ['~', 'not'],
  ['∧', 'and'], ['&', 'and'],
  ['∨', 'or'], ['|', 'or'],
  ['(', '('], [')', ')'],
];

function tokenize(text: string): Tok[] | { pos: number } {
  const out: Tok[] = [];
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (/\s/.test(ch)) { i += 1; continue; }
    if (ch >= 'a' && ch <= 'z') {
      // letters are single: "pq" is not a statement, it is a missing operator
      out.push({ t: 'var', name: ch, pos: i });
      i += 1;
      continue;
    }
    const hit = SPELLINGS.find(([s]) => text.startsWith(s, i));
    if (!hit) return { pos: i };
    out.push({ t: hit[1], pos: i } as Tok);
    i += hit[0].length;
  }
  return out;
}

/** Reads one formula. `pos` in an error is the index in `text` where reading stopped. */
export function parseFormula(text: string): ParseResult {
  if (text.length > MAX_FORMULA_LENGTH) return { ok: false, code: 'syntax', pos: MAX_FORMULA_LENGTH };
  const toks = tokenize(text);
  if (!Array.isArray(toks)) return { ok: false, code: 'syntax', pos: toks.pos };
  if (toks.length === 0) return { ok: false, code: 'empty', pos: 0 };
  let i = 0;
  let failAt = -1;
  const peek = () => toks[i];
  const fail = (): null => { if (failAt < 0) failAt = peek()?.pos ?? text.length; return null; };

  const atom = (): Formula | null => {
    const tk = peek();
    if (!tk) return fail();
    if (tk.t === 'var') { i += 1; return { k: 'var', name: tk.name }; }
    if (tk.t === 'not') { i += 1; const a = atom(); return a && { k: 'not', a }; }
    if (tk.t === '(') {
      i += 1;
      const inner = iff();
      if (!inner) return null;
      if (peek()?.t !== ')') return fail();
      i += 1;
      return inner;
    }
    return fail();
  };
  const left = (next: () => Formula | null, op: 'and' | 'or' | 'iff') => (): Formula | null => {
    let a = next();
    while (a && peek()?.t === op) {
      i += 1;
      const b = next();
      if (!b) return null;
      a = { k: op, a, b };
    }
    return a;
  };
  const and = left(atom, 'and');
  const or = left(and, 'or');
  const imp = (): Formula | null => {
    const a = or();
    if (!a || peek()?.t !== 'imp') return a;
    i += 1;
    const b = imp(); // right-grouping
    return b && { k: 'imp', a, b };
  };
  const iff: () => Formula | null = left(imp, 'iff');

  const formula = iff();
  if (!formula) return { ok: false, code: 'syntax', pos: failAt };
  if (i < toks.length) return { ok: false, code: 'syntax', pos: toks[i].pos };
  if (lettersOf([formula]).length > MAX_LETTERS) return { ok: false, code: 'too-many-letters', pos: 0 };
  return { ok: true, formula };
}

/** The letters used, a to z order, each once. */
export function lettersOf(formulas: readonly Formula[]): string[] {
  const seen = new Set<string>();
  const walk = (f: Formula): void => {
    if (f.k === 'var') seen.add(f.name);
    else if (f.k === 'not') walk(f.a);
    else { walk(f.a); walk(f.b); }
  };
  formulas.forEach(walk);
  return [...seen].sort();
}

export type Env = Readonly<Record<string, boolean>>;

export function evaluate(f: Formula, env: Env): boolean {
  switch (f.k) {
    case 'var': return env[f.name] === true;
    case 'not': return !evaluate(f.a, env);
    case 'and': return evaluate(f.a, env) && evaluate(f.b, env);
    case 'or': return evaluate(f.a, env) || evaluate(f.b, env);
    case 'imp': return !evaluate(f.a, env) || evaluate(f.b, env);
    case 'iff': return evaluate(f.a, env) === evaluate(f.b, env);
  }
}

/** Every case, in the order textbooks print them: all true first, all false last. */
export function cases(letters: readonly string[]): Env[] {
  const n = letters.length;
  const out: Env[] = [];
  for (let row = 0; row < 2 ** n; row += 1) {
    const env: Record<string, boolean> = {};
    letters.forEach((name, j) => { env[name] = ((row >> (n - 1 - j)) & 1) === 0; });
    out.push(env);
  }
  return out;
}

const RANK: Record<Formula['k'], number> = { iff: 1, imp: 2, or: 3, and: 4, not: 5, var: 6 };
const SYMBOL = { and: '∧', or: '∨', imp: '→', iff: '↔' } as const;

/** Writes a formula back in symbols with the fewest brackets that keep its meaning. parseFormula(formatFormula(f)) equals f. */
export function formatFormula(f: Formula): string {
  if (f.k === 'var') return f.name;
  if (f.k === 'not') return `¬${RANK[f.a.k] < RANK.not ? `(${formatFormula(f.a)})` : formatFormula(f.a)}`;
  const mine = RANK[f.k];
  const side = (x: Formula, isRight: boolean) => {
    // → groups right, the rest left: brackets are needed on the other side when the ranks tie
    const tieNeedsBrackets = f.k === 'imp' ? !isRight : isRight;
    const bracket = RANK[x.k] < mine || (RANK[x.k] === mine && tieNeedsBrackets);
    return bracket ? `(${formatFormula(x)})` : formatFormula(x);
  };
  return `${side(f.a, false)} ${SYMBOL[f.k]} ${side(f.b, true)}`;
}

/** How to put each connective into words. `not` and friends receive the already-worded parts. */
export interface LogicWords {
  not: (a: string) => string;
  and: (a: string, b: string) => string;
  or: (a: string, b: string) => string;
  imp: (a: string, b: string) => string;
  iff: (a: string, b: string) => string;
}

/**
 * The formula in the person's own sentences: p → q with p = "it rains", q = "the street is wet"
 * reads "if it rains, then the street is wet". A part that is itself built from two parts is put
 * in brackets so the grouping survives in words.
 */
export function sayFormula(f: Formula, nameOf: (letter: string) => string, w: LogicWords): string {
  const part = (x: Formula): string => {
    const s = sayFormula(x, nameOf, w);
    return x.k === 'var' || x.k === 'not' ? s : `(${s})`;
  };
  switch (f.k) {
    case 'var': return nameOf(f.name);
    case 'not': return w.not(part(f.a));
    default: return w[f.k](part(f.a), part(f.b));
  }
}

export const equalFormula = (x: Formula, y: Formula): boolean => {
  if (x.k !== y.k) return false;
  if (x.k === 'var') return x.name === (y as typeof x).name;
  if (x.k === 'not') return equalFormula(x.a, (y as typeof x).a);
  return equalFormula(x.a, (y as typeof x).a) && equalFormula(x.b, (y as typeof x).b);
};

// ---------------------------------------------------------------------------------------------
// one formula

export type FormulaKind = 'always' | 'never' | 'sometimes';

export interface TruthTable {
  letters: string[];
  rows: { env: Env; value: boolean }[];
  kind: FormulaKind;
  /** In how many rows it is true. */
  trueCount: number;
}

export function truthTable(f: Formula): TruthTable {
  const letters = lettersOf([f]);
  const rows = cases(letters).map((env) => ({ env, value: evaluate(f, env) }));
  const trueCount = rows.filter((r) => r.value).length;
  return { letters, rows, trueCount, kind: trueCount === rows.length ? 'always' : trueCount === 0 ? 'never' : 'sometimes' };
}

// ---------------------------------------------------------------------------------------------
// arguments

/** Named shapes. The first group always follows; the second group are the well-known slips that do not. */
export type ArgumentForm =
  | 'modus-ponens' | 'modus-tollens' | 'hypothetical-syllogism' | 'disjunctive-syllogism' | 'contraposition'
  | 'affirming-the-consequent' | 'denying-the-antecedent';
export const VALID_FORMS: readonly ArgumentForm[] = ['modus-ponens', 'modus-tollens', 'hypothetical-syllogism', 'disjunctive-syllogism', 'contraposition'];
export const SLIPS: readonly ArgumentForm[] = ['affirming-the-consequent', 'denying-the-antecedent'];

export interface ArgumentRow {
  env: Env;
  premises: boolean[];
  conclusion: boolean;
  /** Every starting line is true in this case. */
  allPremises: boolean;
}

export interface ArgumentCheck {
  letters: string[];
  rows: ArgumentRow[];
  /** It follows: there is no case with every starting line true and the last line false. */
  valid: boolean;
  /** Row indexes where every starting line is true (the only cases that matter). Empty = the lines can never all hold. */
  supporting: number[];
  /** Row indexes that break it: every starting line true, last line false. Empty exactly when `valid`. */
  counterexamples: number[];
  /** The named shape, when it has one. A valid-form name is only given to an argument that follows, a slip name only to one that does not. */
  form: ArgumentForm | null;
}

const isNotOf = (x: Formula, of: Formula) => x.k === 'not' && equalFormula(x.a, of);

function nameOfForm(premises: readonly Formula[], conclusion: Formula, valid: boolean): ArgumentForm | null {
  const c = conclusion;
  if (premises.length === 1) {
    const [p] = premises;
    // A → B, so ¬B → ¬A
    if (valid && p.k === 'imp' && c.k === 'imp' && isNotOf(c.a, p.b) && isNotOf(c.b, p.a)) return 'contraposition';
    return null;
  }
  if (premises.length !== 2) return null;
  for (const [x, y] of [[premises[0], premises[1]], [premises[1], premises[0]]] as const) {
    if (x.k === 'imp') {
      if (valid) {
        if (equalFormula(y, x.a) && equalFormula(c, x.b)) return 'modus-ponens';
        if (isNotOf(y, x.b) && isNotOf(c, x.a)) return 'modus-tollens';
        if (y.k === 'imp' && c.k === 'imp' && equalFormula(x.b, y.a) && equalFormula(c.a, x.a) && equalFormula(c.b, y.b)) return 'hypothetical-syllogism';
      } else {
        if (equalFormula(y, x.b) && equalFormula(c, x.a)) return 'affirming-the-consequent';
        if (isNotOf(y, x.a) && isNotOf(c, x.b)) return 'denying-the-antecedent';
      }
    }
    if (valid && x.k === 'or') {
      if (isNotOf(y, x.a) && equalFormula(c, x.b)) return 'disjunctive-syllogism';
      if (isNotOf(y, x.b) && equalFormula(c, x.a)) return 'disjunctive-syllogism';
    }
  }
  return null;
}

/**
 * Does the last line follow from the starting lines? Checked the only honest way: every case is
 * tried. Returns null when the argument uses more than MAX_LETTERS letters.
 */
export function checkArgument(premises: readonly Formula[], conclusion: Formula): ArgumentCheck | null {
  const letters = lettersOf([...premises, conclusion]);
  if (letters.length > MAX_LETTERS) return null;
  const rows: ArgumentRow[] = cases(letters).map((env) => {
    const p = premises.map((f) => evaluate(f, env));
    return { env, premises: p, conclusion: evaluate(conclusion, env), allPremises: p.every(Boolean) };
  });
  const supporting = rows.flatMap((r, i) => (r.allPremises ? [i] : []));
  const counterexamples = supporting.filter((i) => !rows[i].conclusion);
  const valid = counterexamples.length === 0;
  return { letters, rows, valid, supporting, counterexamples, form: nameOfForm(premises, conclusion, valid) };
}

/** Turns plain-keyboard spellings into the symbols as someone types: "p -> q" becomes "p → q". */
export function prettify(text: string): string {
  return text
    .replace(/<->|<=>|⇔/g, '↔')
    .replace(/->|=>|⇒/g, '→')
    .replace(/[!~]/g, '¬')
    .replace(/&/g, '∧')
    .replace(/\|/g, '∨');
}

/**
 * Splits a written-out argument, "p → q, p ∴ q", into its starting lines and its last line.
 * A text without ∴ is a single formula (for the truth table): `conclusion` is null.
 */
export function splitArgument(text: string): { premises: string[]; conclusion: string | null } {
  const cut = text.indexOf('∴');
  if (cut < 0) return { premises: [text.trim()], conclusion: null };
  return {
    premises: text.slice(0, cut).split(',').map((s) => s.trim()).filter(Boolean),
    conclusion: text.slice(cut + 1).trim(),
  };
}

/**
 * What a symbol key adds to a line: spaces go around the two-sided connectives and nowhere else,
 * so tapping p, →, ¬, q gives "p → ¬q" and tapping ¬, (, p, ∧, q, ) gives "¬(p ∧ q)".
 */
export function appendSymbol(current: string, symbol: string): string {
  const cur = current.trimEnd();
  if (!cur) return symbol;
  if (symbol === ')') return cur + symbol;
  const last = cur[cur.length - 1];
  return last === '(' || last === '¬' ? cur + symbol : `${cur} ${symbol}`;
}

/** Takes the last symbol off a line, with the space before it. */
export function eraseSymbol(current: string): string {
  return Array.from(current.trimEnd()).slice(0, -1).join('').trimEnd();
}

