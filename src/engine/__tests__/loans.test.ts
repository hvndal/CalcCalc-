import { Rat } from '../rat';
import { amortize, centsToRat, extraImpact, mortgage, monthlyPayment, rentVsBuy, toCents, RENT_BUY_DEFAULTS, RENT_BUY_FIELDS, type LoanInput, type RentBuyInput } from '../loans';

const R = (s: string | number) => Rat.of(s);
const val = <T,>(r: { ok: boolean; value?: T; code?: string }): T => {
  if (!r.ok) throw new Error(`expected ok, got ${r.code}`);
  return r.value as T;
};
const code = (r: { ok: boolean; code?: string }) => (r.ok ? 'ok' : r.code);
const sum = (xs: bigint[]) => xs.reduce((a, b) => a + b, 0n);

const L300: LoanInput = { principal: R(300000), annualRatePct: R('6.5'), termMonths: 360 };

// Expected values below were worked out independently with Python fractions (exact), using the rounding rule in loans.ts.
describe('loan payment and amortization (monthly)', () => {
  it('30 years at 6.5% on 300000 is 1896.20 a month', () => {
    const a = val(amortize(L300));
    expect(a.summary.payment).toBe(189620n); // 1896.2041 exact, rounded half up to the cent
    expect(a.summary.periods).toBe(360);
    expect(a.rows).toHaveLength(360);
    expect(monthlyPayment(30000000n, R('6.5').div(R(1200)), 360)).toBe(189620n);
  });
  it('first month: interest 1625.00, principal 271.20, balance 299728.80', () => {
    const r = val(amortize(L300)).rows[0];
    expect(r).toMatchObject({ n: 1, payment: 189620n, interest: 162500n, principal: 27120n, extra: 0n, balance: 29972880n });
  });
  it('the last payment clears the balance to exactly 0 (1900.91 here: it absorbs the rounding)', () => {
    const a = val(amortize(L300));
    const last = a.rows[359];
    expect(last).toMatchObject({ n: 360, payment: 190091n, interest: 1024n, principal: 189067n, balance: 0n });
    expect(a.summary.lastPayment).toBe(190091n);
  });
  it('totals: 382,636.71 interest, 682,636.71 paid', () => {
    const s = val(amortize(L300)).summary;
    expect(s.totalInterest).toBe(38263671n);
    expect(s.totalPaid).toBe(68263671n);
  });
  it('every row adds up, balances fall, principal paid sums to the loan', () => {
    const a = val(amortize(L300));
    let prev = a.summary.principal;
    for (const r of a.rows) {
      expect(r.payment).toBe(r.interest + r.principal);
      expect(r.balance).toBe(prev - r.principal);
      expect(r.balance).toBeLessThan(prev);
      prev = r.balance;
    }
    expect(sum(a.rows.map((r) => r.principal))).toBe(30000000n);
    expect(sum(a.rows.map((r) => r.interest))).toBe(a.summary.totalInterest);
    expect(sum(a.rows.map((r) => r.payment))).toBe(a.summary.totalPaid);
  });
  it('20000 at 7% over 5 years: 396.02 a month, 3761.48 interest', () => {
    const s = val(amortize({ principal: R(20000), annualRatePct: R(7), termMonths: 60 })).summary;
    expect(s.payment).toBe(39602n);
    expect(s.totalInterest).toBe(376148n);
    expect(s.lastPayment).toBe(39630n);
  });
  it('0% interest: principal / periods, the last payment takes the cents', () => {
    const s = val(amortize({ principal: R(12000), annualRatePct: R(0), termMonths: 12 })).summary;
    expect(s).toMatchObject({ payment: 100000n, totalInterest: 0n, totalPaid: 1200000n, periods: 12 });
    const rows = val(amortize({ principal: R(10000), annualRatePct: R(0), termMonths: 3 })).rows;
    expect(rows.map((r) => r.payment)).toEqual([333333n, 333333n, 333334n]);
    expect(rows[2].balance).toBe(0n);
  });
  it('1 month term repays principal plus one month of interest', () => {
    const s = val(amortize({ principal: R(1200), annualRatePct: R(12), termMonths: 1 })).summary;
    expect(s).toMatchObject({ payment: 121200n, totalInterest: 1200n, periods: 1 });
  });
  it('very small and very large loans', () => {
    const tiny = val(amortize({ principal: R('0.05'), annualRatePct: R('6.5'), termMonths: 360 }));
    expect(tiny.rows[tiny.rows.length - 1].balance).toBe(0n);
    expect(tiny.summary.totalPaid >= 5n).toBe(true);
    const huge = val(amortize({ principal: R(1_000_000_000_000), annualRatePct: R(100), termMonths: 600 }));
    // at 100% over 50 years the payment is almost pure interest, so cent-rounding decides how fast it ends: just check it does
    expect(huge.rows.length).toBeLessThanOrEqual(600);
    expect(huge.rows[huge.rows.length - 1].balance).toBe(0n);
    expect(sum(huge.rows.map((r) => r.principal))).toBe(100_000_000_000_000n);
  });
  it('rounds the principal typed in to cents, half up', () => {
    expect(toCents(R('1234.565'))).toBe(123457n);
    expect(toCents(R('0.004'))).toBe(0n);
    expect(centsToRat(123457n).toString()).toBe('123457/100');
  });
});

