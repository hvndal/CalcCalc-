// Lead-owned golden tests: the contract in docs/ENGINE_API.md. Agents must not edit this file.
import { Rat } from '../src/engine/rat';
import { calculate } from '../src/engine/parse';
import { formatValue, parseNumber } from '../src/engine/format';
import { resolveNumberSyntax, EN } from '../src/engine/numberSyntax';
import type { Value } from '../src/engine/value';
import { REGIONS, convert, regionFor } from '../src/engine/units';
import { parseIngredientLine, scaleLine, toKitchenFraction, convertIngredient } from '../src/engine/cooking';
import { parseLength, formatFeetInches, splitLength } from '../src/engine/length';
import { tipSplit, discount, roundMinor } from '../src/engine/money';
import { fractionSteps, toMixed, repeatingToFraction } from '../src/engine/school';
import { parsePoly, derivative, antiderivative, definiteIntegral, formatPoly, tangentLine, piDigits, primeFactors, modPow, modInv, det, inverse } from '../src/engine/lab';

const R = (s: string) => Rat.of(s);
const val = (s: string, o?: Parameters<typeof calculate>[1]): Value => {
  const r = calculate(s, o);
  if (!r.ok) throw new Error(`${s}: ${r.code}`);
  return r.value;
};
const rat = (s: string, o?: Parameters<typeof calculate>[1]) => { const v = val(s, o); if (v.kind !== 'rat') throw new Error(`${s}: not rat (${v.kind})`); return v.r.toString(); };
const err = (s: string) => { const r = calculate(s); return r.ok ? 'ok' : r.code; };

describe('calculator: exact arithmetic', () => {
  test.each([
    ['1/3+1/4', '7/12'], ['0.1+0.2', '3/10'], ['2^10', '1024'], ['2^-2', '1/4'], ['(1+2)*3', '9'], ['2(3+4)', '14'],
    ['1 1/2 + 1/2', '2'], ['1½*2', '3'], ['10 mod 3', '1'], ['-7 mod 3', '2'], ['5!', '120'], ['0!', '1'],
    ['sqrt(9)', '3'], ['sqrt(1/4)', '1/2'], ['sqrt(2)*sqrt(2)', '2'], ['1/3*3', '1'], ['7÷2', '7/2'], ['3×4−2', '10'],
    ['50+10%', '55'], ['50-10%', '45'], ['200*10%', '20'], ['10%', '1/10'], ['100/50%', '200'], ['5+10%+10%', '121/20'],
    ['gcd(12,18)', '6'], ['lcm(4,6)', '12'], ['min(3,1,2)', '1'], ['abs(-3/4)', '3/4'], ['floor(7/2)', '3'], ['round(5/2)', '3'],
    ['log(1000)', '3'], ['sin(30)', '1/2'], ['cos(60)', '1/2'], ['tan(45)', '1'], ['sin(90)', '1'], ['cos(90)', '0'],
  ])('%s = %s', (src, want) => expect(rat(src)).toBe(want));

  test('20! exact', () => expect(rat('20!')).toBe('2432902008176640000'));
  test('surds', () => {
    expect(val('sqrt(8)')).toMatchObject({ kind: 'surd', radicand: 2n });
    const v = val('sqrt(2)+sqrt(8)'); expect(v).toMatchObject({ kind: 'surd', radicand: 2n }); expect((v as any).coef.toString()).toBe('3');
  });
  test('pi stays symbolic', () => {
    expect(val('2π')).toMatchObject({ kind: 'pi' }); expect((val('2pi') as any).coef.toString()).toBe('2');
    expect(rat('pi/pi')).toBe('1');
    expect(val('pi*pi').kind).toBe('approx');
  });
  test('approx fallbacks', () => {
    const v = val('sin(10)'); expect(v.kind).toBe('approx'); expect((v as any).x).toBeCloseTo(0.17364817766, 9);
    expect((val('ln(e)') as any).x ?? 1).toBeCloseTo(1, 12);
  });
  test('radians', () => { const v = val('sin(pi/2)', { angle: 'rad' }); expect(v.kind === 'rat' ? v.r.toNumber() : (v as any).x).toBeCloseTo(1, 12); });
  test.each([['1/0', 'divByZero'], ['0/0', 'divByZero'], ['sqrt(-1)', 'domain'], ['ln(0)', 'domain'], ['(1+2', 'unbalanced'], ['', 'empty'], ['1++', 'syntax'], ['foo(2)', 'unknownFunction'], ['2^100000', 'overflow']])('error %s → %s', (s, c) => expect(err(s)).toBe(c));
});

