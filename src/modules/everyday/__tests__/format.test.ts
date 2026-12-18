import { Rat } from '../../../engine/rat';
import { resolveNumberSyntax } from '../../../engine/numberSyntax';
import { decimalPlaces, isExactWithin, shownNumber, shownPercent } from '../format';

describe('decimalPlaces', () => {
  it('counts the places an exact decimal needs', () => {
    expect(decimalPlaces(Rat.of(75))).toBe(0);
    expect(decimalPlaces(Rat.of('43.2'))).toBe(1);
    expect(decimalPlaces(Rat.of('1.49925'))).toBe(5);
    expect(decimalPlaces(Rat.of(1, 8))).toBe(3);
  });
  it('is null for a value that never ends', () => {
    expect(decimalPlaces(Rat.of(1, 3))).toBeNull();
    expect(decimalPlaces(Rat.of(2, 7))).toBeNull();
  });
  it('isExactWithin', () => {
    expect(isExactWithin(Rat.of('1.49925'), 6)).toBe(true);
    expect(isExactWithin(Rat.of('1.49925'), 4)).toBe(false);
  });
});

describe('shownNumber', () => {
  it('prints exact values without trailing zeros', () => {
    expect(shownNumber(Rat.of(75))).toBe('75');
    expect(shownNumber(Rat.of('43.2'))).toBe('43.2');
    expect(shownNumber(Rat.of('1.49925'))).toBe('1.49925');
    expect(shownNumber(Rat.of(1234567))).toBe('1,234,567');
  });
  it('marks a rounded value with ≈', () => {
    expect(shownNumber(Rat.of(100, 3), undefined, 2)).toBe('≈ 33.33');
    expect(shownNumber(Rat.of(2, 3), undefined, 2)).toBe('≈ 0.67');
    expect(shownNumber(Rat.of('1.49925'), undefined, 2)).toBe('≈ 1.50');
  });
  it('uses the language\'s decimal mark', () => {
    expect(shownNumber(Rat.of('43.2'), resolveNumberSyntax('de'))).toBe('43,2');
  });
  it('keeps the sign', () => {
    expect(shownNumber(Rat.of('-12.5'))).toBe('-12.5');
  });
});

describe('shownPercent', () => {
  it('puts the % after the number', () => {
    expect(shownPercent(Rat.of(75))).toBe('75%');
    expect(shownPercent(Rat.of(100, 3))).toBe('≈ 33.3333%');
  });
});

describe('shownFixed', () => {
  it('keeps the places and marks only a rounded value', () => {
    const { shownFixed } = jest.requireActual('../format') as typeof import('../format');
    expect(shownFixed(Rat.of('3.5'))).toBe('3.50');
    expect(shownFixed(Rat.of(2486, 720))).toBe('≈ 3.45');
    expect(shownFixed(Rat.of(3))).toBe('3.00');
    expect(shownFixed(Rat.of('22.857142857'), undefined, 1)).toBe('≈ 22.9');
  });
});
