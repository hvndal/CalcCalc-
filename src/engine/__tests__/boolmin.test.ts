import { cases, equalFormula, evaluate, formatFormula, lettersOf, parseFormula, type Formula } from '../logic';
import {
  canonicalCnf, canonicalDnf, entails, evaluateGates, findLaw, isFunctionallyComplete, kmap, maxterms, minimize, minimizeProduct, minterms,
  satisfy, simplifySteps, toGatesText, toNand, toNor, type GateNetlist,
} from '../boolmin';

const F = (text: string): Formula => {
  const r = parseFormula(text);
  if (!r.ok) throw new Error(`cannot read "${text}" at ${r.pos}`);
  return r.formula;
};
const v = (name: string): Formula => ({ k: 'var', name });

/** Small seeded generator: tests must not depend on Math.random. */
const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const randomFormula = (rng: () => number, letters: readonly string[], depth: number): Formula => {
  if (depth === 0 || rng() < 0.15) {
    const x = v(letters[Math.floor(rng() * letters.length)]);
    return rng() < 0.3 ? { k: 'not', a: x } : x;
  }
  if (rng() < 0.15) return { k: 'not', a: randomFormula(rng, letters, depth - 1) };
  const k = (['and', 'or', 'and', 'or', 'imp', 'iff'] as const)[Math.floor(rng() * 6)];
  return { k, a: randomFormula(rng, letters, depth - 1), b: randomFormula(rng, letters, depth - 1) };
};
const randomFormulas = (seed: number, count: number, letters: readonly string[], depth: number): Formula[] => {
  const rng = seeded(seed);
  return Array.from({ length: count }, () => randomFormula(rng, letters, depth));
};
/** f written out from a set of true rows (all letters present). */
const fromRows = (rows: readonly number[], letters: readonly string[]): Formula => {
  const n = letters.length;
  const term = (m: number): Formula => letters.map((l, j) => (((m >> (n - 1 - j)) & 1) === 1 ? v(l) : ({ k: 'not', a: v(l) } as Formula))).reduce((a, b) => ({ k: 'and', a, b }));
  if (rows.length === 0) return letters.map(v).reduce((a, b) => ({ k: 'and', a, b: { k: 'and', a: b, b: { k: 'not', a: b } } }));
  return rows.map(term).reduce((a, b) => ({ k: 'or', a, b }));
};
const sameFunction = (x: Formula | null, y: Formula, constant?: boolean): boolean => {
  const letters = lettersOf([y, ...(x ? [x] : [])]);
  return cases(letters).every((env) => (x ? evaluate(x, env) : constant) === evaluate(y, env));
};
const literals = (patterns: readonly string[]) => patterns.reduce((s, p) => s + [...p].filter((c) => c !== '-').length, 0);

describe('rows (minterms and maxterms)', () => {
  it('counts the first letter as the highest bit, true as 1', () => {
    expect(minterms(F('a ∧ b'))).toEqual([3]);
    expect(minterms(F('a ∧ ¬b'))).toEqual([2]);
    expect(minterms(F('a ∨ b'))).toEqual([1, 2, 3]);
    expect(minterms(F('a ∧ ¬b ∧ c'))).toEqual([5]);
  });
  it('follows the letter order it is given', () => {
    expect(minterms(F('a ∧ ¬b'), ['b', 'a'])).toEqual([1]);
    expect(minterms(F('a'), ['a', 'b'])).toEqual([2, 3]);
  });
  it('adds a letter of f that the given list left out', () => {
    expect(minterms(F('a ∧ c'), ['c'])).toEqual([3]); // the letters become c, a
    expect(minterms(F('a ∧ ¬c'), ['c'])).toEqual([1]); // c = 0, a = 1
  });
  it('maxterms are the other rows', () => {
    expect(maxterms(F('a ∧ b'))).toEqual([0, 1, 2]);
    expect(maxterms(F('a ∨ ¬a'))).toEqual([]);
    expect(minterms(F('a ↔ b')).concat(maxterms(F('a ↔ b'))).sort()).toEqual([0, 1, 2, 3]);
  });
  it('refuses more than six letters', () => {
    const big = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map(v).reduce((a: Formula, b: Formula): Formula => ({ k: 'and', a, b }));
    expect(() => minterms(big)).toThrow(RangeError);
    expect(() => minimize(big)).toThrow(RangeError);
  });
});