describe('number syntax & parsing', () => {
  test('tables', () => {
    expect(resolveNumberSyntax('pt', 'BR')).toMatchObject({ decimal: ',', group: '.' });
    expect(resolveNumberSyntax('de', 'CH')).toMatchObject({ decimal: '.', group: "'" });
    expect(resolveNumberSyntax('fr', 'FR')).toMatchObject({ decimal: ',', group: ' ' });
    expect(resolveNumberSyntax('en', 'IN')).toMatchObject({ decimal: '.', pattern: '3;2' });
    expect(resolveNumberSyntax('es', 'ES').minGrouping).toBe(2);
    expect(resolveNumberSyntax('xx')).toEqual(EN);
    expect(resolveNumberSyntax('ar', 'EG', { nativeDigits: true }).digits[1]).toBe('١');
  });
  test('pt-BR calculates with comma decimals', () => {
    const pt = resolveNumberSyntax('pt', 'BR');
    expect(rat('1,5+1,5', { syntax: pt })).toBe('3');
    expect(rat('1.234,5*2', { syntax: pt })).toBe('2469');
    expect(parseNumber('1,5', pt)?.toString()).toBe('3/2');
    expect(parseNumber('1.234', pt)?.toString()).toBe('1234');   // 3 digits after → group
    expect(parseNumber('1.5', pt)?.toString()).toBe('3/2');      // foreign mark, 1 digit → decimal
    expect(parseNumber('1,234', EN)?.toString()).toBe('1234');
  });
  test('formatting', () => {
    const pt = resolveNumberSyntax('pt', 'BR'), de = resolveNumberSyntax('de', 'DE'), inn = resolveNumberSyntax('en', 'IN');
    const f = formatValue(val('7/12'), EN);
    expect(f.exact).toEqual({ type: 'fraction', negative: false, num: '7', den: '12' });
    expect(f.decimal).toMatchObject({ lead: '0.58', repeat: '3' });
    expect(f.plain).toBe('7/12');
    expect(formatValue(val('3/2'), de).decimal.lead).toBe('1,5');
    expect(formatValue(val('3/2'), de, { mixed: true }).exact).toEqual({ type: 'mixed', negative: false, whole: '1', num: '1', den: '2' });
    expect(formatValue(val('1234567'), inn).exact).toEqual({ type: 'integer', text: '12,34,567' });
    expect(formatValue(val('1234567'), pt).exact).toEqual({ type: 'integer', text: '1.234.567' });
    expect(formatValue(val('-5/4'), EN).plain).toBe('-5/4');
    expect(formatValue(val('1/3'), EN).decimal).toEqual({ lead: '0.', repeat: '3', ellipsis: false, approx: false });
  });
});

