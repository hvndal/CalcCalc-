import en from '../../../i18n/locales/en.json';
import { STEP_RULES, explain } from '../../../engine/explain';
import { calculate, formatValue } from '../../../engine';
import { EN, resolveNumberSyntax } from '../../../engine/numberSyntax';
import { ballparkText, WHY_IDS } from '../../assist';

const at = (key: string): unknown => key.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], en);
const text = (key: string) => {
  const v = at(key);
  return typeof v === 'string' ? v.trim() : '';
};

describe('every reason the app can show has its words', () => {
  it.each([...STEP_RULES])('step rule "%s" has a name and a plain-words why', (rule) => {
    expect(text(`steps.rule.${rule}.name`)).not.toBe('');
    expect(text(`steps.rule.${rule}.why`)).not.toBe('');
  });

  it.each([...WHY_IDS])('why-card "%s" has a situation, a name and what it does', (id) => {
    expect(text(`assist.why.${id}.when`)).not.toBe('');
    expect(text(`assist.why.${id}.name`)).not.toBe('');
    expect(text(`assist.why.${id}.does`)).not.toBe('');
  });

  it('a why never talks about being wrong, scores or time', () => {
    const all = JSON.stringify([at('steps'), at('assist')]).toLowerCase();
    for (const word of ['wrong', 'incorrect', 'mistake', 'score', 'hurry', 'quick', 'timer', 'fail']) expect(all).not.toContain(word);
  });
});

describe('the working, as shown', () => {
  it('2 + 3 × 4: times first, then plus, ending on the calculator\'s own answer', () => {
    const out = explain('2 + 3 × 4', { syntax: EN });
    if (!out.ok) throw new Error('expected steps');
    expect(out.steps.map((s) => [s.tie ?? s.rule, s.operation, s.result])).toEqual([
      ['times-divide', '3 × 4', '12'],
      ['plus-minus', '2 + 12', '14'],
    ]);
    const direct = calculate('2 + 3 × 4', { syntax: EN });
    if (!direct.ok) throw new Error('expected a value');
    expect(formatValue(out.value, EN).plain).toBe(formatValue(direct.value, EN).plain);
  });
});

describe('rough answer', () => {
  const rough = (expr: string, syntax = EN) => {
    const r = calculate(expr, { syntax });
    return r.ok ? ballparkText(r.value, syntax) : 'ERR';
  };
  it('rounds to a number that is easy to hold', () => {
    expect(rough('437')).toBe('400');
    expect(rough('1437')).toBe('1,400');
    expect(rough('14370')).toBe('14,000');
    expect(rough('86.40 × 1.18 ÷ 3')).toBe('30');
    expect(rough('123456789 × 98765')).toBe('12,000,000,000,000');
    expect(rough('1/32')).toBe('0.03'); // a decimal, never a fraction
  });
  it('is written in the user\'s number format', () => {
    const de = resolveNumberSyntax('de');
    expect(rough('14370', de)).toBe('14.000');
  });
  it('says nothing when it would add nothing', () => {
    expect(rough('7')).toBeNull();
    expect(rough('400')).toBeNull();
    expect(rough('3 + 4')).toBeNull();
  });
});

describe('modes cannot change an answer', () => {
  it('nothing in the engine reads settings, modes, assist or React', () => {
    const fs = jest.requireActual<{ readdirSync(p: string): string[]; readFileSync(p: string, enc: 'utf8'): string }>('fs');
    const dir = 'src/engine'; // jest runs from the project root
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.ts'));
    expect(files.length).toBeGreaterThan(5);
    for (const f of files) {
      const src = fs.readFileSync(`${dir}/${f}`, 'utf8');
      const imports = [...src.matchAll(/from\s+'([^']+)'/g)].map((m) => m[1]);
      for (const from of imports) {
        // the engine only ever imports its own files
        expect({ file: f, from, ok: from.startsWith('./') }).toEqual({ file: f, from, ok: true });
      }
    }
  });
});