describe('dates in the table', () => {
  it('monthly dates keep the day of the first payment, clamped, without drifting', () => {
    const a = val(amortize({ ...L300, termMonths: 12, firstPayment: { y: 2026, m: 1, d: 31 } }));
    expect(a.rows.slice(0, 4).map((r) => r.date)).toEqual([{ y: 2026, m: 1, d: 31 }, { y: 2026, m: 2, d: 28 }, { y: 2026, m: 3, d: 31 }, { y: 2026, m: 4, d: 30 }]);
    expect(a.summary.payoffDate).toEqual({ y: 2026, m: 12, d: 31 });
    expect(a.summary.firstDate).toEqual({ y: 2026, m: 1, d: 31 });
  });
  it('30 years from 15 Jan 2027 ends on 15 Dec 2056', () => {
    expect(val(amortize({ ...L300, firstPayment: { y: 2027, m: 1, d: 15 } })).summary.payoffDate).toEqual({ y: 2056, m: 12, d: 15 });
  });
  it('without a start date the dates are null', () => {
    const a = val(amortize(L300));
    expect(a.rows[0].date).toBeNull();
    expect(a.summary.payoffDate).toBeNull();
  });
  it('rejects a start date that does not exist and one whose last payment falls past year 9999', () => {
    expect(code(amortize({ ...L300, firstPayment: { y: 2026, m: 2, d: 30 } }))).toBe('date');
    expect(code(amortize({ ...L300, firstPayment: { y: 9990, m: 1, d: 1 } }))).toBe('date');
  });
});

describe('extra payments', () => {
  it('200 a month extra pays 30 years off in 277 payments and saves 103,450.19 interest', () => {
    const e = val(extraImpact({ ...L300, extraPerPeriod: R(200) }));
    expect(e.withExtra.periods).toBe(277);
    expect(e.withExtra.totalInterest).toBe(27918652n);
    expect(e.withExtra.lastPayment).toBe(63532n);
    expect(e.interestSaved).toBe(10345019n);
    expect(e.periodsSaved).toBe(83);
    expect(e.without.totalInterest).toBe(38263671n);
  });
  it('rows show the extra and the table still ends at 0', () => {
    const a = val(amortize({ ...L300, extraPerPeriod: R(200) }));
    expect(a.rows[0]).toMatchObject({ payment: 209620n, extra: 20000n, interest: 162500n, principal: 47120n });
    expect(a.rows[276].balance).toBe(0n);
    expect(a.rows[276].extra).toBe(0n); // the last payment is smaller than a regular one
    expect(a.rows).toHaveLength(277);
  });
  it('a one-time extra of 10000 at payment 12', () => {
    const a = val(amortize({ ...L300, oneTimeExtra: { period: 12, amount: R(10000) } }));
    expect(a.summary.periods).toBe(329);
    expect(a.summary.totalInterest).toBe(33240631n);
    expect(a.summary.lastPayment).toBe(45271n);
    expect(a.rows[11].extra).toBe(1000000n);
    expect(a.rows[10].extra).toBe(0n);
  });
  it('with no extras the impact is zero', () => {
    const e = val(extraImpact(L300));
    expect(e.interestSaved).toBe(0n);
    expect(e.periodsSaved).toBe(0);
  });
  it('an extra larger than the balance just finishes the loan', () => {
    const a = val(amortize({ principal: R(1000), annualRatePct: R(5), termMonths: 12, extraPerPeriod: R(1000) }));
    expect(a.summary.periods).toBe(1);
    expect(a.rows[0].balance).toBe(0n);
  });
});

