import { differentiate, gradient, integrate, nthDerivative, parseExpr, type Rule, type Step } from '../../../engine/calculus';
import en from '../../../i18n/locales/en.json';
import { EXAMPLE_SECTIONS, isSection, SECTIONS } from '../sections';
import { FIRST_RULES, RULE_OPS, stepKeys, stepLine, type Op } from '../words';

const at = (key: string): unknown => key.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], en);
const has = (key: string) => typeof at(key) === 'string';

const CORPUS = [
  '5', 'x', 'x^3', '3 x^2', 'x^2 + x + 1', 'x^2 sin(x)', 'x e^x sin(x)', 'sin(x)/x', 'sin(x^2)', '2^x', 'x^x', 'ln(x)',
  'atan(x)', 'abs(x)', 'sqrt(1 - x^2)', '1/x', '1/(2x+1)', '(2x+1)^5', 'e^(3x)', 'cos(x)', 'tan(x)', '1/(x^2-1)', '2x e^(x^2)',
  'x ln(x)', 'sin(x)^3', 'cos(x)^2', 'tan(x)^2', 'sin(x)^4', 'e^x sin(x)', 'x^2 e^x', 'x cos(x)', '1/(x^2+1)', 'sin(x) cos(x)',
];

describe('plain words for every rule', () => {
  it('has a name and words for each rule id and operation', () => {
    for (const [rule, ops] of Object.entries(RULE_OPS)) {
      expect({ rule, ok: has(`lab.f.rule.${rule}`) }).toEqual({ rule, ok: true });
      for (const op of ops) expect({ key: `${op}.${rule}`, ok: has(`lab.steps.${op}.${rule}`) }).toEqual({ key: `${op}.${rule}`, ok: true });
    }
    for (const r of FIRST_RULES) expect(has(`lab.steps.first.${r}`)).toBe(true);
  });

  it('every step the engine returns is covered without the fallback', () => {
    const seen: [Op, Step][] = [];
    for (const text of CORPUS) {
      const e = parseExpr(text)!;
      expect(e).not.toBeNull();
      for (const s of differentiate(e).steps) seen.push(['d', s]);
      for (const s of nthDerivative(e, 2).steps) seen.push(['d', s]);
      for (const s of integrate(e)?.steps ?? []) seen.push(['i', s]);
    }
    for (const s of gradient(parseExpr('x^2 y + sin(x y)', ['x', 'y'])!, ['x', 'y'])[0].steps) seen.push(['d', s]);
    for (const [op, s] of seen) expect([op, s.rule, stepKeys(op, s.rule, 0, 2).words]).toEqual([op, s.rule, `lab.steps.${op}.${s.rule}`]);
    expect(new Set(seen.map(([, s]) => s.rule)).size).toBeGreaterThan(15);
  });

  it('falls back cleanly for a rule it does not know', () => {
    const k = stepKeys('d', 'nonsense' as Rule, 1, 3);
    expect(k.words).toBe('lab.steps.fallback');
    for (const key of Object.values(k)) expect(has(key)).toBe(true);
  });

  it('says why first, why now, or why this rule', () => {
    expect(stepKeys('d', 'product', 0, 3)).toEqual({ words: 'lab.steps.d.product', whyTitle: 'lab.steps.whyFirst', why: 'lab.steps.first.product' });
    expect(stepKeys('d', 'power', 0, 3).why).toBe('lab.steps.first.whole');
    expect(stepKeys('d', 'power', 1, 3)).toMatchObject({ whyTitle: 'lab.steps.whyNow', why: 'lab.steps.inside' });
    expect(stepKeys('d', 'repeat', 1, 2).why).toBe('lab.steps.nextOrder');
    expect(stepKeys('d', 'power', 0, 1)).toMatchObject({ whyTitle: 'lab.steps.whyRule', why: 'lab.steps.only' });
  });

  it('replaces the English sentences the engine puts in a working line', () => {
    const head = gradient(parseExpr('x y', ['x', 'y'])!, ['x', 'y'])[0].steps[0];
    expect(stepLine(head, (k) => k, 'HOLD')).toBe(`${head.from}  →  HOLD`);
    for (const text of ['e^x sin(x)', 'sin(x)^3', 'cos(x)^2']) {
      for (const s of integrate(parseExpr(text)!)!.steps) expect(stepLine(s, () => 'T')).not.toMatch(/integrate by parts|identities sin/);
    }
  });
});

describe('lab sections', () => {
  it('knows its eight sections and where the three examples go', () => {
    expect(SECTIONS).toHaveLength(8);
    expect(EXAMPLE_SECTIONS).toEqual(['calculus', 'primes', 'digits']);
    expect(isSection('primes')).toBe(true);
    expect(isSection('nope')).toBe(false);
    expect(isSection(undefined)).toBe(false);
    for (const s of SECTIONS) expect(has(`lab.index.modes.${s}`)).toBe(true);
  });
});