describe('minimize (sum of products)', () => {
  it('a·b + a·¬b is a', () => {
    const m = minimize(F('a ∧ b ∨ a ∧ ¬b'));
    expect(m.text).toBe('a');
    expect(m.sop).toEqual(v('a'));
    expect(m.primeImplicants.map((p) => p.pattern)).toEqual(['1-']);
    expect(m.kind).toBe('sometimes');
  });
  it('xor needs both terms, both essential', () => {
    const m = minimize(F('a ∧ ¬b ∨ ¬a ∧ b'));
    expect(m.text).toBe('a·¬b + ¬a·b');
    expect(m.primeImplicants.map((p) => p.pattern)).toEqual(['10', '01']);
    expect(m.essential).toEqual([0, 1]);
    expect(m.chosen).toEqual([0, 1]);
    expect(m.minterms).toEqual([1, 2]);
  });
  it('majority is ab + ac + bc', () => {
    const m = minimize(F('a ∧ b ∨ a ∧ c ∨ b ∧ c'));
    expect(m.text).toBe('a·b + a·c + b·c');
    expect(m.primeImplicants.map((p) => p.covers)).toEqual([[6, 7], [5, 7], [3, 7]]);
    expect(formatFormula(m.sop as Formula)).toBe('a ∧ b ∨ a ∧ c ∨ b ∧ c');
    expect(equalFormula(F(formatFormula(m.sop as Formula)), m.sop as Formula)).toBe(true);
  });
  it('shows the table pass by pass', () => {
    const m = minimize(F('a ∧ b ∨ a ∧ c ∨ b ∧ c'));
    expect(m.groups).toHaveLength(2);
    expect(m.groups[0].groups.map((g) => [g.ones, g.implicants.map((i) => i.pattern)])).toEqual([[2, ['011', '101', '110']], [3, ['111']]]);
    expect(m.groups[0].merges).toEqual([
      { a: '011', b: '111', to: '-11' },
      { a: '101', b: '111', to: '1-1' },
      { a: '110', b: '111', to: '11-' },
    ]);
    expect(m.groups[0].groups.flatMap((g) => g.implicants).every((i) => i.used)).toBe(true);
    expect(m.groups[1].groups[0].implicants.map((i) => [i.pattern, i.used])).toEqual([['-11', false], ['1-1', false], ['11-', false]]);
    expect(m.groups[1].merges).toEqual([]);
  });
  it('reports the steps by id', () => {
    const m = minimize(F('a ∧ b'));
    expect(m.steps.map((s) => s.id)).toEqual(['rows', 'primes', 'essential', 'cover', 'result']);
    expect(m.steps[0].text).toBe('Σm(3)');
    expect(m.steps[4].text).toBe('a·b');
  });
  it('knows tautologies', () => {
    const m = minimize(F('(p → q) ∧ (q → r) → (p → r)'));
    expect(m.kind).toBe('always');
    expect(m.sop).toBeNull();
    expect(m.text).toBe('1');
    expect(m.primeImplicants.map((p) => [p.pattern, p.text])).toEqual([['---', '1']]);
    expect(m.chosen).toEqual([0]);
  });
  it('knows contradictions', () => {
    const m = minimize(F('a ∧ ¬a'));
    expect(m.kind).toBe('never');
    expect(m.sop).toBeNull();
    expect(m.text).toBe('0');
    expect(m.primeImplicants).toEqual([]);
    expect(m.groups).toEqual([]);
    expect(m.chosen).toEqual([]);
  });
  it('handles one letter', () => {
    expect(minimize(F('a')).text).toBe('a');
    expect(minimize(F('¬a')).text).toBe('¬a');
    expect(minimize(F('¬¬a')).sop).toEqual(v('a'));
    const t = minimize(F('a ∨ ¬a'));
    expect([t.kind, t.text, t.primeImplicants[0].pattern]).toEqual(['always', '1', '-']);
  });
  it('picks a cover when no prime is essential (cyclic core): fewest terms', () => {
    const f = fromRows([0, 1, 2, 5, 6, 7], ['a', 'b', 'c']);
    const m = minimize(f);
    expect(m.primeImplicants).toHaveLength(6);
    expect(m.essential).toEqual([]);
    expect(m.chosen).toHaveLength(3);
    expect(literals(m.chosen.map((i) => m.primeImplicants[i].pattern))).toBe(6);
    expect(sameFunction(m.sop, f)).toBe(true);
  });
  it('is deterministic', () => {
    const f = fromRows([0, 1, 2, 5, 6, 7], ['a', 'b', 'c']);
    expect(minimize(f)).toEqual(minimize(f));
  });
  it('evaluates like the original on every row (random formulas, up to 4 letters)', () => {
    for (const f of randomFormulas(11, 80, ['a', 'b', 'c', 'd'], 4)) {
      const m = minimize(f);
      expect(sameFunction(m.sop, f, m.kind === 'always')).toBe(true);
      expect(m.kind === 'sometimes' || m.sop === null).toBe(true);
    }
  });
  it('is minimal: every one of the 256 three-letter functions matches an exhaustive search (terms, then letters)', () => {
    const letters = ['a', 'b', 'c'];
    const cubes = ['0', '1', '-'].flatMap((x) => ['0', '1', '-'].flatMap((y) => ['0', '1', '-'].map((z) => x + y + z)));
    const covers = (p: string) => [...Array(8).keys()].filter((m) => [...p].every((ch, j) => ch === '-' || Number(ch) === ((m >> (2 - j)) & 1)));
    const cubeRows = cubes.map((p) => ({ p, mask: covers(p).reduce((s, m) => s | (1 << m), 0), lits: literals([p]) }));
    const brute = (set: number): { terms: number; lits: number } => {
      const usable = cubeRows.filter((c) => (c.mask & ~set) === 0 && c.mask !== 0);
      let best = { terms: 99, lits: 99 };
      const go = (from: number, cover: number, terms: number, lits: number): void => {
        if (terms > best.terms) return;
        if (cover === set) { if (terms < best.terms || lits < best.lits) best = { terms, lits }; return; }
        if (terms === best.terms) return;
        for (let i = from; i < usable.length; i += 1) go(i + 1, cover | usable[i].mask, terms + 1, lits + usable[i].lits);
      };
      go(0, 0, 0, 0);
      return best;
    };
    for (let set = 0; set < 256; set += 1) {
      const rows = [...Array(8).keys()].filter((m) => (set >> m) & 1);
      const f = fromRows(rows, letters);
      const m = minimize(f);
      const got = { terms: m.kind === 'always' ? 1 : m.chosen.length, lits: m.kind === 'always' ? 0 : literals(m.chosen.map((i) => m.primeImplicants[i].pattern)) };
      expect(got).toEqual(set === 0 ? { terms: 0, lits: 0 } : set === 255 ? { terms: 1, lits: 0 } : brute(set));
      // the product of sums is the same search on the other rows
      const p = minimizeProduct(f);
      const other = 255 & ~set;
      const gotP = { terms: p.kind === 'never' ? 1 : p.chosen.length, lits: p.kind === 'never' ? 0 : literals(p.chosen.map((i) => p.primeImplicants[i].pattern)) };
      expect(gotP).toEqual(other === 0 ? { terms: 0, lits: 0 } : other === 255 ? { terms: 1, lits: 0 } : brute(other));
    }
  });
  it('six-letter parity needs all 32 terms', () => {
    const m = minimize(F('a ↔ b ↔ c ↔ d ↔ e ↔ f'));
    expect(m.minterms).toHaveLength(32);
    expect(m.chosen).toHaveLength(32);
    expect(m.essential).toHaveLength(32);
  });
  it('stays fast and right on random six-letter functions', () => {
    const rng = seeded(5);
    const started = Date.now();
    for (let i = 0; i < 12; i += 1) {
      const rows = [...Array(64).keys()].filter(() => rng() < 0.3 + 0.04 * i);
      const f = fromRows(rows, ['a', 'b', 'c', 'd', 'e', 'f']);
      const m = minimize(f);
      expect(sameFunction(m.sop, f, m.kind === 'always')).toBe(true);
    }
    expect(Date.now() - started).toBeLessThan(2500);
  });
});