describe('bi-weekly: half the monthly payment every 14 days, rate / 26 per period', () => {
  it('300000 at 6.5%: 948.10 every two weeks, done in 628 payments, 294,513.45 interest', () => {
    const s = val(amortize({ ...L300, frequency: 'biweekly' })).summary;
    expect(s).toMatchObject({ payment: 94810n, periods: 628, totalInterest: 29451345n, lastPayment: 5475n, frequency: 'biweekly' });
    expect(s.ratePerPeriod.eq(R('6.5').div(R(100)).div(R(26)))).toBe(true);
  });
  it('dates move 14 days at a time', () => {
    const a = val(amortize({ ...L300, frequency: 'biweekly', firstPayment: { y: 2026, m: 1, d: 2 } }));
    expect(a.rows[1].date).toEqual({ y: 2026, m: 1, d: 16 });
    expect(a.rows[2].date).toEqual({ y: 2026, m: 1, d: 30 });
    expect(a.rows[3].date).toEqual({ y: 2026, m: 2, d: 13 });
  });
  it('is paid off sooner than the monthly loan', () => {
    const m = val(amortize(L300)).summary;
    const b = val(amortize({ ...L300, frequency: 'biweekly' })).summary;
    expect(b.periods * 14).toBeLessThan(m.periods * 30.4);
    expect(b.totalInterest).toBeLessThan(m.totalInterest);
  });
});

describe('loan input errors are typed, never NaN or a throw', () => {
  const base = L300;
  it.each([
    ['principal 0', { ...base, principal: R(0) }, 'principal'],
    ['negative principal', { ...base, principal: R(-5) }, 'principal'],
    ['sub-cent principal', { ...base, principal: R('0.004') }, 'principal'],
    ['principal over a trillion', { ...base, principal: R(1_000_000_000_001) }, 'principal'],
    ['negative rate', { ...base, annualRatePct: R(-1) }, 'rate'],
    ['rate above 100', { ...base, annualRatePct: R('100.01') }, 'rate'],
    ['rate with absurdly many decimals', { ...base, annualRatePct: R('6.1234567890123') }, 'rate'],
    ['term 0', { ...base, termMonths: 0 }, 'term'],
    ['term 601 months', { ...base, termMonths: 601 }, 'term'],
    ['fractional term', { ...base, termMonths: 12.5 }, 'term'],
    ['NaN term', { ...base, termMonths: NaN }, 'term'],
    ['negative extra', { ...base, extraPerPeriod: R(-1) }, 'extra'],
    ['extra above the principal', { ...base, extraPerPeriod: R(300001) }, 'extra'],
    ['one-time extra at payment 0', { ...base, oneTimeExtra: { period: 0, amount: R(5) } }, 'extra'],
    ['one-time extra after the term', { ...base, oneTimeExtra: { period: 400, amount: R(5) } }, 'extra'],
  ] as const)('%s', (_n, input, expected) => {
    expect(code(amortize(input as LoanInput))).toBe(expected);
  });
  it('a one-time extra after the loan is paid off is refused, not silently dropped', () => {
    for (const input of [L300, { ...L300, frequency: 'biweekly' as const }]) {
      const n = val(amortize(input)).summary.periods;
      expect(code(amortize({ ...input, oneTimeExtra: { period: n, amount: R(5) } }))).toBe('ok');
      expect(code(amortize({ ...input, oneTimeExtra: { period: n + 1, amount: R(5) } }))).toBe('extra');
    }
  });
  it('boundaries that are allowed: 100 % rate, 600 months, 1 cent', () => {
    expect(code(amortize({ ...base, annualRatePct: R(100) }))).toBe('ok');
    expect(code(amortize({ ...base, termMonths: 600 }))).toBe('ok');
    expect(code(amortize({ ...base, principal: R('0.01') }))).toBe('ok');
  });
});

