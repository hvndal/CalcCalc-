import {
  appendSymbol, eraseSymbol, cases, checkArgument, equalFormula, evaluate, formatFormula, lettersOf, parseFormula, prettify, sayFormula, splitArgument, truthTable,
  MAX_LETTERS, SLIPS, VALID_FORMS, type Formula, type LogicWords,
} from '../logic';

const F = (text: string): Formula => {
  const r = parseFormula(text);
  if (!r.ok) throw new Error(`cannot read "${text}" at ${r.pos}`);
  return r.formula;
};
const check = (premises: string[], conclusion: string) => {
  const out = checkArgument(premises.map(F), F(conclusion));
  if (!out) throw new Error('too many letters');
  return out;
};

describe('reading formulas', () => {
  it('reads the symbols and the keyboard spellings as the same thing', () => {
    expect(equalFormula(F('p → q'), F('p -> q'))).toBe(true);
    expect(equalFormula(F('p → q'), F('p => q'))).toBe(true);
    expect(equalFormula(F('¬p ∧ q ∨ r'), F('!p & q | r'))).toBe(true);
    expect(equalFormula(F('p ↔ q'), F('p <-> q'))).toBe(true);
  });
  it('binds ¬ tightest, then ∧, ∨, →, ↔', () => {
    expect(formatFormula(F('¬p ∧ q'))).toBe('¬p ∧ q');
    expect(equalFormula(F('p ∨ q ∧ r'), F('p ∨ (q ∧ r)'))).toBe(true);
    expect(equalFormula(F('p ∧ q → r'), F('(p ∧ q) → r'))).toBe(true);
    expect(equalFormula(F('p → q ↔ r'), F('(p → q) ↔ r'))).toBe(true);
  });
  it('groups → to the right and the others to the left', () => {
    expect(equalFormula(F('p → q → r'), F('p → (q → r)'))).toBe(true);
    expect(equalFormula(F('p ∧ q ∧ r'), F('(p ∧ q) ∧ r'))).toBe(true);
    expect(equalFormula(F('p → q → r'), F('(p → q) → r'))).toBe(false);
  });
  it('says where an unfinished line stops', () => {
    expect(parseFormula('')).toEqual({ ok: false, code: 'empty', pos: 0 });
    expect(parseFormula('   ')).toEqual({ ok: false, code: 'empty', pos: 0 });
    expect(parseFormula('p →')).toEqual({ ok: false, code: 'syntax', pos: 3 });
    expect(parseFormula('(p ∧ q')).toEqual({ ok: false, code: 'syntax', pos: 6 });
    expect(parseFormula('p q')).toEqual({ ok: false, code: 'syntax', pos: 2 });
    expect(parseFormula('p + q')).toEqual({ ok: false, code: 'syntax', pos: 2 });
    expect(parseFormula('P')).toEqual({ ok: false, code: 'syntax', pos: 0 });
  });
  it('stops at six letters', () => {
    expect(parseFormula('a ∧ b ∧ c ∧ d ∧ e ∧ f').ok).toBe(true);
    expect(parseFormula('a ∧ b ∧ c ∧ d ∧ e ∧ f ∧ g')).toEqual({ ok: false, code: 'too-many-letters', pos: 0 });
    expect(MAX_LETTERS).toBe(6);
  });
  it('writes a formula back so that reading it again gives the same formula', () => {
    for (const text of ['p', '¬¬p', '¬(p ∧ q)', 'p → q → r', '(p → q) → r', 'p ∧ (q ∨ r)', '(p ↔ q) ↔ r', 'p ↔ (q ↔ r)', '(p → q) ↔ (¬q → ¬p)', '¬(p → q) ∨ r ∧ ¬s']) {
      const f = F(text);
      expect(equalFormula(F(formatFormula(f)), f)).toBe(true);
    }
    expect(formatFormula(F('((p)) -> (q)'))).toBe('p → q');
    expect(formatFormula(F('p ↔ (q ↔ r)'))).toBe('p ↔ (q ↔ r)');
    expect(formatFormula(F('(p → q) → r'))).toBe('(p → q) → r');
  });
  it('prettify turns keyboard spellings into symbols and leaves the rest alone', () => {
    expect(prettify('p -> q')).toBe('p → q');
    expect(prettify('p <-> !q & r | s')).toBe('p ↔ ¬q ∧ r ∨ s');
    expect(prettify('p → q')).toBe('p → q');
  });
});