describe('minimizeProduct (product of sums)', () => {
  it('xor is (a + b)·(¬a + ¬b)', () => {
    const m = minimizeProduct(F('a ∧ ¬b ∨ ¬a ∧ b'));
    expect(m.text).toBe('(a + b)·(¬a + ¬b)');
    expect(m.form).toBe('pos');
    expect(m.maxterms).toEqual([0, 3]);
    expect(formatFormula(m.pos as Formula)).toBe('(a ∨ b) ∧ (¬a ∨ ¬b)');
  });
  it('one clause needs no brackets, single letters stay bare', () => {
    expect(minimizeProduct(F('a ∨ b')).text).toBe('a + b');
    expect(minimizeProduct(F('a ∧ b')).text).toBe('a·b');
    expect(minimizeProduct(F('a')).text).toBe('a');
    expect(minimizeProduct(F('¬a')).text).toBe('¬a');
  });
  it('majority', () => {
    expect(minimizeProduct(F('a ∧ b ∨ a ∧ c ∨ b ∧ c')).text).toBe('(a + b)·(a + c)·(b + c)');
  });
  it('kind describes f, not its complement', () => {
    const t = minimizeProduct(F('a ∨ ¬a'));
    expect([t.kind, t.text, t.pos]).toEqual(['always', '1', null]);
    const c = minimizeProduct(F('a ∧ ¬a'));
    expect([c.kind, c.text, c.pos]).toEqual(['never', '0', null]);
    expect(minimizeProduct(F('a → b')).kind).toBe('sometimes');
  });
  it('evaluates like the original on every row (random formulas)', () => {
    for (const f of randomFormulas(23, 80, ['a', 'b', 'c', 'd'], 4)) {
      const m = minimizeProduct(f);
      expect(sameFunction(m.pos, f, m.kind === 'always')).toBe(true);
    }
  });
});