describe('mortgage', () => {
  const M = { price: R(400000), down: { kind: 'percent', value: R(20) }, annualRatePct: R('6.5'), termMonths: 360 } as const;
  it('400000, 20% down, 6.5%, 30 years: loan 320000, 2022.62 principal and interest', () => {
    const m = val(mortgage(M));
    expect(m).toMatchObject({ price: 40000000n, down: 8000000n, loan: 32000000n, principalAndInterest: 202262n, monthlyPmi: 0n, pmiEndsAfterPayment: null, monthlyTotal: 202262n });
    expect(m.downPct.toString()).toBe('20');
    expect(m.ltvPct.toString()).toBe('80');
    expect(m.summary.periods).toBe(360);
    expect(m.loanInput.principal.toString()).toBe('320000');
  });
  it('adds tax, insurance and HOA as yearly / 12 (and monthly HOA), each rounded to a cent', () => {
    const m = val(mortgage({ ...M, propertyTaxYearly: R(4800), insuranceYearly: R(1200), hoaMonthly: R(150) }));
    expect(m).toMatchObject({ monthlyTax: 40000n, monthlyInsurance: 10000n, monthlyHoa: 15000n, monthlyTotal: 202262n + 65000n });
    const odd = val(mortgage({ ...M, propertyTaxYearly: R('1000') }));
    expect(odd.monthlyTax).toBe(8333n); // 83.33
    expect(val(mortgage({ ...M, propertyTaxYearly: R('1000.06') })).monthlyTax).toBe(8334n); // 100006 cents / 12 = 8333.83, rounded up
  });
  it('PMI: charged while the loan is above 80% of the price, and says when it stops', () => {
    const m = val(mortgage({ ...M, down: { kind: 'percent', value: R(5) }, pmiPct: R('0.5'), propertyTaxYearly: R(4800) }));
    expect(m.loan).toBe(38000000n);
    expect(m.principalAndInterest).toBe(240186n);
    expect(m.monthlyPmi).toBe(15833n); // 380000 * 0.5% / 12 = 158.33
    expect(m.pmiEndsAfterPayment).toBe(124); // balance first reaches 320000 (80% of 400000) after payment 124
    expect(m.monthlyTotal).toBe(240186n + 40000n + 15833n);
    expect(m.monthlyTotalAfterPmi).toBe(240186n + 40000n);
    expect(m.ltvPct.toString()).toBe('95');
  });
  it('no PMI at exactly 80% LTV, or when no PMI rate is given', () => {
    expect(val(mortgage({ ...M, pmiPct: R(1) })).monthlyPmi).toBe(0n);
    expect(val(mortgage({ ...M, down: { kind: 'percent', value: R(5) } })).monthlyPmi).toBe(0n);
  });
  it('a down payment as an amount is the same as the matching percent', () => {
    const a = val(mortgage({ ...M, down: { kind: 'amount', value: R(80000) } }));
    const p = val(mortgage(M));
    expect(a.loan).toBe(p.loan);
    expect(a.principalAndInterest).toBe(p.principalAndInterest);
    expect(a.downPct.toString()).toBe('20');
  });
  it('rounds a percent down payment to the cent, half up', () => {
    const m = val(mortgage({ ...M, price: R('333333.33'), down: { kind: 'percent', value: R('3.5') } }));
    expect(m.down).toBe(1166667n);
  });
  it('0% down and 0% interest', () => {
    const m = val(mortgage({ ...M, down: { kind: 'percent', value: R(0) }, annualRatePct: R(0) }));
    expect(m.loan).toBe(40000000n);
    expect(m.principalAndInterest).toBe(111111n); // 400000 / 360 = 1111.11
  });
  it.each([
    ['price 0', { ...M, price: R(0) }, 'price'],
    ['negative price', { ...M, price: R(-1) }, 'price'],
    ['negative down', { ...M, down: { kind: 'amount', value: R(-1) } }, 'down'],
    ['down equal to the price', { ...M, down: { kind: 'amount', value: R(400000) } }, 'down'],
    ['down above the price', { ...M, down: { kind: 'amount', value: R(500000) } }, 'down'],
    ['down 100 percent', { ...M, down: { kind: 'percent', value: R(100) } }, 'down'],
    ['negative tax', { ...M, propertyTaxYearly: R(-1) }, 'costs'],
    ['negative insurance', { ...M, insuranceYearly: R(-1) }, 'costs'],
    ['negative HOA', { ...M, hoaMonthly: R(-1) }, 'costs'],
    ['PMI above 100 percent', { ...M, pmiPct: R(101) }, 'costs'],
    ['bad rate', { ...M, annualRatePct: R(-1) }, 'rate'],
    ['bad term', { ...M, termMonths: 0 }, 'term'],
  ] as const)('error: %s', (_n, input, expected) => {
    expect(code(mortgage(input as never))).toBe(expected);
  });
});