describe('truth values', () => {
  it('lists every case, all true first', () => {
    expect(cases(['p', 'q'])).toEqual([{ p: true, q: true }, { p: true, q: false }, { p: false, q: true }, { p: false, q: false }]);
    expect(cases(['a', 'b', 'c'])).toHaveLength(8);
    expect(cases([])).toEqual([{}]);
  });
  it('if/then is false only when the if-part is true and the then-part is false', () => {
    expect(cases(['p', 'q']).map((e) => evaluate(F('p → q'), e))).toEqual([true, false, true, true]);
  });
  it('the other connectives', () => {
    const col = (text: string) => cases(['p', 'q']).map((e) => evaluate(F(text), e));
    expect(col('p ∧ q')).toEqual([true, false, false, false]);
    expect(col('p ∨ q')).toEqual([true, true, true, false]);
    expect(col('p ↔ q')).toEqual([true, false, false, true]);
    expect(col('¬p')).toEqual([false, false, true, true]);
  });
  it('sorts formulas into always, never and sometimes true', () => {
    expect(truthTable(F('p ∨ ¬p')).kind).toBe('always');
    expect(truthTable(F('(p → q) ↔ (¬q → ¬p)')).kind).toBe('always');
    expect(truthTable(F('p ∧ ¬p')).kind).toBe('never');
    const t = truthTable(F('p → q'));
    expect([t.kind, t.trueCount, t.rows.length, t.letters]).toEqual(['sometimes', 3, 4, ['p', 'q']]);
  });
  it('finds the letters in a to z order', () => {
    expect(lettersOf([F('r → p'), F('q')])).toEqual(['p', 'q', 'r']);
  });
});

describe('arguments', () => {
  it('modus ponens follows, and one case carries it', () => {
    const out = check(['p → q', 'p'], 'q');
    expect(out.valid).toBe(true);
    expect(out.form).toBe('modus-ponens');
    expect(out.supporting).toEqual([0]);
    expect(out.counterexamples).toEqual([]);
    expect(out.rows[0]).toEqual({ env: { p: true, q: true }, premises: [true, true], conclusion: true, allPremises: true });
  });
  it('affirming the consequent does not follow, and the case that breaks it is returned', () => {
    const out = check(['p → q', 'q'], 'p');
    expect(out.valid).toBe(false);
    expect(out.form).toBe('affirming-the-consequent');
    expect(out.counterexamples).toEqual([2]);
    expect(out.rows[2]).toEqual({ env: { p: false, q: true }, premises: [true, true], conclusion: false, allPremises: true });
  });
  it('names the other shapes, whichever order the starting lines are in', () => {
    expect(check(['¬q', 'p → q'], '¬p').form).toBe('modus-tollens');
    expect(check(['p → q', 'q → r'], 'p → r').form).toBe('hypothetical-syllogism');
    expect(check(['q → r', 'p → q'], 'p → r').form).toBe('hypothetical-syllogism');
    expect(check(['p ∨ q', '¬p'], 'q').form).toBe('disjunctive-syllogism');
    expect(check(['¬q', 'p ∨ q'], 'p').form).toBe('disjunctive-syllogism');
    expect(check(['p → q'], '¬q → ¬p').form).toBe('contraposition');
    expect(check(['p → q', '¬p'], '¬q').form).toBe('denying-the-antecedent');
  });
  it('recognises a shape when its parts are whole formulas, not just letters', () => {
    expect(check(['(p ∧ q) → (r ∨ s)', 'p ∧ q'], 'r ∨ s').form).toBe('modus-ponens');
    expect(check(['(p ∧ q) → r', 'r'], 'p ∧ q').form).toBe('affirming-the-consequent');
  });
  it('a valid-form name is only given to an argument that follows, a slip name only to one that does not', () => {
    for (const [premises, conclusion] of [
      [['p → q', 'p'], 'q'], [['p → q', 'q'], 'p'], [['p → p', 'p'], 'p'], [['p → q', '¬p'], '¬q'],
      [['p ∨ q', '¬p'], 'q'], [['p → q', 'q → r'], 'p → r'], [['p ↔ q', 'q'], 'p'], [['p ∧ ¬p'], 'q'],
    ] as const) {
      const out = check([...premises], conclusion);
      if (out.form && VALID_FORMS.includes(out.form)) expect(out.valid).toBe(true);
      if (out.form && SLIPS.includes(out.form)) expect(out.valid).toBe(false);
    }
    // the same shape as affirming the consequent, but it does follow here, so it is not called a slip
    expect(check(['p → p', 'p'], 'p')).toMatchObject({ valid: true, form: 'modus-ponens' });
  });
  it('unnamed arguments are still judged by trying every case', () => {
    expect(check(['p ↔ q', 'q'], 'p')).toMatchObject({ valid: true, form: null });
    expect(check(['p ∨ q', 'p'], '¬q')).toMatchObject({ valid: false, form: null, counterexamples: [0] });
    expect(check(['p → q', 'q → r', 'r → s'], 'p → s')).toMatchObject({ valid: true, form: null });
  });
  it('starting lines that can never all hold: it follows, with no case behind it', () => {
    const out = check(['p', '¬p'], 'q');
    expect([out.valid, out.supporting, out.counterexamples]).toEqual([true, [], []]);
  });
  it('validity agrees with the definition on every small argument over p and q', () => {
    const pool = ['p', 'q', '¬p', '¬q', 'p → q', 'q → p', 'p ∧ q', 'p ∨ q', 'p ↔ q'];
    for (const a of pool) for (const b of pool) for (const c of pool) {
      const out = check([a, b], c);
      const broken = cases(['p', 'q']).some((e) => evaluate(F(a), e) && evaluate(F(b), e) && !evaluate(F(c), e));
      expect(out.valid).toBe(!broken);
      expect(out.counterexamples.length > 0).toBe(broken);
    }
  });
  it('refuses more letters than it can show', () => {
    expect(checkArgument(['a', 'b', 'c', 'd'].map(F), F('e ∧ f ∧ g'))).toBeNull();
  });
});