describe('canonical forms', () => {
  it('sum of minterms', () => {
    const d = canonicalDnf(F('a ↔ b'));
    expect(d.text).toBe('¬a·¬b + a·b');
    expect(d.shorthand).toBe('Σm(0, 3)');
    expect(d.rows).toEqual([0, 3]);
    expect(canonicalDnf(F('a ∧ b')).text).toBe('a·b');
  });
  it('product of maxterms', () => {
    const c = canonicalCnf(F('a ∧ ¬b ∨ ¬a ∧ b'));
    expect(c.text).toBe('(a + b)·(¬a + ¬b)');
    expect(c.shorthand).toBe('ΠM(0, 3)');
    expect(canonicalCnf(F('a ∨ b')).text).toBe('a + b');
    expect(canonicalCnf(F('a ∨ b')).shorthand).toBe('ΠM(0)');
  });
  it('uses the letters given, first = highest bit', () => {
    expect(canonicalDnf(F('a'), ['a', 'b']).shorthand).toBe('Σm(2, 3)');
    expect(canonicalDnf(F('a'), ['b', 'a']).shorthand).toBe('Σm(1, 3)');
  });
  it('has nothing to write for a contradiction (DNF) or a tautology (CNF)', () => {
    const d = canonicalDnf(F('a ∧ ¬a'));
    expect([d.text, d.shorthand, d.formula, d.kind]).toEqual(['0', 'Σm()', null, 'never']);
    const c = canonicalCnf(F('a ∨ ¬a'));
    expect([c.text, c.shorthand, c.formula, c.kind]).toEqual(['1', 'ΠM()', null, 'always']);
  });
  it('both are the same function as f (random formulas)', () => {
    for (const f of randomFormulas(31, 60, ['a', 'b', 'c'], 4)) {
      const d = canonicalDnf(f);
      const c = canonicalCnf(f);
      expect(sameFunction(d.formula, f, false)).toBe(true);
      expect(sameFunction(c.formula, f, true)).toBe(true);
      expect(d.rows.length + c.rows.length).toBe(2 ** d.letters.length);
    }
  });
});

describe('kmap', () => {
  it('lays out two letters', () => {
    const k = kmap(F('a ∧ b')) as NonNullable<ReturnType<typeof kmap>>;
    expect(k.rowLetters).toEqual(['a']);
    expect(k.colLetters).toEqual(['b']);
    expect(k.rowLabels).toEqual(['0', '1']);
    expect(k.colLabels).toEqual(['0', '1']);
    expect(k.cells).toEqual([[false, false], [false, true]]);
    expect(k.cellMinterm).toEqual([[0, 1], [2, 3]]);
  });
  it('lays out three letters in Gray code', () => {
    const k = kmap(F('a ∧ b ∨ ¬c')) as NonNullable<ReturnType<typeof kmap>>;
    expect([k.rowLetters, k.colLetters]).toEqual([['a'], ['b', 'c']]);
    expect(k.colLabels).toEqual(['00', '01', '11', '10']);
    expect(k.cellMinterm).toEqual([[0, 1, 3, 2], [4, 5, 7, 6]]);
    expect(k.cells).toEqual([[true, false, false, true], [true, false, true, true]]);
  });
  it('lays out four letters in Gray code on both sides', () => {
    const k = kmap(F('a ∧ b ∧ c ∧ ¬d ∨ d')) as NonNullable<ReturnType<typeof kmap>>;
    expect([k.rowLetters, k.colLetters]).toEqual([['a', 'b'], ['c', 'd']]);
    expect(k.rowLabels).toEqual(['00', '01', '11', '10']);
    expect(k.cellMinterm[2][3]).toBe(14);
    expect(k.cellMinterm.flat().sort((x, y) => x - y)).toEqual([...Array(16).keys()]);
    expect(k.cells[2][3]).toBe(true);
  });
  it('has no map for one, five or six letters', () => {
    expect(kmap(F('a'))).toBeNull();
    expect(kmap(F('a ∧ b ∧ c ∧ d ∧ e'))).toBeNull();
    expect(kmap(F('a ∧ b ∧ c ∧ d ∧ e ∧ f'))).toBeNull();
  });
  it('draws wrapping groups as rectangles', () => {
    const k = kmap(F('a ∧ b ∨ ¬c')) as NonNullable<ReturnType<typeof kmap>>;
    expect(k.groups.map((g) => g.text)).toEqual(['a·b', '¬c']);
    expect(k.groups[0].cells).toEqual([[1, 2], [1, 3]]);
    expect(k.groups[1].cells).toEqual([[0, 0], [0, 3], [1, 0], [1, 3]]);
    expect(k.groups[1].rect).toEqual({ row: 0, col: 3, height: 2, width: 2 });
  });
  it('wraps both ways for the four corners', () => {
    const k = kmap(F('¬b ∧ ¬d ∨ a ∧ b ∧ c ∧ d')) as NonNullable<ReturnType<typeof kmap>>;
    const corners = k.groups.find((g) => g.text === '¬b·¬d');
    expect(corners?.cells).toEqual([[0, 0], [0, 3], [3, 0], [3, 3]]);
    expect(corners?.rect).toEqual({ row: 3, col: 3, height: 2, width: 2 });
  });
  it('covers exactly the true cells, in power-of-two rectangles (random formulas, 2 to 4 letters)', () => {
    const rng = seeded(3);
    for (let t = 0; t < 90; t += 1) {
      const letters = ['a', 'b', 'c', 'd'].slice(0, 2 + (t % 3));
      const f = randomFormula(rng, letters, 4);
      const k = kmap(f);
      if (!k) continue; // the formula dropped a letter and left fewer than two
      const rowN = k.rowLabels.length;
      const colN = k.colLabels.length;
      const covered = new Set<string>();
      for (const g of k.groups) {
        expect([1, 2, 4, 8, 16]).toContain(g.cells.length);
        const rect = new Set<string>();
        for (let i = 0; i < g.rect.height; i += 1) for (let j = 0; j < g.rect.width; j += 1) rect.add(`${(g.rect.row + i) % rowN},${(g.rect.col + j) % colN}`);
        expect(rect).toEqual(new Set(g.cells.map(([r, c]) => `${r},${c}`)));
        g.cells.forEach(([r, c]) => { expect(k.cells[r][c]).toBe(true); covered.add(`${r},${c}`); });
      }
      const trueCells = k.cells.flatMap((row, r) => row.flatMap((x, c) => (x ? [`${r},${c}`] : [])));
      expect([...covered].sort()).toEqual(trueCells.sort());
    }
  });
  it('one full group for a tautology, none for a contradiction', () => {
    const t = kmap(F('a ∨ ¬a ∨ b')) as NonNullable<ReturnType<typeof kmap>>;
    expect(t.kind).toBe('always');
    expect(t.groups).toHaveLength(1);
    expect(t.groups[0].text).toBe('1');
    expect(t.groups[0].cells).toHaveLength(4);
    const c = kmap(F('a ∧ ¬a ∧ b')) as NonNullable<ReturnType<typeof kmap>>;
    expect(c.groups).toEqual([]);
  });
});

