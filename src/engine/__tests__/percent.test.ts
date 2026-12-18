import { Rat } from '../rat';
import { roundMinor } from '../money';
import { adjustByPercent, percentChangeBetween, percentOff, percentOfAmount, savings, whatPercent } from '../percent';

const R = (s: string | number) => Rat.of(s);
const val = <T,>(r: { ok: boolean; value?: T; code?: string }): T => {
  if (!r.ok) throw new Error(`expected ok, got ${r.code}`);
  return r.value as T;
};
const code = (r: { ok: boolean; code?: string }) => (r.ok ? 'ok' : r.code);
const eq = (r: Rat, s: string | number) => expect(r.toString()).toBe(R(s).toString());

describe('percent of, what percent, change', () => {
  it('X% of Y', () => {
    eq(percentOfAmount(R(18), R(240)), '43.2');
    eq(percentOfAmount(R('7.5'), R(80)), 6);
    eq(percentOfAmount(R(0), R(80)), 0);
    eq(percentOfAmount(R(250), R(40)), 100);
    eq(percentOfAmount(R(10), R(-50)), -5);
  });
  it('X is what percent of Y (exact, not rounded)', () => {
    eq(val(whatPercent(R(45), R(60))).percent, 75);
    eq(val(whatPercent(R(1), R(3))).percent, '100/3');
    eq(val(whatPercent(R(0), R(7))).percent, 0);
    eq(val(whatPercent(R(90), R(60))).percent, 150);
    eq(val(whatPercent(R(1), R(3))).ratio, '1/3');
  });
  it('division by zero is a code', () => {
    expect(code(whatPercent(R(5), R(0)))).toBe('zero-whole');
    expect(code(percentChangeBetween(R(0), R(5)))).toBe('zero-base');
    expect(code(percentOff(R(0), R(5)))).toBe('zero-whole');
  });
  it('percent change, up, down, same', () => {
    expect(val(percentChangeBetween(R(80), R(100)))).toMatchObject({ direction: 'up' });
    eq(val(percentChangeBetween(R(80), R(100))).percent, 25);
    eq(val(percentChangeBetween(R(100), R(80))).percent, -20);
    expect(val(percentChangeBetween(R(100), R(80))).direction).toBe('down');
    expect(val(percentChangeBetween(R(50), R(50)))).toMatchObject({ direction: 'same' });
    eq(val(percentChangeBetween(R(50), R(50))).percent, 0);
    eq(val(percentChangeBetween(R(-50), R(-25))).percent, -50); // measured against the starting value's size... exact arithmetic: (-25 - -50) / -50
    eq(val(percentChangeBetween(R(3), R(4))).percent, '100/3');
  });
  it('percent off from a was and a now price', () => {
    const r = val(percentOff(R(80), R(60)));
    eq(r.saved, 20);
    eq(r.percent, 25);
    eq(val(percentOff(R(60), R(80))).percent, '-100/3'); // a price rise reads as a negative saving
  });
});

describe('add and subtract a percent', () => {
  it('adds', () => {
    const a = adjustByPercent(R('49.99'), R(8), 'add');
    eq(a.result, '53.9892');
    eq(a.amount, '3.9992');
    eq(a.factor, '1.08');
    expect(roundMinor(a.result).toString()).toBe(R('53.99').toString());
  });
  it('subtracts', () => {
    const a = adjustByPercent(R(80), R(25), 'subtract');
    eq(a.result, 60);
    eq(a.factor, '0.75');
  });
  it('subtracting more than 100% goes below zero (it is arithmetic, not an error)', () => {
    eq(adjustByPercent(R(40), R(200), 'subtract').result, -40);
  });
  it('base 0 and percent 0', () => {
    eq(adjustByPercent(R(0), R(10), 'add').result, 0);
    eq(adjustByPercent(R(10), R(0), 'subtract').result, 10);
  });
  it('adding then subtracting the same percent does not return to the start', () => {
    eq(adjustByPercent(adjustByPercent(R(100), R(20), 'add').result, R(20), 'subtract').result, 96);
  });
});

describe('how much you save', () => {
  it('one discount: 49.99 with 25% off and 8% tax', () => {
    const s = val(savings(R('49.99'), [R(25)], R(8)));
    eq(s.discounted, '37.4925');
    eq(s.saved, '12.4975');
    eq(s.tax, '2.9994');
    eq(s.final, '40.4919');
    expect(roundMinor(s.final).toString()).toBe(R('40.49').toString());
    eq(s.effectivePct, 25);
    expect(s.steps).toHaveLength(1);
  });
  it('two discounts are taken one after the other: 20% then 10% on 100 is 72, a 28% saving, not 30%', () => {
    const s = val(savings(R(100), [R(20), R(10)]));
    expect(s.steps.map((x) => [x.before.toString(), x.off.toString(), x.after.toString()])).toEqual([['100', '20', '80'], ['80', '8', '72']]);
    eq(s.discounted, 72);
    eq(s.saved, 28);
    eq(s.effectivePct, 28);
    eq(s.addedPct, 30);
    eq(s.addedSaved, 30);
    eq(s.overstated, 2);
  });
  it('the order of two discounts does not change the price', () => {
    const a = val(savings(R('59.99'), [R(15), R(30)]));
    const b = val(savings(R('59.99'), [R(30), R(15)]));
    eq(a.discounted, b.discounted.toString());
    // 59.99 * 0.85 * 0.70
    eq(a.discounted, R('59.99').mul(R('0.85')).mul(R('0.7')).toString());
  });
  it('three discounts: 10% three times on 1000 is 729', () => {
    const s = val(savings(R(1000), [R(10), R(10), R(10)]));
    eq(s.discounted, 729);
    eq(s.saved, 271);
  });
  it('no discount, 100% off, free price', () => {
    eq(val(savings(R(50), [])).discounted, 50);
    eq(val(savings(R(50), [])).saved, 0);
    eq(val(savings(R(50), [R(100)])).discounted, 0);
    eq(val(savings(R(0), [R(20), R(10)])).effectivePct, 0);
    eq(val(savings(R(0), [R(20)])).final, 0);
  });
  it('two discounts over 100 together: the "added" figure is held to the price', () => {
    const s = val(savings(R(100), [R(60), R(70)]));
    eq(s.discounted, 12);
    eq(s.addedPct, 130);
    eq(s.addedSaved, 100);
    eq(s.overstated, 12);
  });
  it('huge prices stay exact', () => {
    const s = val(savings(R('123456789012.34'), [R('12.5'), R('7.25')]));
    eq(s.discounted, R('123456789012.34').mul(R('0.875')).mul(R('0.9275')).toString());
  });
  it('invalid input is a typed error', () => {
    expect(code(savings(R(-1), [R(10)]))).toBe('negative');
    expect(code(savings(R(10), [R(10)], R(-1)))).toBe('negative');
    expect(code(savings(R(10), [R(-1)]))).toBe('out-of-range');
    expect(code(savings(R(10), [R('100.01')]))).toBe('out-of-range');
    expect(code(savings(R(10), [R(1), R(1), R(1), R(1), R(1)]))).toBe('too-many');
  });
});