describe('in words', () => {
  const w: LogicWords = {
    not: (a) => `not ${a}`,
    and: (a, b) => `${a} and ${b}`,
    or: (a, b) => `${a} or ${b}`,
    imp: (a, b) => `if ${a}, then ${b}`,
    iff: (a, b) => `${a} exactly when ${b}`,
  };
  const names: Record<string, string> = { p: 'it rains', q: 'the street is wet' };
  const say = (text: string) => sayFormula(F(text), (l) => names[l] ?? l, w);
  it('uses the person\'s own sentences', () => {
    expect(say('p → q')).toBe('if it rains, then the street is wet');
    expect(say('¬q')).toBe('not the street is wet');
    expect(say('p')).toBe('it rains');
  });
  it('keeps the grouping with brackets, and falls back to the letter when it has no sentence', () => {
    expect(say('(p ∧ q) → r')).toBe('if (it rains and the street is wet), then r');
    expect(say('¬(p ∨ q)')).toBe('not (it rains or the street is wet)');
  });
});

describe('written-out arguments', () => {
  it('splits starting lines from the last line', () => {
    expect(splitArgument('p → q, p ∴ q')).toEqual({ premises: ['p → q', 'p'], conclusion: 'q' });
    expect(splitArgument('p ∨ q,¬p∴q')).toEqual({ premises: ['p ∨ q', '¬p'], conclusion: 'q' });
  });
  it('a text without ∴ is one formula', () => {
    expect(splitArgument(' (p → q) ↔ (¬q → ¬p) ')).toEqual({ premises: ['(p → q) ↔ (¬q → ¬p)'], conclusion: null });
  });
});

describe('typing with the symbol keys', () => {
  const type = (...keys: string[]) => keys.reduce(appendSymbol, '');
  it('spaces go around the two-sided connectives only', () => {
    expect(type('p', '→', 'q')).toBe('p → q');
    expect(type('p', '→', '¬', 'q')).toBe('p → ¬q');
    expect(type('¬', '(', 'p', '∧', 'q', ')')).toBe('¬(p ∧ q)');
    expect(type('(', 'p', '→', 'q', ')', '↔', '(', '¬', 'q', '→', '¬', 'p', ')')).toBe('(p → q) ↔ (¬q → ¬p)');
  });
  it('whatever is typed with the keys reads back as typed', () => {
    for (const keys of [['p', '∨', 'q'], ['¬', '¬', 'p'], ['(', 'p', ')', '∧', 'r']]) expect(parseFormula(type(...keys)).ok).toBe(true);
  });
  it('erase takes off one symbol and its space', () => {
    expect(eraseSymbol('p → q')).toBe('p →');
    expect(eraseSymbol('p →')).toBe('p');
    expect(eraseSymbol('p')).toBe('');
    expect(eraseSymbol('')).toBe('');
  });
});