/** The text of a step, with ⊤ and ⊥ spelled so the parser can read it. */
const readStep = (text: string): Formula => F(text.replace(/⊤/g, '(z ∨ ¬z)').replace(/⊥/g, '(z ∧ ¬z)'));

describe('simplifySteps', () => {
  it('a·b + a·¬b becomes a, by named laws', () => {
    const s = simplifySteps(F('a ∧ b ∨ a ∧ ¬b'));
    expect(s.text).toBe('a');
    expect(s.result).toEqual(v('a'));
    expect(s.method).toBe('laws');
    expect(s.steps.map((x) => x.law)).toEqual(['distributive', 'complement', 'identity']);
    expect(s.steps[0].from).toBe('a ∧ b ∨ a ∧ ¬b');
    expect(s.steps[0].to).toBe('a ∧ (b ∨ ¬b)');
    expect(s.steps[1].sub).toEqual({ from: 'b ∨ ¬b', to: '⊤' });
    expect(s.steps[2].to).toBe('a');
  });
  it('leaves a formula that is already simple alone', () => {
    const s = simplifySteps(F('a ∧ b'));
    expect(s.steps).toEqual([]);
    expect(s.result).toEqual(F('a ∧ b'));
    expect(simplifySteps(F('a → b')).steps).toEqual([]);
  });
  it('names the single-law cases', () => {
    expect(simplifySteps(F('¬¬a')).steps.map((x) => x.law)).toEqual(['double-negation']);
    expect(simplifySteps(F('a ∨ a ∧ b')).steps.map((x) => x.law)).toEqual(['absorption']);
    expect(simplifySteps(F('a ∧ a')).steps.map((x) => x.law)).toEqual(['idempotent']);
    expect(simplifySteps(F('(a → b) ∧ (b → a)')).steps.map((x) => x.law)).toEqual(['biconditional']);
    expect(simplifySteps(F('(a → b) ∧ (b → a)')).text).toBe('a ↔ b');
  });
  it('pushes ¬ back out with De Morgan', () => {
    const s = simplifySteps(F('¬(¬a ∨ ¬b)'));
    expect(s.text).toBe('a ∧ b');
    expect(s.steps.map((x) => x.law)).toContain('de-morgan');
  });
  it('a ∨ ¬a·b is a ∨ b in three steps', () => {
    const s = simplifySteps(F('a ∨ ¬a ∧ b'));
    expect(s.text).toBe('a ∨ b');
    expect(s.steps.map((x) => x.law)).toEqual(['distributive', 'complement', 'identity']);
  });
  it('turns a contradiction into ⊥ and a tautology into ⊤', () => {
    const c = simplifySteps(F('a ∧ ¬a'));
    expect([c.text, c.result, c.kind]).toEqual(['⊥', null, 'never']);
    expect(c.steps.map((x) => x.law)).toEqual(['complement']);
    const t = simplifySteps(F('(p → q) ∧ (q → r) → (p → r)'));
    expect([t.text, t.result, t.kind]).toEqual(['⊤', null, 'always']);
  });
  it('shows a reordering first when the operands were not in the stable order', () => {
    const s = simplifySteps(F('b ∧ a'));
    expect(s.steps.map((x) => x.law)).toEqual(['commutative']);
    expect(s.text).toBe('a ∧ b');
    expect(simplifySteps(F('a ∧ (b ∧ c)')).steps.map((x) => x.law)).toEqual(['associative']);
  });
  it('keeps every step chained and equivalent, and ends equivalent to the input (random formulas)', () => {
    for (const f of randomFormulas(41, 14, ['a', 'b', 'c'], 3)) {
      const s = simplifySteps(f);
      expect(s.steps.length).toBeLessThanOrEqual(40);
      expect(sameFunction(s.result, f, s.kind === 'always')).toBe(true);
      s.steps.forEach((step, i) => {
        expect(sameFunction(readStep(step.from), f)).toBe(true);
        expect(sameFunction(readStep(step.to), f)).toBe(true);
        if (i > 0) expect(step.from).toBe(s.steps[i - 1].to);
      });
      if (s.steps.length > 0) {
        expect(s.steps[0].from).toBe(s.method === 'laws' && s.steps[0].law === 'associative' ? formatFormula(f) : s.steps[0].from);
        expect(s.steps[s.steps.length - 1].to).toBe(s.text);
      }
    }
  });
  it('falls back to Quine-McCluskey as one step when the laws would not get as far', () => {
    const f = fromRows([0, 1, 2, 5, 6, 7], ['a', 'b', 'c']);
    const s = simplifySteps(f);
    expect(sameFunction(s.result, f)).toBe(true);
    if (s.method === 'quine-mccluskey') expect(s.steps.map((x) => x.law)).toEqual(['quine-mccluskey']);
  });
  it('does not blow up on a long chain of ↔', () => {
    for (const count of [12, 45]) {
      const f = F(Array.from({ length: count }, (_, i) => 'abc'[i % 3]).join(' ↔ '));
      const started = Date.now();
      const s = simplifySteps(f);
      expect(Date.now() - started).toBeLessThan(2000);
      expect(sameFunction(s.result, f, s.kind === 'always')).toBe(true);
      expect(s.steps.length).toBeLessThanOrEqual(40);
    }
  });
});

