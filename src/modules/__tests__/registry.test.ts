import en from '../../i18n/locales/en.json';
import { calculate } from '../../engine/parse';
import { parseIngredientLine } from '../../engine/cooking';
import { combineLengths } from '../../features/build';
import { parseWhole } from '../../features/school';
import { parseBinaryExample, parseFractionText } from '../examples';
import { GROUPS, MODULES, PRO_FEATURES, availableByGroup, availableModules, getModule, isProFeature, type ModuleDef } from '../registry';

// The project has no @types/node, so the two Node bits this test needs are declared here.
declare const __dirname: string;
const fs = jest.requireActual<{ existsSync(p: string): boolean }>('fs');
const routeFile = (m: ModuleDef) => `${__dirname}/../../../app${m.route}.tsx`;
const enText = (key: string): unknown => key.split('.').reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined), en);
const examplesOf = (id: Parameters<typeof getModule>[0]) => getModule(id).examples.map((k) => enText(k) as string);

describe('module registry', () => {
  it('has unique ids and unique routes', () => {
    expect(new Set(MODULES.map((m) => m.id)).size).toBe(MODULES.length);
    expect(new Set(MODULES.map((m) => m.route)).size).toBe(MODULES.length);
    for (const m of MODULES) expect(m.route).toBe(`/${m.id}`);
  });

  it('gives every module exactly three distinct examples, a title, a blurb and a how line', () => {
    for (const m of MODULES) {
      expect(m.examples).toHaveLength(3);
      expect(new Set(m.examples).size).toBe(3);
      for (const k of [m.titleKey, m.blurbKey, m.howKey, ...m.examples]) expect(k).toMatch(/^[a-z]+(\.[A-Za-z0-9]+)+$/);
    }
  });

  it('puts every module in a known group', () => {
    const groups = GROUPS.map((g) => g.id);
    for (const m of MODULES) expect(groups).toContain(m.group);
    expect(groups).toEqual(['everyday', 'study']);
  });

  it('marks a module available exactly when its route file exists in app/', () => {
    for (const m of MODULES) {
      // flip `available` in registry.ts in the same change that adds or removes app/<id>.tsx
      expect([m.id, fs.existsSync(routeFile(m))]).toEqual([m.id, m.available]);
    }
  });

  it('lists today\'s modules, in home order, and hides the planned ones', () => {
    expect(availableModules().map((m) => m.id)).toEqual(['calculator', 'cooking', 'build', 'money', 'loans', 'dates', 'health', 'school', 'grades', 'discrete', 'lab']);
    const byGroup = availableByGroup();
    expect(byGroup.map((g) => g.group)).toEqual(['everyday', 'study']);
    expect(byGroup[0].modules.map((m) => m.id)).toEqual(['calculator', 'cooking', 'build', 'money', 'loans', 'dates', 'health', 'school']);
    expect(byGroup[1].modules.map((m) => m.id)).toEqual(['grades', 'discrete', 'lab']);
    for (const id of ['fractions', 'calc101', 'calc102', 'calc103'] as const) expect(getModule(id).available).toBe(false);
    expect(getModule('discrete').pro).toBe(true);
    expect(getModule('lab').pro).toBe(true);
    expect(getModule('calculator').pro).toBeUndefined();
  });

  it('loans, dates, health (BMI) and grades are free modules; only parts of loans are Pro', () => {
    for (const id of ['loans', 'dates', 'health', 'grades'] as const) expect(getModule(id).pro).toBeUndefined();
    expect(getModule('loans').proFeatures).toEqual(PRO_FEATURES);
    for (const id of ['dates', 'health', 'grades', 'money'] as const) expect(getModule(id).proFeatures).toBeUndefined();
    expect([getModule('loans').group, getModule('dates').group, getModule('health').group, getModule('grades').group]).toEqual(['everyday', 'everyday', 'everyday', 'study']);
  });

  it('names the Pro parts of loans in one place', () => {
    expect([...PRO_FEATURES]).toEqual(['amortization', 'extra-payments', 'rent-vs-buy']);
    expect(isProFeature('rent-vs-buy')).toBe(true);
    expect(isProFeature('amortization')).toBe(true);
    expect(isProFeature('loan-payment')).toBe(false);
    expect(isProFeature('')).toBe(false);
  });

  it('has English text for every key of an available module and for both group headings', () => {
    for (const g of GROUPS) expect(typeof enText(g.titleKey)).toBe('string');
    for (const m of availableModules()) {
      for (const k of [m.titleKey, m.blurbKey, m.howKey, ...m.examples]) {
        expect([k, typeof enText(k)]).toEqual([k, 'string']);
        expect((enText(k) as string).trim()).not.toBe('');
      }
    }
  });
});

describe('example helpers', () => {
  it('splits a binary example at the spaced operator', () => {
    expect(parseBinaryExample('3/4 + 5/6')).toEqual({ a: '3/4', op: '+', b: '5/6' });
    expect(parseBinaryExample('7/8 − 1/2')).toEqual({ a: '7/8', op: '-', b: '1/2' });
    expect(parseBinaryExample('2/3 ÷ 4/9')).toEqual({ a: '2/3', op: '÷', b: '4/9' });
    expect(parseBinaryExample('5\' 3 3/8" + 2\' 4 1/2"')).toEqual({ a: '5\' 3 3/8"', op: '+', b: '2\' 4 1/2"' });
    expect(parseBinaryExample('prime factors of 360')).toBeNull();
    expect(parseBinaryExample('3/4+5/6')).toBeNull();
  });
  it('reads a fraction or a whole number', () => {
    expect(parseFractionText('3/4')).toEqual(['3', '4']);
    expect(parseFractionText(' 5 ')).toEqual(['5', '1']);
    expect(parseFractionText('1 1/2')).toBeNull();
    expect(parseFractionText('x/2')).toBeNull();
  });
});

// The "?" examples are applied to the screens as text, so the English ones must be readable by those screens.
describe('English examples fit the screens they fill', () => {
  it('calculator: every example evaluates, and has no decimal mark (so it reads in every number syntax)', () => {
    for (const text of examplesOf('calculator')) {
      expect([text, calculate(text).ok]).toEqual([text, true]);
      expect(text).not.toMatch(/[.,]/);
    }
  });
  it('cooking: every example is a recipe whose first line has an amount', () => {
    for (const text of examplesOf('cooking')) {
      const lines = text.split('\n');
      expect(lines.length).toBeGreaterThanOrEqual(2);
      expect(parseIngredientLine(lines[0]).qty).not.toBeNull();
    }
  });
  it('build: every example is two lengths joined by + or −', () => {
    for (const text of examplesOf('build')) {
      const b = parseBinaryExample(text);
      expect(b && (b.op === '+' || b.op === '-')).toBe(true);
      expect(combineLengths(b!.a, b!.b, b!.op as '+' | '-', 16).status).toBe('ok');
    }
  });
  it('school: every example is two whole-number fractions and an operator', () => {
    for (const text of examplesOf('school')) {
      const b = parseBinaryExample(text);
      expect(b).not.toBeNull();
      for (const side of [b!.a, b!.b]) {
        const f = parseFractionText(side);
        expect(f).not.toBeNull();
        expect(parseWhole(f![0])).not.toBeNull();
        expect(parseWhole(f![1])).not.toBe(0n);
      }
    }
  });
});
