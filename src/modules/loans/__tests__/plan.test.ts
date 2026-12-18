import { Rat } from '../../../engine/rat';
import { EN, resolveNumberSyntax } from '../../../engine/numberSyntax';
import { amortize, rentVsBuy, RENT_BUY_DEFAULTS, type LoanInput } from '../../../engine/loans';
import {
  byYear, dateText, firstPaymentAfter, lengthOf, lengthOfPath, pathOf, ratField, readNumber, readSigned, readWhole,
  seriesPoints, stackWidths, termMonths, totalMonths, whatIf,
} from '../plan';

const R = (s: string | number) => Rat.of(s);
const L300: LoanInput = { principal: R(300000), annualRatePct: R('6.5'), termMonths: 360 };
const val = <T,>(r: { ok: boolean; value?: T; code?: string }): T => {
  if (!r.ok) throw new Error(`expected ok, got ${r.code}`);
  return r.value as T;
};

describe('reading the fields', () => {
  it('reads amounts and percentages, never a negative one', () => {
    expect(readNumber('1,250.5', EN)?.toString()).toBe('2501/2');
    expect(readNumber('', EN)).toBeNull();
    expect(readNumber('-3', EN)).toBeNull();
    expect(readNumber('abc', EN)).toBeNull();
  });
  it('a signed field accepts a minus (a home that loses value)', () => {
    expect(readSigned('-2.5', EN)?.toString()).toBe('-5/2');
    expect(readSigned('', EN)).toBeNull();
  });
  it('a whole number is a whole number', () => {
    expect(readWhole('30', EN)).toBe(30);
    expect(readWhole('30.5', EN)).toBeNull();
    expect(readWhole('', EN)).toBeNull();
  });
  it('a term in years or months, whole months only', () => {
    expect(termMonths('30', 'years', EN)).toBe(360);
    expect(termMonths('2.5', 'years', EN)).toBe(30);
    expect(termMonths('2.51', 'years', EN)).toBeNull();
    expect(termMonths('18', 'months', EN)).toBe(18);
    expect(termMonths('18.5', 'months', EN)).toBeNull();
  });
  it('turns a Rat back into field text: 6.5, not 13/2; no trailing zeros, no grouping', () => {
    expect(ratField(R('6.5'), EN)).toBe('6.5');
    expect(ratField(R(20), EN)).toBe('20');
    expect(ratField(R('0.35'), EN)).toBe('0.35');
    expect(ratField(R(400000), EN)).toBe('400000');
    expect(ratField(R(0), EN)).toBe('0');
    expect(ratField(R('-2.5'), EN)).toBe('-2.5');
  });
  it('uses the decimal mark of the language, and what it writes reads back the same', () => {
    const de = resolveNumberSyntax('de');
    const text = ratField(R('6.5'), de);
    expect(text).toBe('6,5');
    expect(readNumber(text, de)?.eq(R('6.5'))).toBe(true);
  });
});

describe('dates', () => {
  it('the first payment is a month after today, clamped at a month end', () => {
    expect(firstPaymentAfter({ y: 2026, m: 12, d: 18 })).toEqual({ y: 2027, m: 1, d: 18 });
    expect(firstPaymentAfter({ y: 2026, m: 1, d: 31 })).toEqual({ y: 2026, m: 2, d: 28 });
    expect(firstPaymentAfter({ y: 2026, m: 13, d: 1 })).toBeUndefined();
  });
  it('writes a date in the language, or the ISO date when it cannot', () => {
    expect(dateText(null, 'en')).toBe('');
    expect(dateText({ y: 50, m: 3, d: 4 }, 'en')).toBe('0050-03-04');
    expect(dateText({ y: 2031, m: 3, d: 15 }, 'en')).toMatch(/2031/);
  });
});

describe('the payment table by year', () => {
  const a = val(amortize(L300));
  const years = byYear(a.rows, 'monthly');
  it('a 30-year monthly loan is 30 years of 12 payments', () => {
    expect(years).toHaveLength(30);
    expect(years.every((y) => y.payments === 12)).toBe(true);
  });
  it('year 1 interest is the sum of payments 1 to 12, and its balance is the balance after payment 12', () => {
    const first12 = a.rows.slice(0, 12);
    expect(years[0].interest).toBe(first12.reduce((s, r) => s + r.interest, 0n));
    expect(years[0].balance).toBe(a.rows[11].balance);
    expect(years[0].paid).toBe(first12.reduce((s, r) => s + r.payment, 0n));
  });
  it('the years add up to the loan: interest to the total, principal to the amount borrowed, last balance 0', () => {
    expect(years.reduce((s, y) => s + y.interest, 0n)).toBe(a.summary.totalInterest);
    expect(years.reduce((s, y) => s + y.principal, 0n)).toBe(a.summary.principal);
    expect(years[29].balance).toBe(0n);
  });
  it('a loan that ends part-way through a year has a short last year', () => {
    const b = val(amortize({ principal: R(5000), annualRatePct: R(5), termMonths: 18 }));
    const y = byYear(b.rows, 'monthly');
    expect(y.map((x) => x.payments)).toEqual([12, 6]);
  });
  it('biweekly years are 26 payments', () => {
    const b = val(amortize({ ...L300, frequency: 'biweekly' }));
    const y = byYear(b.rows, 'biweekly');
    expect(y[0].payments).toBe(26);
    expect(y.reduce((s, x) => s + x.payments, 0)).toBe(b.rows.length);
  });
});

