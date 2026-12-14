import { Rat } from '../rat';
import { clampPct, roundMinor, tipSplit, discount, percentOf, percentChange, markup, margin } from '../money';

const R = (s: string) => Rat.of(s);
const sum = (xs: Rat[]) => xs.reduce((a, b) => a.add(b), Rat.ZERO);

test('roundMinor ties', () => {
  expect(roundMinor(R('2.675')).eq(R('2.68'))).toBe(true);
  expect(roundMinor(R('2.665'), 2, 'half-even').eq(R('2.66'))).toBe(true);
  expect(roundMinor(R('2.675'), 2, 'half-even').eq(R('2.68'))).toBe(true);
  expect(roundMinor(R('-2.675')).eq(R('-2.68'))).toBe(true);
  expect(roundMinor(R('-2.665'), 2, 'half-even').eq(R('-2.66'))).toBe(true);
  expect(roundMinor(R('0.5'), 0, 'half-even').toString()).toBe('0');
  expect(roundMinor(R('1.5'), 0, 'half-even').toString()).toBe('2');
  expect(roundMinor(R('1/3'), 4).toString()).toBe('3333/10000');
  expect(() => roundMinor(R('1'), -1)).toThrow(RangeError);
});

describe('tipSplit', () => {
  test('golden shape', () => {
    const r = tipSplit({ bill: R('100'), tipPct: R('18'), people: 3 });
    expect(r.shares.map(String)).toEqual([R('39.34'), R('39.33'), R('39.33')].map(String));
    expect(sum(r.shares).eq(r.total)).toBe(true);
  });
  test('shares always sum to total (many shapes)', () => {
    for (const bill of ['0', '0.01', '37.41', '99.99', '1234567.89'])
      for (const pct of ['0', '15', '18.5', '22'])
        for (const people of [1, 2, 3, 7, 11]) {
          const r = tipSplit({ bill: R(bill), tipPct: R(pct), people });
          expect(sum(r.shares).eq(r.total)).toBe(true);
          expect(r.shares).toHaveLength(people);
          const cents = r.shares.map((s) => s.mul(R('100')));
          expect(cents.every((c) => c.isInt())).toBe(true);
          expect(Math.max(...cents.map((c) => Number(c.n))) - Math.min(...cents.map((c) => Number(c.n)))).toBeLessThanOrEqual(1);
        }
  });
  test('roundTotalUp', () => {
    const r = tipSplit({ bill: R('42.10'), tipPct: R('15'), people: 2, roundTotalUp: true });
    expect(r.total.toString()).toBe('49'); // 42.10 + 6.32 = 48.42 -> 49
    expect(r.tip.eq(R('6.9'))).toBe(true);
    expect(sum(r.shares).eq(r.total)).toBe(true);
  });
  test('rounds the tip to cents and rejects bad people', () => {
    expect(tipSplit({ bill: R('33.33'), tipPct: R('15'), people: 1 }).tip.eq(R('5'))).toBe(true); // 4.9995 -> 5.00
    expect(() => tipSplit({ bill: R('10'), tipPct: R('10'), people: 0 })).toThrow(RangeError);
    expect(() => tipSplit({ bill: R('10'), tipPct: R('10'), people: 1.5 })).toThrow(RangeError);
  });
});

test('discount, percent helpers, markup, margin', () => {
  const d = discount(R('80'), R('25'), R('10'));
  expect([d.discounted, d.saved, d.final].map(String)).toEqual(['60', '20', '66']);
  expect(discount(R('19.99'), R('0')).final.eq(R('19.99'))).toBe(true);
  expect(percentOf(R('15'), R('80')).toString()).toBe('12');
  expect(percentChange(R('50'), R('75'))!.toString()).toBe('50');
  expect(percentChange(R('80'), R('60'))!.toString()).toBe('-25');
  expect(percentChange(Rat.ZERO, R('5'))).toBeNull();
  expect(markup(R('40'), R('25')).toString()).toBe('50');
  expect(margin(R('50'), R('40'))!.toString()).toBe('20');
  expect(margin(Rat.ZERO, R('1'))).toBeNull();
});

test('clampPct holds a percentage to 0..100; the card shows this value', () => {
  expect(clampPct(R('150')).eq(R('100'))).toBe(true);
  expect(clampPct(R('-10')).eq(Rat.ZERO)).toBe(true);
  expect(clampPct(R('25.5')).eq(R('25.5'))).toBe(true);
  expect(clampPct(R('100')).eq(R('100'))).toBe(true);
});

test('discount is clamped to 0..100 percent, so the price never goes negative', () => {
  const over = discount(R('49.99'), R('150'));
  expect([over.discounted.eq(Rat.ZERO), over.saved.eq(R('49.99'))]).toEqual([true, true]);
  expect(discount(R('49.99'), R('100')).final.eq(Rat.ZERO)).toBe(true);
  expect(discount(R('49.99'), R('-10')).discounted.eq(R('49.99'))).toBe(true);
});