describe('rent versus buy', () => {
  const base: RentBuyInput = { ...RENT_BUY_DEFAULTS, homePrice: R(400000), monthlyRent: R(2200) };

  it('lists every assumption with a default (all but the price and the rent have one)', () => {
    const ids = RENT_BUY_FIELDS.map((f) => f.id).sort();
    expect(ids).toEqual(Object.keys(base).sort());
    for (const f of RENT_BUY_FIELDS) expect(f.labelKey).toBe(`rentbuy.field.${f.id}`);
    expect(Object.keys(RENT_BUY_DEFAULTS).sort()).toEqual(ids.filter((k) => k !== 'homePrice' && k !== 'monthlyRent').sort());
  });

  it('400000 home, 2200 rent, defaults: buying pulls ahead in year 7 (independent Python run)', () => {
    const r = val(rentVsBuy(base));
    expect(r.breakEvenYear).toBe(7);
    expect(r.upfront).toBe(9200000n); // 80000 down + 12000 closing
    expect(r.loan).toBe(32000000n);
    expect(r.monthlyPayment).toBe(202262n);
    expect(r.years).toHaveLength(10);
    expect(r.years[0]).toMatchObject({ year: 1, homeValue: 41200000n, loanBalance: 31642324n, equityAfterSelling: 7085676n, buyerSavings: 0n, buyerWealth: 7085676n, renterWealth: 10356193n, advantage: -3270517n, rentPaid: 2640000n, ownerPaid: 3407148n });
    expect(r.years[6]).toMatchObject({ year: 7, buyerWealth: 17310083n, renterWealth: 17154817n, advantage: 155266n });
    expect(r.years[9]).toMatchObject({ year: 10, homeValue: 53756655n, loanBalance: 27128324n, buyerWealth: 23402932n, renterWealth: 20373341n, advantage: 3029591n });
    expect(r.years.map((y) => y.advantage < 0n)).toEqual([true, true, true, true, true, true, false, false, false, false]);
  });
  it('30 years: the loan is gone and the buyer has stopped paying a mortgage (independent Python run)', () => {
    const r = val(rentVsBuy({ ...base, years: 30 }));
    expect(r.years[29]).toMatchObject({ year: 30, homeValue: 97090499n, loanBalance: 0n, equityAfterSelling: 91265069n, buyerSavings: 14734045n, buyerWealth: 105999114n, renterWealth: 46099803n, advantage: 59899311n, rentPaid: 6221328n, ownerPaid: 4736312n });
  });
  it('null when buying does not catch up inside the horizon', () => {
    const r = val(rentVsBuy({ ...base, homeGrowthPct: R(0), monthlyRent: R(1000) }));
    expect(r.breakEvenYear).toBeNull();
    expect(r.years[9]).toMatchObject({ homeValue: 40000000n, buyerWealth: 10471676n, renterWealth: 38807023n });
  });
  describe('break-even year follows the bottom line', () => {
    const dipping: RentBuyInput = {
      ...base, homePrice: R(500000), monthlyRent: R(3000), termYears: 15, mortgageRatePct: R(6), downPaymentPct: R(20),
      closingCostsPct: R(3), sellingCostsPct: R(7), propertyTaxPct: R(1), insurancePct: R(1), maintenancePct: R('0.5'),
      rentersInsuranceYearly: R(900), homeGrowthPct: R(4), rentGrowthPct: R(1), investReturnPct: R('7.5'),
    };
    it('ahead in years 6 to 15 but behind in 16 and 17: no break-even year, and the last year agrees', () => {
      const r = val(rentVsBuy({ ...dipping, years: 17 }));
      expect(r.years.map((y) => y.advantage >= 0n)).toEqual([...Array(5).fill(false), ...Array(10).fill(true), false, false]);
      expect(r.breakEvenYear).toBeNull();
    });
    it('ahead from year 6 to the end of a 15-year horizon: the break-even year is 6', () => {
      const r = val(rentVsBuy({ ...dipping, years: 15 }));
      expect(r.years[14].advantage).toBeGreaterThanOrEqual(0n);
      expect(r.breakEvenYear).toBe(6);
    });
  });
  it('hand-checkable case: no growth, no costs, 0% loan, same monthly outlay', () => {
    // 120000 home, 50% down = 60000 kept by the renter; loan 60000 at 0% over 10 years = 500 a month = the rent.
    const r = val(rentVsBuy({
      ...RENT_BUY_DEFAULTS, homePrice: R(120000), monthlyRent: R(500), downPaymentPct: R(50), mortgageRatePct: R(0), termYears: 10,
      closingCostsPct: R(0), sellingCostsPct: R(0), propertyTaxPct: R(0), insurancePct: R(0), maintenancePct: R(0),
      homeGrowthPct: R(0), rentGrowthPct: R(0), investReturnPct: R(0), years: 1,
    }));
    // the buyer paid 6000 of principal (balance 54000, equity 66000); the renter still has 60000
    expect(r.years[0]).toMatchObject({ homeValue: 12000000n, loanBalance: 5400000n, equityAfterSelling: 6600000n, buyerWealth: 6600000n, renterWealth: 6000000n, advantage: 600000n, rentPaid: 600000n, ownerPaid: 600000n });
    expect(r.breakEvenYear).toBe(1);
  });
  it('returns the inputs it used and the note keys', () => {
    const r = val(rentVsBuy(base));
    expect(r.input).toBe(base);
    expect(r.noteKeys).toEqual(['rentbuy.note.estimate', 'rentbuy.note.method', 'rentbuy.note.notIncluded']);
  });
  it('a horizon longer than the loan is fine (payments stop after the term)', () => {
    const r = val(rentVsBuy({ ...base, termYears: 5, years: 8 }));
    expect(r.years[7].loanBalance).toBe(0n);
    expect(r.years[7].ownerPaid).toBeLessThan(r.years[0].ownerPaid);
  });
  it.each([
    ['price 0', { homePrice: R(0) }, 'price'],
    ['rent 0', { monthlyRent: R(0) }, 'rent'],
    ['negative rent', { monthlyRent: R(-5) }, 'rent'],
    ['years 0', { years: 0 }, 'horizon'],
    ['years 41', { years: 41 }, 'horizon'],
    ['fractional years', { years: 2.5 }, 'horizon'],
    ['term over 50 years', { termYears: 51 }, 'term'],
    ['down 100 percent', { downPaymentPct: R(100) }, 'down'],
    ['negative down', { downPaymentPct: R(-1) }, 'down'],
    ['negative rate', { mortgageRatePct: R(-1) }, 'rate'],
    ['negative closing costs', { closingCostsPct: R(-1) }, 'costs'],
    ['maintenance above 100 percent', { maintenancePct: R(101) }, 'costs'],
    ['negative renters insurance', { rentersInsuranceYearly: R(-1) }, 'costs'],
    ['home growth above 30', { homeGrowthPct: R(31) }, 'growth'],
    ['rent growth below -20', { rentGrowthPct: R(-21) }, 'growth'],
    ['return above 30', { investReturnPct: R(31) }, 'growth'],
  ] as const)('error: %s', (_n, patch, expected) => {
    expect(code(rentVsBuy({ ...base, ...patch }))).toBe(expected);
  });
  it('accepts the edges of the allowed ranges', () => {
    expect(code(rentVsBuy({ ...base, homeGrowthPct: R(-20), rentGrowthPct: R(30), investReturnPct: R(0), years: 40, termYears: 50 }))).toBe('ok');
    expect(code(rentVsBuy({ ...base, downPaymentPct: R(0), years: 1 }))).toBe('ok');
  });
});