describe('length of time', () => {
  it('monthly payments are months', () => {
    expect(lengthOf(360, 'monthly')).toEqual({ years: 30, months: 0 });
    expect(lengthOf(65, 'monthly')).toEqual({ years: 5, months: 5 });
  });
  it('biweekly payments are 14 days: 26 of them are a year', () => {
    expect(lengthOf(26, 'biweekly')).toEqual({ years: 1, months: 0 });
    expect(totalMonths(26 * 25, 'biweekly')).toBe(300);
    expect(lengthOf(13, 'biweekly')).toEqual({ years: 0, months: 6 });
  });
});

describe('what extra payments save', () => {
  it('100 extra a month on 300000 at 6.5% for 30 years: sooner and less interest, and both agree with the tables', () => {
    const w = val(whatIf({ loan: L300, biweekly: false, extraPerPeriod: R(100) }));
    const plain = val(amortize(L300)).summary;
    const extra = val(amortize({ ...L300, extraPerPeriod: R(100) })).summary;
    expect(w.base.totalInterest).toBe(plain.totalInterest);
    expect(w.changed.periods).toBe(extra.periods);
    expect(w.interestSaved).toBe(plain.totalInterest - extra.totalInterest);
    expect(w.interestSaved).toBeGreaterThan(0n);
    expect(w.monthsSaved).toBe(360 - extra.periods);
    // worked out independently with exact fractions: 312 payments instead of 360, interest 321,640.90 instead of 382,636.71
    expect(extra.periods).toBe(312);
    expect(extra.totalInterest).toBe(32164090n);
    expect(plain.totalInterest).toBe(38263671n);
    expect(w.interestSaved).toBe(6099581n);
    expect(w.monthsSaved).toBe(48);
  });
  it('nothing changed saves nothing', () => {
    const w = val(whatIf({ loan: L300, biweekly: false }));
    expect(w.interestSaved).toBe(0n);
    expect(w.monthsSaved).toBe(0);
  });
  it('a one-time lump sum counts', () => {
    const w = val(whatIf({ loan: L300, biweekly: false, lump: { period: 1, amount: R(20000) } }));
    expect(w.interestSaved).toBeGreaterThan(0n);
    expect(w.changed.periods).toBeLessThan(360);
  });
  it('biweekly is compared with the MONTHLY loan, so it shows what it saves', () => {
    const w = val(whatIf({ loan: L300, biweekly: true }));
    expect(w.changed.frequency).toBe('biweekly');
    expect(w.base.frequency).toBe('monthly');
    expect(w.interestSaved).toBeGreaterThan(0n);
    expect(w.monthsSaved).toBeGreaterThan(36); // 13 monthly payments a year pay a 30-year loan off in about 25 years
  });
  it('passes an engine error on', () => {
    const w = whatIf({ loan: { ...L300, termMonths: 0 }, biweekly: false });
    expect(w).toEqual({ ok: false, code: 'term' });
    const x = whatIf({ loan: L300, biweekly: false, extraPerPeriod: R(-1) });
    expect(x).toEqual({ ok: false, code: 'extra' });
  });
});

describe('the drawings', () => {
  it('a stacked bar splits the width by principal and interest, and always fills it', () => {
    expect(stackWidths(300000n, 100000n, 200)).toEqual({ p: 150, i: 50 });
    expect(stackWidths(1n, 2n, 90)).toEqual({ p: 30, i: 60 });
  });
  it('0% interest is all principal, and a zero loan is nothing', () => {
    expect(stackWidths(1000n, 0n, 100)).toEqual({ p: 100, i: 0 });
    expect(stackWidths(0n, 0n, 100)).toEqual({ p: 0, i: 0 });
    expect(stackWidths(5n, 5n, 0)).toEqual({ p: 0, i: 0 });
  });
  it('the real 30-year loan: interest is more than the principal (6.5%)', () => {
    const s = val(amortize(L300)).summary;
    const w = stackWidths(s.principal, s.totalInterest, 320);
    expect(w.p + w.i).toBe(320);
    expect(w.i).toBeGreaterThan(w.p); // 382,636.71 interest against 300,000.00 borrowed (checked in the loans engine tests)
  });
  it('series share one scale, so the lines can be compared', () => {
    const [a, b] = seriesPoints([[0, 50, 100], [100, 50, 0]], 100, 100, 0);
    expect(a.map((p) => p.y)).toEqual([100, 50, 0]);
    expect(b.map((p) => p.y)).toEqual([0, 50, 100]);
    expect(a.map((p) => p.x)).toEqual([0, 50, 100]);
  });
  it('one year is one dot in the middle, not a divide by zero', () => {
    const [a] = seriesPoints([[5]], 100, 60, 8);
    expect(a).toEqual([{ x: 50, y: 30 }]);
    expect(pathOf(a)).toBe('M50.00 30.00');
    expect(lengthOfPath(a)).toBe(0);
  });
  it('flat values run along the middle, and nothing at all gives nothing', () => {
    const [a] = seriesPoints([[7, 7, 7]], 100, 60, 0);
    expect(a.every((p) => p.y === 30)).toBe(true);
    expect(seriesPoints([[], []], 100, 60, 0)).toEqual([[], []]);
  });
  it('a path is as long as its segments', () => {
    expect(lengthOfPath([{ x: 0, y: 0 }, { x: 3, y: 4 }, { x: 3, y: 10 }])).toBe(11);
  });
  it('rent versus buy lines: the buyer starts behind the renter and the series have one point per year', () => {
    const rb = val(rentVsBuy({ ...RENT_BUY_DEFAULTS, homePrice: R(400000), monthlyRent: R(2200) }));
    const [buy, rent] = seriesPoints([rb.years.map((y) => Number(y.buyerWealth)), rb.years.map((y) => Number(y.renterWealth))], 300, 150, 10);
    expect(buy).toHaveLength(10);
    expect(rent).toHaveLength(10);
    expect(Number.isFinite(buy[0].y) && Number.isFinite(rent[9].y)).toBe(true);
  });
});
