import { Rat } from '../rat';
import { fractionSteps, repeatingToFraction, toMixed, compareFractions } from '../school';

const R = (s: string) => Rat.of(s);
const F = (num: number, den: number) => ({ num: BigInt(num), den: BigInt(den) });

describe('fractionSteps', () => {
  test('addition with different denominators', () => {
    const { result, steps } = fractionSteps(F(1, 3), '+', F(1, 4));
    expect(result.toString()).toBe('7/12');
    expect(steps.map((s) => s.kind)).toEqual(['lcd', 'convert', 'convert', 'combine']);
    expect(steps[0]).toMatchObject({ kind: 'lcd', lcd: 12n, dens: [3n, 4n] });
    expect(steps[1]).toMatchObject({ kind: 'convert', factor: 4n, to: { num: 4n, den: 12n } });
  });
  test('no-op steps are omitted', () => {
    const same = fractionSteps(F(1, 5), '+', F(2, 5));
    expect(same.steps.map((s) => s.kind)).toEqual(['combine']);
    const half = fractionSteps(F(1, 2), '+', F(1, 6));
    expect(half.steps.map((s) => s.kind)).toEqual(['lcd', 'convert', 'combine', 'simplify']);
    expect(half.result.toString()).toBe('2/3');
  });
  test('subtraction, negatives, mixed step', () => {
    expect(fractionSteps(F(1, 4), '-', F(1, 2)).result.toString()).toBe('-1/4');
    const m = fractionSteps(F(3, 2), '+', F(3, 2));
    expect(m.result.toString()).toBe('3');
    expect(m.steps.some((s) => s.kind === 'mixed')).toBe(false); // whole number: simplify only
    const imp = fractionSteps(F(3, 4), '+', F(3, 4));
    expect(imp.steps[imp.steps.length - 1]).toMatchObject({ kind: 'mixed', whole: 1n, num: 1n, den: 2n });
    const neg = fractionSteps(F(-5, 4), '×', F(1, 1));
    expect(neg.steps[neg.steps.length - 1]).toMatchObject({ kind: 'mixed', whole: -1n, num: 1n, den: 4n });
  });
  test('multiplication and division (flip)', () => {
    expect(fractionSteps(F(2, 3), '×', F(3, 4)).result.toString()).toBe('1/2');
    const d = fractionSteps(F(2, 3), '÷', F(4, 9));
    expect(d.result.toString()).toBe('3/2');
    expect(d.steps[0]).toMatchObject({ kind: 'flip', from: F(4, 9), to: F(9, 4) });
    expect(d.steps[1]).toMatchObject({ kind: 'combine', op: '×' });
    expect(fractionSteps(F(1, 2), '÷', F(-1, 4)).result.toString()).toBe('-2');
  });
  test('zero denominators and division by zero throw RangeError', () => {
    expect(() => fractionSteps(F(1, 0), '+', F(1, 2))).toThrow(RangeError);
    expect(() => fractionSteps(F(1, 2), '×', F(1, 0))).toThrow(RangeError);
    expect(() => fractionSteps(F(1, 2), '÷', F(0, 5))).toThrow(RangeError);
  });
  test('negative denominators are normalised; zero result', () => {
    expect(fractionSteps(F(1, -2), '+', F(1, 2)).result.toString()).toBe('0');
  });
});

test('repeatingToFraction', () => {
  expect(repeatingToFraction('0', '', '3').result.toString()).toBe('1/3');
  expect(repeatingToFraction('0', '58', '3').result.toString()).toBe('7/12');
  expect(repeatingToFraction('0', '', '9').result.toString()).toBe('1');
  expect(repeatingToFraction('2', '', '142857').result.toString()).toBe('15/7');
  expect(repeatingToFraction('-0', '', '3').result.toString()).toBe('-1/3');
  expect(repeatingToFraction('0', '25', '').result.toString()).toBe('1/4');
  expect(repeatingToFraction('0', '', '3').steps).toEqual(['x', 'tenPowers', 'subtract', 'solve', 'simplify']);
  expect(repeatingToFraction('0', '', '1').steps).not.toContain('simplify');
  expect(() => repeatingToFraction('0', 'a', '3')).toThrow(RangeError);
});

test('toMixed and compareFractions', () => {
  expect(toMixed(R('-7/3'))).toEqual({ negative: true, whole: 2n, num: 1n, den: 3n });
  expect(toMixed(R('5'))).toEqual({ negative: false, whole: 5n, num: 0n, den: 1n });
  expect(toMixed(R('1/2'))).toEqual({ negative: false, whole: 0n, num: 1n, den: 2n });
  expect(compareFractions(R('1/3'), R('2/6'))).toBe(0);
  expect(compareFractions(R('1/3'), R('1/2'))).toBe(-1);
  expect(compareFractions(R('-1/3'), R('-1/2'))).toBe(1);
});
