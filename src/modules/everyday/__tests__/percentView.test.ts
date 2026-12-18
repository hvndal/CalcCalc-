import { Rat } from '../../../engine/rat';
import { EN } from '../../../engine/numberSyntax';
import { adjustByPercent, percentChangeBetween, percentOfAmount, savings, whatPercent } from '../../../engine/percent';
import { formatMoney } from '../../../features/money';
import { adjustSums, changeSums, moneyWorkingFmt, percentOfSums, plainFmt, savingsSums, whatPercentSums } from '../percentView';

const R = (s: string | number) => Rat.of(s);
const n = plainFmt(EN);
const m = (r: Rat) => formatMoney(r, EN);
const w = moneyWorkingFmt(EN);
const sums = (list: { sum: string }[]) => list.map((x) => x.sum);

describe('the percentage tasks, with hand-computed values', () => {
  it('18% of 240 is 43.2', () => {
    const res = percentOfAmount(R(18), R(240));
    expect(res.eq(R('43.2'))).toBe(true);
    expect(sums(percentOfSums(R(18), R(240), res, n))).toEqual(['18 ÷ 100 × 240 = 43.2']);
  });
  it('45 is 75% of 60, kept as the fraction 3/4 on the way', () => {
    const r = whatPercent(R(45), R(60));
    if (!r.ok) throw new Error('expected a value');
    expect(r.value.percent.eq(R(75))).toBe(true);
    expect(sums(whatPercentSums(R(45), R(60), r.value.ratio, r.value.percent, n, EN))).toEqual([
      '45 ÷ 60 = 3/4 (0.75)',
      '0.75 × 100 = 75%',
    ]);
  });
  it('1 is a third of 3: the percent does not end and is marked rounded', () => {
    const r = whatPercent(R(1), R(3));
    if (!r.ok) throw new Error('expected a value');
    expect(sums(whatPercentSums(R(1), R(3), r.value.ratio, r.value.percent, n, EN))).toEqual([
      '1 ÷ 3 = 1/3 (≈ 0.333333)',
      '≈ 0.333333 × 100 = ≈ 33.3333%',
    ]);
  });
  it('whole numbers print without a fraction: 6 of 3 is 200%', () => {
    const r = whatPercent(R(6), R(3));
    if (!r.ok) throw new Error('expected a value');
    expect(sums(whatPercentSums(R(6), R(3), r.value.ratio, r.value.percent, n, EN))).toEqual(['6 ÷ 3 = 2', '2 × 100 = 200%']);
  });
  it('80 to 100 is up 25%; 100 to 80 is down 20%', () => {
    const up = percentChangeBetween(R(80), R(100));
    if (!up.ok) throw new Error('expected a value');
    expect(up.value.percent.eq(R(25))).toBe(true);
    expect(up.value.direction).toBe('up');
    expect(sums(changeSums(R(80), R(100), up.value, n, EN))).toEqual(['100 − 80 = 20', '20 ÷ 80 × 100 = 25%']);
    const down = percentChangeBetween(R(100), R(80));
    if (!down.ok) throw new Error('expected a value');
    expect(down.value.percent.eq(R(-20))).toBe(true);
    expect(sums(changeSums(R(100), R(80), down.value, n, EN))).toEqual(['80 − 100 = -20', '-20 ÷ 100 × 100 = -20%']);
  });
  it('a change from 0 has no percent', () => {
    expect(percentChangeBetween(R(0), R(5))).toEqual({ ok: false, code: 'zero-base' });
    expect(whatPercent(R(5), R(0))).toEqual({ ok: false, code: 'zero-whole' });
  });
  it('49.99 plus 8% is 53.9892, exactly; minus 8% is 45.9908', () => {
    const plus = adjustByPercent(R('49.99'), R(8), 'add');
    expect(plus.result.eq(R('53.9892'))).toBe(true);
    expect(sums(adjustSums(R('49.99'), R(8), plus, 'add', n))).toEqual(['49.99 × 8% = 3.9992', '49.99 + 3.9992 = 53.9892']);
    const minus = adjustByPercent(R('49.99'), R(8), 'subtract');
    expect(minus.result.eq(R('45.9908'))).toBe(true);
    expect(sums(adjustSums(R('49.99'), R(8), minus, 'subtract', n))[1]).toBe('49.99 − 3.9992 = 45.9908');
  });
});

describe('savings', () => {
  it('100 with 20% off then 10% off saves 28 and costs 72: 28%, not 30%', () => {
    const r = savings(R(100), [R(20), R(10)]);
    if (!r.ok) throw new Error('expected a value');
    const s = r.value;
    expect(s.saved.eq(R(28))).toBe(true);
    expect(s.final.eq(R(72))).toBe(true);
    expect(s.effectivePct.eq(R(28))).toBe(true);
    expect(s.addedPct.eq(R(30))).toBe(true);
    expect(s.overstated.eq(R(2))).toBe(true); // 30% of 100 would be 30, not 28
    expect(sums(savingsSums(s, R(0), n, w, EN))).toEqual([
      '100.00 × 20% = 20.00',
      '100.00 − 20.00 = 80.00',
      '80.00 × 10% = 8.00',
      '80.00 − 8.00 = 72.00',
      '28.00 ÷ 100.00 × 100 = 28%',
    ]);
  });
  it('one discount with tax: 49.99 at 25% off plus 8% tax', () => {
    const r = savings(R('49.99'), [R(25)], R(8));
    if (!r.ok) throw new Error('expected a value');
    // 49.99 x 0.75 = 37.4925; tax 2.9994; final 40.4919
    expect(r.value.discounted.eq(R('37.4925'))).toBe(true);
    expect(r.value.final.eq(R('40.4919'))).toBe(true);
    expect(m(r.value.final)).toBe('40.49'); // the result line is to the cent
    expect(sums(savingsSums(r.value, R(8), n, w, EN)).at(-1)).toBe('37.4925 + 8% = 40.4919'); // the working is not
  });
  it('the working reconciles: a step rounded to the cent would show 6.67 - 2.22 = 4.44, which is not what it is', () => {
    // 10.00 at 33.33% off is 3.333 (6.667 left); 33.33% off that is 2.2221111 (about 2.222111), leaving about 4.444889
    const r = savings(R('10.00'), [R('33.33'), R('33.33')]);
    if (!r.ok) throw new Error('expected a value');
    expect(sums(savingsSums(r.value, R(0), n, w, EN))).toEqual([
      '10.00 × 33.33% = 3.333',
      '10.00 − 3.333 = 6.667',
      '6.667 × 33.33% = ≈ 2.222111',
      '6.667 − ≈ 2.222111 = ≈ 4.444889',
      '≈ 5.555111 ÷ 10.00 × 100 = ≈ 55.55%',
    ]);
  });
  it('a discount above 100% is an error', () => {
    expect(savings(R(100), [R(120)])).toEqual({ ok: false, code: 'out-of-range' });
  });
});