const allowed = (net: GateNetlist, ops: string[]) => net.gates.every((g) => ops.includes(g.op) && g.inputs.length === (g.op === 'NOT' ? 1 : 2));
const seen = (net: GateNetlist) => net.gates.every((g, i) => g.id === `g${i + 1}` && g.inputs.every((x) => /^[a-z]$/.test(x) || net.gates.slice(0, i).some((h) => h.id === x)));

describe('gates', () => {
  it('NAND: and, or, not', () => {
    const and = toNand(F('a ∧ b'));
    expect(and.gateCount).toBe(2);
    expect(and.lines).toEqual(['g1 = NAND(a, b)', 'g2 = NAND(g1, g1)']);
    expect(and.text).toBe('NAND(NAND(a, b), NAND(a, b))');
    expect(and.output).toBe('g2');
    expect(toNand(F('a ∨ b')).gateCount).toBe(3);
    expect(toNand(F('a ∨ b')).text).toBe('NAND(NAND(a, a), NAND(b, b))');
    expect(toNand(F('¬a')).text).toBe('NAND(a, a)');
  });
  it('a bare letter needs no gate; ¬(a ∧ b) is one NAND; a → b is two', () => {
    const bare = toNand(F('a'));
    expect([bare.gateCount, bare.text, bare.output]).toEqual([0, 'a', 'a']);
    expect(toNand(F('¬(a ∧ b)')).gateCount).toBe(1);
    expect(toNand(F('¬¬a')).gateCount).toBe(0);
    expect(toNand(F('a → b')).gateCount).toBe(2);
    expect(toNand(F('a ↔ b')).gateCount).toBe(5);
  });
  it('NOR: and, or, iff', () => {
    expect(toNor(F('a ∨ b')).gateCount).toBe(2);
    expect(toNor(F('a ∨ b')).text).toBe('NOR(NOR(a, b), NOR(a, b))');
    expect(toNor(F('a ∧ b')).gateCount).toBe(3);
    expect(toNor(F('a ↔ b')).gateCount).toBe(4);
    expect(toNor(F('¬(a ∨ b)')).gateCount).toBe(1);
  });
  it('lists AND / OR / NOT gates in evaluation order, sharing equal gates', () => {
    const g = toGatesText(F('a ∧ ¬b'));
    expect(g.lines).toEqual(['g1 = NOT(b)', 'g2 = AND(a, g1)']);
    expect(g.output).toBe('g2');
    expect(toGatesText(F('a ∧ b ∨ a ∧ b')).gateCount).toBe(2);
    expect(toGatesText(F('a ↔ b')).lines).toEqual(['g1 = AND(a, b)', 'g2 = NOT(a)', 'g3 = NOT(b)', 'g4 = AND(g2, g3)', 'g5 = OR(g1, g4)']);
  });
  it('uses only the gates it says and only two inputs; ids run g1, g2, … with inputs defined earlier', () => {
    for (const f of randomFormulas(51, 40, ['a', 'b', 'c'], 4)) {
      const nand = toNand(f);
      const nor = toNor(f);
      const basic = toGatesText(f);
      expect(allowed(nand, ['NAND'])).toBe(true);
      expect(allowed(nor, ['NOR'])).toBe(true);
      expect(allowed(basic, ['AND', 'OR', 'NOT'])).toBe(true);
      [nand, nor, basic].forEach((net) => expect(seen(net)).toBe(true));
    }
  });
  it('the circuits compute f (random formulas)', () => {
    for (const f of randomFormulas(61, 80, ['a', 'b', 'c', 'd'], 4)) {
      const nets = [toNand(f), toNor(f), toGatesText(f)];
      for (const env of cases(lettersOf([f]))) {
        const want = evaluate(f, env);
        nets.forEach((net) => expect(evaluateGates(net, env)).toBe(want));
      }
    }
  });
  it('copes with a deeply nested ↔ chain', () => {
    const f = F(Array.from({ length: 40 }, (_, i) => 'abc'[i % 3]).join(' ↔ '));
    const net = toNand(f);
    expect(net.gateCount).toBeLessThan(500);
    expect(net.text.length).toBeLessThan(5000);
    for (const env of cases(['a', 'b', 'c'])) expect(evaluateGates(net, env)).toBe(evaluate(f, env));
  });
});