describe('units & cooking', () => {
  test('region profiles', () => {
    expect(REGIONS.au.tbspMl.toString()).toBe('20'); expect(REGIONS.jp.cupMl.toString()).toBe('200'); expect(REGIONS.us.cupMl.eq(R('236.588'))).toBe(true);
    expect(regionFor('en', 'GB').id).toBe('uk'); expect(regionFor('en', 'AU').id).toBe('au'); expect(regionFor('pt', 'BR').id).toBe('metric'); expect(regionFor('ja').id).toBe('jp');
  });
  test('convert exact', () => {
    expect(convert(R('1'), 'in', 'mm').toString()).toBe('127/5');
    expect(convert(R('2'), 'cup', 'ml', REGIONS.us).eq(R('473.176'))).toBe(true);
    expect(convert(R('1'), 'cup', 'ml', REGIONS.metric).toString()).toBe('250');
    expect(convert(R('212'), 'f', 'c').toString()).toBe('100');
    expect(() => convert(R('1'), 'cup', 'g')).toThrow();
  });
  test('ingredient lines', () => {
    expect(parseIngredientLine('1 1/2 cups flour')).toMatchObject({ unit: 'cup', name: 'flour' });
    expect(parseIngredientLine('1 1/2 cups flour').qty?.toString()).toBe('3/2');
    expect(parseIngredientLine('½ tsp salt').qty?.toString()).toBe('1/2');
    const range = parseIngredientLine('2-3 tbsp oil'); expect(range.qty?.toString()).toBe('2'); expect(range.qtyMax?.toString()).toBe('3');
    expect(parseIngredientLine('3 eggs')).toMatchObject({ unit: null, name: 'eggs' });
    expect(parseIngredientLine('a pinch of salt').qty).toBeNull();
    expect(parseIngredientLine('1,5 EL Zucker', resolveNumberSyntax('de', 'DE')).qty?.toString()).toBe('3/2');
    expect(scaleLine(parseIngredientLine('1 1/2 cups flour'), R('3/2')).qty?.toString()).toBe('9/4');
  });
  test('kitchen fractions', () => {
    expect(toKitchenFraction(R('9/4'))).toMatchObject({ whole: 2n, num: 1n, den: 4n, exact: true });
    expect(toKitchenFraction(R('1/3'))).toMatchObject({ whole: 0n, num: 1n, den: 3n, exact: true });
    const k = toKitchenFraction(R('0.3')); expect(k.exact).toBe(false); expect(`${k.num}/${k.den}`).toBe('1/3');
    expect(toKitchenFraction(R('2'))).toMatchObject({ whole: 2n, num: 0n, exact: true });
  });
  test('density', () => {
    const g = convertIngredient(R('1'), 'cup', 'g', 'flour', REGIONS.us)!; expect(g.toNumber()).toBeCloseTo(120, 0);
    expect(convertIngredient(R('1'), 'cup', 'g', 'unobtainium')).toBeNull();
  });
});

describe('build (inches)', () => {
  test.each([['5\' 3 1/2"', '127/2'], ['5ft 3-1/2in', '127/2'], ['63.5in', '127/2'], ['3 1/2"', '7/2'], ['7-3/8', '59/8'], ['150cm', '1500/25.4'], ['3/8"', '3/8']])('parseLength %s', (s, w) => {
    const r = parseLength(s)!; expect(r).not.toBeNull();
    expect(r.eq(w.includes('.') ? R('1500').div(R('25.4')) : R(w))).toBe(true);
  });
  test('format', () => {
    expect(formatFeetInches(R('127/2'))).toMatchObject({ feet: 5n, inches: 3n, num: 1n, den: 2n, exact: true });
    const f = formatFeetInches(R('100'), 16); expect(f).toMatchObject({ feet: 8n, inches: 4n, num: 0n });
    const g = formatFeetInches(R('1/3'), 16); expect(g.exact).toBe(false); expect(`${g.num}/${g.den}`).toBe('5/16');
    expect(splitLength(R('96'), 5).toString()).toBe('96/5');
  });
});

