import { Rat } from '../rat';
import { resolveNumberSyntax } from '../numberSyntax';
import {
  parseRatio, simplifyRatio, ratioToFractions, scaleRatio, fractionToRatio, equivalentRatios, formatRatio, ratioSteps,
} from '../ratio';
import * as engine from '../index';

const R = (s: string) => Rat.of(s);
const T = (...s: string[]) => s.map(R);
const str = (terms: readonly (Rat | bigint)[] | undefined | null) => (terms ? terms.map((t) => t.toString()).join(':') : null);
const parsed = (text: string, lang?: string) => str(parseRatio(text, lang ? resolveNumberSyntax(lang) : undefined)?.terms);
const DE = resolveNumberSyntax('de');

describe('parseRatio', () => {
  test.each([
    ['3:5', '3:5'], ['3 : 5 : 2', '3:5:2'], ['1/2 : 3/4', '1/2:3/4'], ['1.5:2', '3/2:2'], ['½:¼', '1/2:1/4'], ['1 1/2 : 2', '3/2:2'],
    ['1½:3', '3/2:3'], ['3∶5', '3:5'], ['3 ∶ 5:2', '3:5:2'], ['0:5', '0:5'], ['6:4', '6:4'], ['1:2:3:4:5:6', '1:2:3:4:5:6'],
    [' 10 :  4 ', '10:4'], ['1,000:250', '1000:250'], ['.5:1', '1/2:1'], ['0.25:0.75', '1/4:3/4'],
  ])('%s → %s', (text, want) => expect(parsed(text)).toBe(want));

  test('number syntax: decimal comma, grouping, native digits', () => {
    expect(parsed('1,5:2', 'de')).toBe('3/2:2');
    expect(parsed('1.000:2,5', 'de')).toBe('1000:5/2');
    expect(parsed('1,5:2')).toBe('3/2:2'); // a lone foreign comma is still read as a decimal mark
    expect(parsed('1 000:3', 'fr')).toBe('1000:3');
    expect(str(parseRatio('٣:٥', resolveNumberSyntax('ar', 'EG', { nativeDigits: true }))?.terms)).toBe('3:5');
  });

  test.each([
    '', '3', '3:', ':5', '3::5', 'a:b', '3:x', '3:5:', '-3:5', '3:-5', '0:0', '0:0:0', '1:2:3:4:5:6:7', '3/0:5', '3;5', '3 5', '1:2 kg',
  ])('bad input %j → null', (text) => expect(parseRatio(text)).toBeNull());

  test('never throws on junk', () => {
    expect(parseRatio('9'.repeat(2000) + ':1')).toBeNull(); // over the length cap
    expect(parseRatio(undefined as unknown as string)).toBeNull();
  });
});

describe('simplifyRatio', () => {
  test('whole numbers', () => {
    const s = simplifyRatio(T('6', '9', '12'));
    expect(str(s?.terms)).toBe('2:3:4');
    expect(s).toMatchObject({ lcm: 1n, gcd: 3n });
    expect(s?.factor.toString()).toBe('3');
    expect(str(simplifyRatio(T('3', '5'))?.terms)).toBe('3:5');
    expect(simplifyRatio(T('3', '5'))?.factor.toString()).toBe('1');
  });
  test('fractions and decimals', () => {
    const s = simplifyRatio(T('1/2', '3/4'));
    expect(str(s?.terms)).toBe('2:3');
    expect(s).toMatchObject({ lcm: 4n, gcd: 1n });
    expect(s?.factor.toString()).toBe('1/4'); // 1/2 = 2 × 1/4
    expect(str(simplifyRatio(T('1.5', '2'))?.terms)).toBe('3:4');
    expect(str(simplifyRatio(T('3/2', '9/4'))?.terms)).toBe('2:3');
    expect(simplifyRatio(T('3/2', '9/4'))).toMatchObject({ lcm: 4n, gcd: 3n });
    expect(str(simplifyRatio(T('0.1', '0.25', '1'))?.terms)).toBe('2:5:20');
  });
  test('every original term equals simplified term × factor', () => {
    const terms = T('7/3', '14/9', '35/6');
    const s = simplifyRatio(terms)!;
    terms.forEach((t, i) => expect(Rat.of(s.terms[i]).mul(s.factor).eq(t)).toBe(true));
  });
  test('zeros, bigint terms, huge values', () => {
    expect(str(simplifyRatio(T('0', '5'))?.terms)).toBe('0:1');
    expect(str(simplifyRatio(T('4', '0', '6'))?.terms)).toBe('2:0:3');
    expect(str(simplifyRatio([6n, 4n])?.terms)).toBe('3:2');
    const big = 10n ** 60n;
    expect(str(simplifyRatio([Rat.of(big * 6n), Rat.of(big * 9n)])?.terms)).toBe('2:3');
    expect(str(simplifyRatio([Rat.of(1n, big), Rat.of(3n, big)])?.terms)).toBe('1:3');
    expect(str(simplifyRatio([Rat.of(2n ** 127n - 1n), Rat.of(2n ** 61n - 1n)])?.terms)).toBe(`${2n ** 127n - 1n}:${2n ** 61n - 1n}`);
  });
  test('invalid ratios → null', () => {
    expect(simplifyRatio([])).toBeNull();
    expect(simplifyRatio(T('3'))).toBeNull();
    expect(simplifyRatio(T('0', '0'))).toBeNull();
    expect(simplifyRatio(T('1', '-2'))).toBeNull();
    expect(simplifyRatio(T('1', '2', '3', '4', '5', '6', '7'))).toBeNull();
    expect(simplifyRatio(null as unknown as Rat[])).toBeNull();
    expect(simplifyRatio([1, 2] as unknown as Rat[])).toBeNull();
  });
});