describe('functional completeness', () => {
  it('NAND and NOR alone are enough', () => {
    expect(isFunctionallyComplete(['nand'])).toBe(true);
    expect(isFunctionallyComplete(['nor'])).toBe(true);
  });
  it('and/or/not combinations', () => {
    expect(isFunctionallyComplete(['and', 'not'])).toBe(true);
    expect(isFunctionallyComplete(['or', 'not'])).toBe(true);
    expect(isFunctionallyComplete(['imp', 'not'])).toBe(true);
    expect(isFunctionallyComplete(['and', 'or'])).toBe(false);
    expect(isFunctionallyComplete(['and', 'or', 'imp'])).toBe(false);
  });
  it('the linear and the one-gate failures', () => {
    expect(isFunctionallyComplete(['xor', 'iff', 'not'])).toBe(false);
    expect(isFunctionallyComplete(['not'])).toBe(false);
    expect(isFunctionallyComplete(['imp'])).toBe(false);
    expect(isFunctionallyComplete(['imp', 'xor'])).toBe(true);
    expect(isFunctionallyComplete([])).toBe(false);
  });
});

describe('findLaw', () => {
  const law = (a: string, b: string) => findLaw(F(a), F(b));
  it('names the textbook laws', () => {
    expect(law('¬(p ∧ q)', '¬p ∨ ¬q')).toEqual({ equivalent: true, law: 'de-morgan' });
    expect(law('¬p ∧ ¬q', '¬(p ∨ q)')).toEqual({ equivalent: true, law: 'de-morgan' });
    expect(law('p ∧ (q ∨ r)', '(p ∧ q) ∨ (p ∧ r)')).toEqual({ equivalent: true, law: 'distributive' });
    expect(law('(q ∨ r) ∧ p', 'p ∧ q ∨ p ∧ r')).toEqual({ equivalent: true, law: 'distributive' });
    expect(law('p ∨ (q ∧ r)', '(p ∨ q) ∧ (p ∨ r)')).toEqual({ equivalent: true, law: 'distributive' });
    expect(law('p ∨ p ∧ q', 'p')).toEqual({ equivalent: true, law: 'absorption' });
    expect(law('p → q', '¬q → ¬p')).toEqual({ equivalent: true, law: 'contrapositive' });
    expect(law('p → q', '¬p ∨ q')).toEqual({ equivalent: true, law: 'implication' });
    expect(law('¬¬p', 'p')).toEqual({ equivalent: true, law: 'double-negation' });
    expect(law('p ↔ q', '(p → q) ∧ (q → p)')).toEqual({ equivalent: true, law: 'biconditional' });
    expect(law('p ∧ q → r', 'p → (q → r)')).toEqual({ equivalent: true, law: 'exportation' });
    expect(law('¬(p → q)', 'p ∧ ¬q')).toEqual({ equivalent: true, law: 'negated-implication' });
    expect(law('(p ∧ q) ∧ r', 'p ∧ (q ∧ r)')).toEqual({ equivalent: true, law: 'associative' });
    expect(law('p ∧ q', 'q ∧ p')).toEqual({ equivalent: true, law: 'commutative' });
    expect(law('p ∨ p', 'p')).toEqual({ equivalent: true, law: 'idempotent' });
  });
  it('says identical, both-always, both-never or just equivalent', () => {
    expect(law('p ∧ q', 'p & q')).toEqual({ equivalent: true, law: 'identical' });
    expect(law('p ∨ ¬p', 'q → q')).toEqual({ equivalent: true, law: 'both-tautologies' });
    expect(law('p ∧ ¬p', 'q ∧ ¬q')).toEqual({ equivalent: true, law: 'both-contradictions' });
    expect(law('p ∨ ¬p ∧ q', 'p ∨ q')).toEqual({ equivalent: true, law: 'equivalent' });
  });
  it('gives a case where two formulas differ', () => {
    const r = law('a → b', 'b → a');
    expect(r).toEqual({ equivalent: false, counterexample: { env: { a: true, b: false }, a: false, b: true } });
    const s = law('a', 'a ∧ b');
    expect(s).toEqual({ equivalent: false, counterexample: { env: { a: true, b: false }, a: true, b: false } });
  });
  it('a law either way round', () => {
    expect(law('¬p ∨ ¬q', '¬(p ∧ q)')).toEqual({ equivalent: true, law: 'de-morgan' });
  });
  it('is null when the two use more than six letters together', () => {
    expect(findLaw(F('a ∧ b ∧ c ∧ d'), F('e ∨ f ∨ g'))).toBeNull();
  });
});