describe('money', () => {
  test('tip & split sums exactly', () => {
    const r = tipSplit({ bill: R('100'), tipPct: R('18'), people: 3 });
    expect(r.tip.toString()).toBe('18'); expect(r.total.toString()).toBe('118');
    expect(r.shares.reduce((a, b) => a.add(b), Rat.ZERO).eq(r.total)).toBe(true);
    expect(r.shares.map((s) => s.toString())).toEqual(['39.34', '39.33', '39.33'].map((x) => R(x).toString()));
  });
  test('discount & rounding', () => {
    const d = discount(R('80'), R('25'), R('10')); expect(d.discounted.toString()).toBe('60'); expect(d.saved.toString()).toBe('20'); expect(d.final.toString()).toBe('66');
    expect(roundMinor(R('2.675'), 2).eq(R('2.68'))).toBe(true);
    expect(roundMinor(R('2.665'), 2, 'half-even').eq(R('2.66'))).toBe(true);
  });
});

describe('school', () => {
  test('fraction steps', () => {
    const { result, steps } = fractionSteps({ num: 1n, den: 3n }, '+', { num: 1n, den: 4n });
    expect(result.toString()).toBe('7/12'); expect(steps[0]).toMatchObject({ kind: 'lcd', lcd: 12n });
    const s2 = fractionSteps({ num: 1n, den: 2n }, '+', { num: 1n, den: 6n }); expect(s2.result.toString()).toBe('2/3'); expect(s2.steps.some((s) => s.kind === 'simplify')).toBe(true);
    expect(fractionSteps({ num: 2n, den: 3n }, '÷', { num: 4n, den: 9n }).result.toString()).toBe('3/2');
    expect(() => fractionSteps({ num: 1n, den: 0n }, '+', { num: 1n, den: 2n })).toThrow();
  });
  test('mixed & repeating', () => {
    expect(toMixed(R('-7/3'))).toEqual({ negative: true, whole: 2n, num: 1n, den: 3n });
    expect(repeatingToFraction('0', '', '3').result.toString()).toBe('1/3');
    expect(repeatingToFraction('0', '58', '3').result.toString()).toBe('7/12');
    expect(repeatingToFraction('0', '', '9').result.toString()).toBe('1');
  });
});

describe('lab', () => {
  test('polynomial calculus (exact)', () => {
    const p = parsePoly('3x^2 - x/2 + 5')!;
    expect(formatPoly(derivative(p))).toBe('6x − 1/2');
    expect(formatPoly(antiderivative(parsePoly('3x^2 + 2x')!))).toBe('x³ + x²');
    expect(definiteIntegral(parsePoly('x^2')!, R('0'), R('3')).toString()).toBe('9');
    expect(definiteIntegral(parsePoly('2x')!, R('1'), R('3')).toString()).toBe('8');
    const t = tangentLine(parsePoly('x^2')!, R('3')); expect(t.slope.toString()).toBe('6'); expect(t.intercept.toString()).toBe('-9');
    expect(parsePoly('2x² + 1')).not.toBeNull(); expect(parsePoly('2y')).toBeNull(); expect(formatPoly(parsePoly('0')!)).toBe('0');
  });
  test('digits & number theory', () => {
    expect(piDigits(30)).toBe('3.141592653589793238462643383279');
    expect(primeFactors(360n)).toEqual([{ p: 2n, e: 3 }, { p: 3n, e: 2 }, { p: 5n, e: 1 }]);
    expect(primeFactors(600851475143n).map((f) => f.p)).toEqual([71n, 839n, 1471n, 6857n]);
    expect(modPow(4n, 13n, 497n)).toBe(445n); expect(modInv(3n, 11n)).toBe(4n); expect(modInv(2n, 4n)).toBeNull();
  });
  test('matrices', () => {
    const m = [[R('1'), R('2')], [R('3'), R('4')]];
    expect(det(m).toString()).toBe('-2');
    expect(inverse(m)!.map((r) => r.map(String))).toEqual([['-2', '1'], ['3/2', '-1/2']]);
    expect(inverse([[R('1'), R('2')], [R('2'), R('4')]])).toBeNull();
  });
});