describe('ratioToFractions', () => {
  test('shares of the total', () => {
    expect(str(ratioToFractions(T('3', '5')))).toBe('3/8:5/8');
    expect(str(ratioToFractions(T('1', '2', '3')))).toBe('1/6:1/3:1/2');
    expect(str(ratioToFractions(T('1/2', '3/4')))).toBe('2/5:3/5');
    expect(str(ratioToFractions(T('0', '7')))).toBe('0:1');
    const shares = ratioToFractions(T('2', '3', '7', '11'))!;
    expect(shares.reduce((a, b) => a.add(b), Rat.ZERO).toString()).toBe('1');
    expect(ratioToFractions(T('0', '0'))).toBeNull();
    expect(ratioToFractions(T('-1', '2'))).toBeNull();
  });
});

describe('scaleRatio (the scaler strip)', () => {
  test('lock one side', () => {
    const s = scaleRatio(T('3', '5'), { index: 0, value: R('12') });
    expect(str(s?.terms)).toBe('12:20');
    expect(s?.total.toString()).toBe('32');
    expect(s?.factor.toString()).toBe('4');
    expect(str(scaleRatio(T('3', '5'), { index: 1, value: R('12') })?.terms)).toBe('36/5:12');
    expect(str(scaleRatio(T('2', '3', '4'), { index: 2, value: R('1') })?.terms)).toBe('1/2:3/4:1');
    expect(str(scaleRatio(T('1/2', '3/4'), { index: 0, value: R('2.5') })?.terms)).toBe('5/2:15/4');
  });
  test('lock the total', () => {
    const s = scaleRatio(T('3', '5'), { total: R('40') });
    expect(str(s?.terms)).toBe('15:25');
    expect(s?.total.toString()).toBe('40');
    expect(str(scaleRatio(T('1', '2', '3'), { total: R('100') })?.terms)).toBe('50/3:100/3:50');
    expect(scaleRatio(T('1', '2', '3'), { total: R('100') })?.total.toString()).toBe('100');
    expect(str(scaleRatio([3n, 5n], { total: R('1') })?.terms)).toBe('3/8:5/8');
  });
  test('zero is allowed as a value, and zero terms stay zero', () => {
    expect(str(scaleRatio(T('3', '5'), { index: 0, value: R('0') })?.terms)).toBe('0:0');
    expect(scaleRatio(T('3', '5'), { total: R('0') })?.total.toString()).toBe('0');
    expect(str(scaleRatio(T('0', '5'), { index: 1, value: R('10') })?.terms)).toBe('0:10');
  });
  test('impossible input → null', () => {
    expect(scaleRatio(T('0', '5'), { index: 0, value: R('4') })).toBeNull(); // the locked term is 0
    expect(scaleRatio(T('3', '5'), { index: 0, value: R('-1') })).toBeNull();
    expect(scaleRatio(T('3', '5'), { total: R('-40') })).toBeNull();
    expect(scaleRatio(T('3', '5'), { index: 2, value: R('1') })).toBeNull();
    expect(scaleRatio(T('3', '5'), { index: -1, value: R('1') })).toBeNull();
    expect(scaleRatio(T('3', '5'), { index: 0.5, value: R('1') })).toBeNull();
    expect(scaleRatio(T('0', '0'), { total: R('1') })).toBeNull();
    expect(scaleRatio(T('3', '5'), null as unknown as { total: Rat })).toBeNull();
    expect(scaleRatio(T('3', '5'), { total: 40 as unknown as Rat })).toBeNull();
  });
  test('huge values stay exact', () => {
    const big = 10n ** 40n;
    const s = scaleRatio(T('3', '7'), { total: Rat.of(big) })!;
    expect(s.terms[0].add(s.terms[1]).eq(Rat.of(big))).toBe(true);
    expect(s.terms[0].toString()).toBe(`${3n * 10n ** 39n}`);
  });
});