describe('satisfy and entails', () => {
  it('lists every satisfying assignment and one model', () => {
    const s = satisfy(F('a ∧ b'));
    expect(s.models).toEqual([{ a: true, b: true }]);
    expect([s.count, s.total, s.model, s.kind]).toEqual([1, 4, { a: true, b: true }, 'sometimes']);
    const o = satisfy(F('a ∨ b'));
    expect(o.models).toHaveLength(3);
    expect(o.model).toEqual({ a: true, b: true });
  });
  it('has no model for a contradiction and all of them for a tautology', () => {
    const c = satisfy(F('a ∧ ¬a'));
    expect([c.model, c.models, c.kind]).toEqual([null, [], 'never']);
    const t = satisfy(F('a ∨ ¬a'));
    expect([t.count, t.kind]).toEqual([2, 'always']);
  });
  it('stays within 64 rows', () => {
    const s = satisfy(F('a ∨ b ∨ c ∨ d ∨ e ∨ f'));
    expect([s.total, s.count, s.models.length]).toEqual([64, 63, 63]);
  });
  it('entails: valid arguments have no counterexample', () => {
    const r = entails([F('p → q'), F('p')], F('q')) as NonNullable<ReturnType<typeof entails>>;
    expect([r.valid, r.counterexample, r.vacuous]).toEqual([true, null, false]);
  });
  it('entails: invalid arguments hand back the first counterexample row', () => {
    const r = entails([F('p → q'), F('q')], F('p')) as NonNullable<ReturnType<typeof entails>>;
    expect(r.valid).toBe(false);
    expect(r.counterexample?.env).toEqual({ p: false, q: true });
    expect(r.counterexample?.conclusion).toBe(false);
    expect(r.counterexample?.allPremises).toBe(true);
  });
  it('entails: contradictory premises prove anything, vacuously; no premises = tautology test', () => {
    const r = entails([F('a'), F('¬a')], F('b')) as NonNullable<ReturnType<typeof entails>>;
    expect([r.valid, r.vacuous]).toEqual([true, true]);
    expect(entails([], F('a ∨ ¬a'))?.valid).toBe(true);
    expect(entails([], F('a'))?.valid).toBe(false);
  });
  it('entails is null past six letters', () => {
    expect(entails([F('a ∧ b ∧ c ∧ d')], F('e ∧ f ∧ g'))).toBeNull();
  });
  it('the textbook tautology: (a → b) ∧ (b → c) → (a → c)', () => {
    expect(minimize(F('(a → b) ∧ (b → c) → (a → c)')).kind).toBe('always');
    expect(satisfy(F('(a → b) ∧ (b → c) → (a → c)')).count).toBe(8);
  });
});
