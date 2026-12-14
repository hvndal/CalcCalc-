import { Rat, gcd, lcm } from '../rat';
import { expandDecimal, toFixed } from '../decimal';

it('normalises and does exact arithmetic', () => {
  expect(Rat.of(2, 4).toString()).toBe('1/2');
  expect(Rat.of(1, 3).add(Rat.of(1, 4)).toString()).toBe('7/12');
  expect(Rat.of('0.1').add(Rat.of('0.2')).eq(Rat.of('0.3'))).toBe(true);
  expect(Rat.of(2).pow(-2).toString()).toBe('1/4');
  expect(Rat.of(1, 2).div(Rat.of(1, 4)).toString()).toBe('2');
  expect(() => Rat.of(1).div(Rat.ZERO)).toThrow();
});
it('floor/ceil/round', () => {
  expect(Rat.of(-7, 2).floor()).toBe(-4n);
  expect(Rat.of(-7, 2).ceil()).toBe(-3n);
  expect(Rat.of(5, 2).round()).toBe(3n);
  expect(Rat.of(-5, 2).round()).toBe(-3n);
  expect(Rat.of(5, 2).round('half-even')).toBe(2n);
  expect(Rat.of(7, 2).round('half-even')).toBe(4n);
});
it('gcd/lcm', () => {
  expect(gcd(12n, -18n)).toBe(6n);
  expect(lcm(4n, 6n)).toBe(12n);
});
it('repeating decimals', () => {
  expect(expandDecimal(Rat.of(7, 12))).toMatchObject({ int: '0', frac: '58', repeat: '3' });
  expect(expandDecimal(Rat.of(1, 7)).repeat).toBe('142857');
  expect(expandDecimal(Rat.of(-5, 4))).toMatchObject({ negative: true, int: '1', frac: '25', repeat: '' });
});
it('toFixed', () => {
  expect(toFixed(Rat.of(2, 3), 2)).toBe('0.67');
  expect(toFixed(Rat.of(-1, 8), 2)).toBe('-0.13');
  expect(toFixed(Rat.of(5), 0)).toBe('5');
});
it('toNumber', () => { expect(Rat.of(1, 3).toNumber()).toBeCloseTo(0.3333333333, 9); });
it('toNumber keeps tiny values instead of returning 0', () => {
  expect(Rat.of(1, 2n ** 1000n).toNumber()).toBe(2 ** -1000); // about 9.33e-302
  expect(Rat.of(1, 2n ** 1060n).toNumber()).toBe(2 ** -1060);
  expect(Rat.of(-3, 2n ** 1000n).toNumber()).toBe(-3 * 2 ** -1000);
});