describe('fractionToRatio, equivalentRatios', () => {
  test('fraction → ratio', () => {
    expect(str(fractionToRatio(R('3/5'))?.terms)).toBe('3:5');
    expect(str(fractionToRatio(R('6/10'))?.terms)).toBe('3:5'); // Rat is always reduced
    expect(str(fractionToRatio(R('7'))?.terms)).toBe('7:1');
    expect(str(fractionToRatio(R('0'))?.terms)).toBe('0:1');
    expect(fractionToRatio(R('-1/2'))).toBeNull();
    expect(str(fractionToRatio(R('3/8'), 'share')?.terms)).toBe('3:5'); // inverse of ratioToFractions
    expect(str(fractionToRatio(R('1'), 'share')?.terms)).toBe('1:0');
    expect(fractionToRatio(R('9/8'), 'share')).toBeNull();
  });
  test('equivalent ratios', () => {
    expect(equivalentRatios(T('3', '5'), 3)?.map(str)).toEqual(['3:5', '6:10', '9:15']);
    expect(equivalentRatios(T('6', '9', '12'), 2)?.map(str)).toEqual(['2:3:4', '4:6:8']);
    expect(equivalentRatios(T('1/2', '3/4'), 1)?.map(str)).toEqual(['2:3']);
    expect(equivalentRatios(T('3', '5'), 100)).toHaveLength(100);
    for (const bad of [0, -1, 1.5, 101, NaN, Infinity]) expect(equivalentRatios(T('3', '5'), bad)).toBeNull();
    expect(equivalentRatios(T('0', '0'), 3)).toBeNull();
  });
});

describe('formatRatio', () => {
  test('whole terms, fractions, locale', () => {
    expect(formatRatio(T('3', '5'))).toBe('3:5');
    expect(formatRatio([2n, 3n, 4n])).toBe('2:3:4');
    expect(formatRatio(T('1/2', '3/4'))).toBe('1/2:3/4');
    expect(formatRatio(T('3/2', '2'))).toBe('3/2:2');
    expect(formatRatio(T('1000', '2500'))).toBe('1,000:2,500');
    expect(formatRatio(T('1000', '2500'), DE)).toBe('1.000:2.500');
    expect(formatRatio(T('3', '5'), resolveNumberSyntax('ar', 'EG', { nativeDigits: true }))).toBe('٣:٥');
    expect(formatRatio([])).toBe('');
    expect(formatRatio(null as unknown as Rat[])).toBe('');
  });
  test('round trip through parseRatio', () => {
    for (const text of ['3:5', '1/2:3/4', '2:3:4', '1,000:2,500']) expect(formatRatio(parseRatio(text)!.terms)).toBe(text);
  });
});

describe('ratioSteps', () => {
  test('clear denominators, then divide by the gcd', () => {
    const s = ratioSteps(T('3/2', '9/4'))!;
    expect(str(s.result)).toBe('2:3');
    expect(s.steps.map((x) => x.kind)).toEqual(['clear', 'divide']);
    expect(s.steps[0]).toMatchObject({ kind: 'clear', lcm: 4n, to: [6n, 9n] });
    expect(str(s.steps[0].from)).toBe('3/2:9/4');
    expect(s.steps[1]).toEqual({ kind: 'divide', gcd: 3n, from: [6n, 9n], to: [2n, 3n] });
  });
  test('no-op steps are omitted', () => {
    expect(ratioSteps(T('1/2', '3/4'))?.steps.map((x) => x.kind)).toEqual(['clear']);
    expect(ratioSteps(T('6', '9', '12'))?.steps).toEqual([{ kind: 'divide', gcd: 3n, from: [6n, 9n, 12n], to: [2n, 3n, 4n] }]);
    expect(ratioSteps(T('3', '5'))).toEqual({ result: [3n, 5n], steps: [] });
    expect(ratioSteps(T('0', '5'))?.steps).toEqual([{ kind: 'divide', gcd: 5n, from: [0n, 5n], to: [0n, 1n] }]);
  });
  test('agrees with simplifyRatio; invalid → null', () => {
    for (const text of ['1.5:2', '10:4', '1/3:1/6:1/2', '0.75:1 1/2', '12:18:24:30']) {
      const terms = parseRatio(text)!.terms;
      expect(ratioSteps(terms)?.result).toEqual(simplifyRatio(terms)?.terms);
    }
    expect(ratioSteps(T('0', '0'))).toBeNull();
    expect(ratioSteps(T('5'))).toBeNull();
  });
});

test('exported from the engine index', () => {
  expect(engine.parseRatio).toBe(parseRatio);
  expect(engine.scaleRatio).toBe(scaleRatio);
  expect(engine.MAX_RATIO_TERMS).toBe(6);
});
