/**
 * Loans, mortgages and rent-versus-buy, in whole cents.
 *
 * Money is `Cents` (bigint) from the first line to the last: nothing is ever accumulated in floating point, and no
 * exact `(1 + r)^n` balance is carried (its denominator would grow with every payment). Rates are exact `Rat`s.
 * Inputs are dollars as `Rat` (what `parseAmount` gives); the first thing every function does is round them to
 * cents, half up.
 *
 * THE ROUNDING RULE (a screen must be able to say it in one line; see `loans.note.rounding`):
 *   - the regular payment is the exact annuity payment, rounded half up to a cent;
 *   - each period's interest is balance x rate-per-period, rounded half up to a cent;
 *   - principal paid = payment - interest;
 *   - the LAST payment is whatever clears the balance (balance + that period's interest), so the table ends at exactly 0.
 * At 0% the payment is principal / periods, rounded, and the last payment absorbs the cents.
 *
 * Frequencies. `monthly`: 12 payments a year, rate/12 per period. `biweekly`: HALF of the monthly payment every 14 days,
 * 26 payments a year, rate/26 per period (the usual "bi-weekly payment plan"): it pays the loan off sooner than the
 * monthly one, because 26 half-payments are 13 monthly payments.
 *
 * Nothing here is advice. An estimate from the numbers typed in, with no fees, no rate changes and no taxes except
 * the ones the mortgage and rent-vs-buy functions list as inputs.
 */
import { Rat } from './rat';
import { addDays, addMonths, isValidYmd, type Ymd } from './dates';

export type Cents = bigint;
export const toCents = (dollars: Rat): Cents => dollars.mul(Rat.of(100)).round('half-up');
export const centsToRat = (c: Cents): Rat => Rat.of(c, 100n);

export type LoanErrorCode =
  | 'principal' // not above 0, or above MAX_PRINCIPAL
  | 'rate' // below 0, above 100 %, or typed with absurdly many digits
  | 'term' // not a whole number of months in 1..MAX_TERM_MONTHS
  | 'extra' // an extra payment below 0 or above the principal, or a one-time one at a payment that is not in the loan
  | 'date' // the first-payment date is not a real date, or a payment falls outside years 1..9999
  | 'price' // home price not above 0 or above MAX_PRINCIPAL
  | 'down' // down payment below 0 or not below the price
  | 'costs' // a cost, tax, insurance, HOA or PMI figure below 0 or above its cap
  | 'growth' // a growth or return rate outside -20..30 %
  | 'rent' // monthly rent not above 0 or above the cap
  | 'horizon'; // years outside 1..MAX_HORIZON_YEARS

export type LoanResult<T> = { ok: true; value: T } | { ok: false; code: LoanErrorCode };
const fail = (code: LoanErrorCode): { ok: false; code: LoanErrorCode } => ({ ok: false, code });
const ok = <T>(value: T): LoanResult<T> => ({ ok: true, value });

export const MAX_PRINCIPAL = 1_000_000_000_000; // dollars: a trillion
export const MAX_TERM_MONTHS = 600; // 50 years
export const MAX_HORIZON_YEARS = 40;
const HUNDRED = Rat.of(100);
const MAX_RATE_DEN = 10n ** 9n;

/** i18n keys of the notes a loan result shows. */
export const LOAN_NOTE_KEYS = ['loans.note.estimateIncomeTax', 'loans.note.rounding'] as const;
export const MORTGAGE_NOTE_KEYS = ['loans.note.estimateIncomeTax', 'loans.note.rounding', 'loans.note.mortgageAssumed'] as const;
export const RENT_BUY_NOTE_KEYS = ['rentbuy.note.estimate', 'rentbuy.note.method', 'rentbuy.note.notIncluded'] as const;

// ---------------------------------------------------------------------------------------------
// the loan

export type Frequency = 'monthly' | 'biweekly';
export const PERIODS_PER_YEAR: Readonly<Record<Frequency, number>> = { monthly: 12, biweekly: 26 };

export interface LoanInput {
  /** Dollars borrowed. */
  principal: Rat;
  /** Annual rate in percent (6.5 means 6.5 %). */
  annualRatePct: Rat;
  /** The term in whole months (30 years = 360). */
  termMonths: number;
  frequency?: Frequency;
  /** Dollars added to every payment. */
  extraPerPeriod?: Rat;
  /** Dollars added once, to payment number `period` (1 = the first). */
  oneTimeExtra?: { period: number; amount: Rat };
  /** Date of payment 1. Needed for dates in the table and for the payoff date. */
  firstPayment?: Ymd;
}

export interface LoanRow {
  /** 1-based payment number. */
  n: number;
  date: Ymd | null;
  /** All paid this period: interest + principal. */
  payment: Cents;
  interest: Cents;
  /** Principal paid, extra included. */
  principal: Cents;
  /** The part of `payment` that is extra. */
  extra: Cents;
  /** What is still owed after this payment. */
  balance: Cents;
}

export interface LoanSummary {
  principal: Cents;
  frequency: Frequency;
  /** The regular payment (without extras). */
  payment: Cents;
  /** The rate used for one period, exact. */
  ratePerPeriod: Rat;
  /** Number of payments actually made (fewer than the term when extras are paid). */
  periods: number;
  /** The final payment: whatever clears the balance (usually a little different from `payment`). */
  lastPayment: Cents;
  totalPaid: Cents;
  totalInterest: Cents;
  firstDate: Ymd | null;
  payoffDate: Ymd | null;
}

export interface Amortization {
  summary: LoanSummary;
  rows: LoanRow[];
  noteKeys: typeof LOAN_NOTE_KEYS;
}

function validateLoan(i: LoanInput): LoanResult<{ P: Cents; r: Rat; ppy: number; extra: Cents; one: { period: number; amount: Cents } | null }> {
  const freq = i.frequency ?? 'monthly';
  const ppy = PERIODS_PER_YEAR[freq];
  if (i.principal.sign() <= 0 || i.principal.gt(Rat.of(MAX_PRINCIPAL))) return fail('principal');
  const P = toCents(i.principal);
  if (P <= 0n) return fail('principal');
  if (i.annualRatePct.sign() < 0 || i.annualRatePct.gt(HUNDRED) || i.annualRatePct.d > MAX_RATE_DEN) return fail('rate');
  if (!Number.isInteger(i.termMonths) || i.termMonths < 1 || i.termMonths > MAX_TERM_MONTHS) return fail('term');
  let extra = 0n;
  if (i.extraPerPeriod) {
    if (i.extraPerPeriod.sign() < 0 || i.extraPerPeriod.gt(i.principal)) return fail('extra');
    extra = toCents(i.extraPerPeriod);
  }
  let one: { period: number; amount: Cents } | null = null;
  if (i.oneTimeExtra) {
    const { period, amount } = i.oneTimeExtra;
    if (!Number.isInteger(period) || period < 1 || period > i.termMonths * (ppy / 12) + 1 || amount.sign() < 0 || amount.gt(i.principal)) return fail('extra');
    one = { period, amount: toCents(amount) };
  }
  if (i.firstPayment && !isValidYmd(i.firstPayment)) return fail('date');
  return ok({ P, r: i.annualRatePct.div(HUNDRED).div(Rat.of(ppy)), ppy, extra, one });
}

/** The regular MONTHLY payment in cents for a principal, a rate per month and a number of months. */
export function monthlyPayment(principal: Cents, ratePerMonth: Rat, months: number): Cents {
  if (ratePerMonth.sign() === 0) return Rat.of(principal, BigInt(months)).round('half-up');
  const g = Rat.ONE.add(ratePerMonth).pow(months); // (1 + r)^n, exact
  return Rat.of(principal).mul(ratePerMonth).mul(g).div(g.sub(Rat.ONE)).round('half-up');
}

function dateOf(first: Ymd | undefined, freq: Frequency, k: number): LoanResult<Ymd | null> {
  if (!first) return ok(null);
  const d = freq === 'monthly' ? addMonths(first, k - 1) : addDays(first, 14 * (k - 1));
  return d.ok ? ok(d.value) : fail('date');
}

/** The full payment table and its totals. */
export function amortize(input: LoanInput): LoanResult<Amortization> {
  const v = validateLoan(input);
  if (!v.ok) return v;
  const { P, r, extra, one } = v.value;
  const freq = input.frequency ?? 'monthly';
  const rMonth = input.annualRatePct.div(HUNDRED).div(Rat.of(12));
  const monthlyRaw = monthlyPayment(P, rMonth, input.termMonths);
  const monthly = monthlyRaw < 1n ? 1n : monthlyRaw; // a loan of a few cents still pays at least a cent
  let payment = freq === 'monthly' ? monthly : Rat.of(monthly, 2n).round('half-up');
  // at a very high rate the rounded payment can fall to the first month's interest; it must always pay down something
  const firstInterest = Rat.of(P).mul(r).round('half-up');
  if (payment <= firstInterest) payment = firstInterest + 1n;
  // a loan that cannot shrink (payment of 0, or at most the first interest) would never end
  const maxPeriods = Math.ceil(input.termMonths * (PERIODS_PER_YEAR[freq] / 12)) + 2;
  // a monthly loan ends on its last scheduled payment, which absorbs the cents the rounded payment left over
  const lastScheduled = freq === 'monthly' ? input.termMonths : -1;

  const rows: LoanRow[] = [];
  let bal = P;
  let totalInterest = 0n;
  let totalPaid = 0n;
  for (let k = 1; k <= maxPeriods; k++) {
    const interest = Rat.of(bal).mul(r).round('half-up');
    const extraDue = extra + (one && one.period === k ? one.amount : 0n);
    const due = payment + extraDue;
    const date = dateOf(input.firstPayment, freq, k);
    if (!date.ok) return date;
    let paid: bigint;
    let principalPaid: bigint;
    if (bal + interest <= due || k === lastScheduled) {
      paid = bal + interest;
      principalPaid = bal;
    } else {
      paid = due;
      principalPaid = due - interest;
      if (principalPaid <= 0n) return fail('term');
    }
    bal -= principalPaid;
    totalInterest += interest;
    totalPaid += paid;
    const extraPart = paid > payment ? (paid - payment < extraDue ? paid - payment : extraDue) : 0n;
    rows.push({ n: k, date: date.value, payment: paid, interest, principal: principalPaid, extra: extraPart, balance: bal });
    if (bal === 0n) {
      // a one-time extra scheduled after the loan is paid off would never be paid, so it is refused, not dropped
      if (one && one.period > k) return fail('extra');
      return ok({
        summary: {
          principal: P,
          frequency: freq,
          payment,
          ratePerPeriod: r,
          periods: k,
          lastPayment: paid,
          totalPaid,
          totalInterest,
          firstDate: rows[0].date,
          payoffDate: date.value,
        },
        rows,
        noteKeys: LOAN_NOTE_KEYS,
      });
    }
  }
  return fail('term'); // unreachable for a payment built from the term; kept so a bad input can never loop
}

export interface ExtraImpact {
  without: LoanSummary;
  withExtra: LoanSummary;
  interestSaved: Cents;
  periodsSaved: number;
}

/** What the extra payments in `input` change: the same loan with and without them. */
export function extraImpact(input: LoanInput): LoanResult<ExtraImpact> {
  const plain = amortize({ ...input, extraPerPeriod: undefined, oneTimeExtra: undefined });
  if (!plain.ok) return plain;
  const extra = amortize(input);
  if (!extra.ok) return extra;
  return ok({
    without: plain.value.summary,
    withExtra: extra.value.summary,
    interestSaved: plain.value.summary.totalInterest - extra.value.summary.totalInterest,
    periodsSaved: plain.value.summary.periods - extra.value.summary.periods,
  });
}

// ---------------------------------------------------------------------------------------------
// mortgage

export interface MortgageInput {
  /** Purchase price, dollars. */
  price: Rat;
  /** The down payment as a dollar amount or a percent of the price. */
  down: { kind: 'amount' | 'percent'; value: Rat };
  annualRatePct: Rat;
  termMonths: number;
  /** Property tax per YEAR, dollars. */
  propertyTaxYearly?: Rat;
  /** Homeowner's insurance per YEAR, dollars. */
  insuranceYearly?: Rat;
  /** HOA dues per MONTH, dollars. */
  hoaMonthly?: Rat;
  /** Mortgage insurance, as a percent of the loan per YEAR. Charged only while the loan is above 80 % of the price. */
  pmiPct?: Rat;
  firstPayment?: Ymd;
}

export interface Mortgage {
  price: Cents;
  down: Cents;
  /** down / price, exact, in percent. */
  downPct: Rat;
  loan: Cents;
  /** loan / price, exact, in percent. */
  ltvPct: Rat;
  principalAndInterest: Cents;
  /** Each of these is the yearly figure / 12, rounded half up to a cent. */
  monthlyTax: Cents;
  monthlyInsurance: Cents;
  monthlyHoa: Cents;
  /** 0 when there is no PMI or the loan starts at 80 % of the price or less. */
  monthlyPmi: Cents;
  /** The payment number after which the balance first reaches 80 % of the price (PMI stops); null when no PMI. */
  pmiEndsAfterPayment: number | null;
  /** P&I + tax + insurance + HOA + PMI for the first month. */
  monthlyTotal: Cents;
  /** The same once PMI has stopped. */
  monthlyTotalAfterPmi: Cents;
  /** The loan, ready for `amortize` (the P&I table). */
  loanInput: LoanInput;
  summary: LoanSummary;
  noteKeys: typeof MORTGAGE_NOTE_KEYS;
}

const nonNeg = (x: Rat | undefined, cap: Rat): boolean => x === undefined || (x.sign() >= 0 && x.lte(cap));

export function mortgage(input: MortgageInput): LoanResult<Mortgage> {
  if (input.price.sign() <= 0 || input.price.gt(Rat.of(MAX_PRINCIPAL))) return fail('price');
  const price = toCents(input.price);
  if (price <= 0n) return fail('price');
  const { kind, value } = input.down;
  if (value.sign() < 0 || (kind === 'percent' && value.gte(HUNDRED))) return fail('down');
  const down = kind === 'amount' ? toCents(value) : Rat.of(price).mul(value).div(HUNDRED).round('half-up');
  if (down < 0n || down >= price) return fail('down');
  const loan = price - down;
  const yearlyCap = Rat.of(MAX_PRINCIPAL);
  if (!nonNeg(input.propertyTaxYearly, yearlyCap) || !nonNeg(input.insuranceYearly, yearlyCap) || !nonNeg(input.hoaMonthly, yearlyCap) || !nonNeg(input.pmiPct, HUNDRED)) return fail('costs');

  const loanInput: LoanInput = {
    principal: centsToRat(loan),
    annualRatePct: input.annualRatePct,
    termMonths: input.termMonths,
    firstPayment: input.firstPayment,
  };
  const am = amortize(loanInput);
  if (!am.ok) return am;
  const { summary, rows } = am.value;

  const month = (yearly: Rat | undefined): Cents => (yearly ? Rat.of(toCents(yearly), 12n).round('half-up') : 0n);
  const monthlyTax = month(input.propertyTaxYearly);
  const monthlyInsurance = month(input.insuranceYearly);
  const monthlyHoa = input.hoaMonthly ? toCents(input.hoaMonthly) : 0n;
  // PMI applies while the loan is above 80 % of the price: loan * 100 > price * 80
  const pmiApplies = !!input.pmiPct && input.pmiPct.sign() > 0 && loan * 100n > price * 80n;
  const monthlyPmi = pmiApplies ? Rat.of(loan).mul(input.pmiPct!).div(HUNDRED).div(Rat.of(12)).round('half-up') : 0n;
  let pmiEnds: number | null = null;
  if (pmiApplies) {
    const row = rows.find((x) => x.balance * 100n <= price * 80n);
    pmiEnds = row ? row.n : null;
  }
  const pi = summary.payment;
  const rest = monthlyTax + monthlyInsurance + monthlyHoa;
  return ok({
    price,
    down,
    downPct: Rat.of(down).div(Rat.of(price)).mul(HUNDRED),
    loan,
    ltvPct: Rat.of(loan).div(Rat.of(price)).mul(HUNDRED),
    principalAndInterest: pi,
    monthlyTax,
    monthlyInsurance,
    monthlyHoa,
    monthlyPmi,
    pmiEndsAfterPayment: pmiEnds,
    monthlyTotal: pi + rest + monthlyPmi,
    monthlyTotalAfterPmi: pi + rest,
    loanInput,
    summary,
    noteKeys: MORTGAGE_NOTE_KEYS,
  });
}

// ---------------------------------------------------------------------------------------------
// rent versus buy

/** Every assumption of the comparison. All of them are inputs; `RENT_BUY_DEFAULTS` gives a starting value for each but the first two. */
export interface RentBuyInput {
  homePrice: Rat;
  /** Rent for the first month, dollars. */
  monthlyRent: Rat;
  downPaymentPct: Rat;
  mortgageRatePct: Rat;
  termYears: number;
  /** Buyer's closing costs, percent of the price, paid at the start. */
  closingCostsPct: Rat;
  /** Selling costs, percent of the sale value, taken off at the end of the horizon. */
  sellingCostsPct: Rat;
  /** Yearly percent of the home's value (at the start of each year). */
  propertyTaxPct: Rat;
  insurancePct: Rat;
  maintenancePct: Rat;
  /** Yearly change in the home's value, percent (may be negative). */
  homeGrowthPct: Rat;
  /** Yearly rise of the rent, percent (may be negative). */
  rentGrowthPct: Rat;
  /** Renter's insurance per YEAR, dollars (held flat). */
  rentersInsuranceYearly: Rat;
  /** Yearly return on savings, percent, compounded monthly (rate / 12 each month). */
  investReturnPct: Rat;
  /** Years to compare (1..40). */
  years: number;
}

export const RENT_BUY_DEFAULTS: Omit<RentBuyInput, 'homePrice' | 'monthlyRent'> = {
  downPaymentPct: Rat.of(20),
  mortgageRatePct: Rat.of('6.5'),
  termYears: 30,
  closingCostsPct: Rat.of(3),
  sellingCostsPct: Rat.of(6),
  propertyTaxPct: Rat.of('1.1'),
  insurancePct: Rat.of('0.35'),
  maintenancePct: Rat.of(1),
  homeGrowthPct: Rat.of(3),
  rentGrowthPct: Rat.of(3),
  rentersInsuranceYearly: Rat.ZERO,
  investReturnPct: Rat.of(4),
  years: 10,
};

/** The assumptions in display order, so a screen can list and edit every one: `rentbuy.field.<id>` is its label. */
export const RENT_BUY_FIELDS: readonly { id: keyof RentBuyInput; labelKey: string; unit: 'money' | 'pct' | 'years' }[] = [
  { id: 'homePrice', labelKey: 'rentbuy.field.homePrice', unit: 'money' },
  { id: 'monthlyRent', labelKey: 'rentbuy.field.monthlyRent', unit: 'money' },
  { id: 'downPaymentPct', labelKey: 'rentbuy.field.downPaymentPct', unit: 'pct' },
  { id: 'mortgageRatePct', labelKey: 'rentbuy.field.mortgageRatePct', unit: 'pct' },
  { id: 'termYears', labelKey: 'rentbuy.field.termYears', unit: 'years' },
  { id: 'closingCostsPct', labelKey: 'rentbuy.field.closingCostsPct', unit: 'pct' },
  { id: 'sellingCostsPct', labelKey: 'rentbuy.field.sellingCostsPct', unit: 'pct' },
  { id: 'propertyTaxPct', labelKey: 'rentbuy.field.propertyTaxPct', unit: 'pct' },
  { id: 'insurancePct', labelKey: 'rentbuy.field.insurancePct', unit: 'pct' },
  { id: 'maintenancePct', labelKey: 'rentbuy.field.maintenancePct', unit: 'pct' },
  { id: 'homeGrowthPct', labelKey: 'rentbuy.field.homeGrowthPct', unit: 'pct' },
  { id: 'rentGrowthPct', labelKey: 'rentbuy.field.rentGrowthPct', unit: 'pct' },
  { id: 'rentersInsuranceYearly', labelKey: 'rentbuy.field.rentersInsuranceYearly', unit: 'money' },
  { id: 'investReturnPct', labelKey: 'rentbuy.field.investReturnPct', unit: 'pct' },
  { id: 'years', labelKey: 'rentbuy.field.years', unit: 'years' },
];

export interface RentBuyYear {
  year: number;
  /** Home value at the end of the year. */
  homeValue: Cents;
  /** Still owed on the mortgage at the end of the year. */
  loanBalance: Cents;
  /** Home value - selling costs - loan balance: what selling that day would leave. */
  equityAfterSelling: Cents;
  /** Savings the buyer built up (only when owning cost less than renting that month). */
  buyerSavings: Cents;
  /** equityAfterSelling + buyerSavings */
  buyerWealth: Cents;
  /** Savings the renter built up: the down payment and closing costs kept invested, plus every month owning cost more than renting. */
  renterWealth: Cents;
  /** buyerWealth - renterWealth: above 0, buying is ahead. */
  advantage: Cents;
  /** Paid this year: rent (and renter's insurance), and the owner's mortgage + tax + insurance + upkeep. */
  rentPaid: Cents;
  ownerPaid: Cents;
}

export interface RentBuy {
  years: RentBuyYear[];
  /**
   * The first year from which buying stays ahead (advantage >= 0) to the end of the horizon, or null when renting
   * leaves more in the final year. A year that is ahead and then falls behind again does not count.
   */
  breakEvenYear: number | null;
  upfront: Cents; // down payment + closing costs
  loan: Cents;
  monthlyPayment: Cents; // P&I
  /** The inputs as used, so the screen can show every assumption next to the answer. */
  input: RentBuyInput;
  noteKeys: typeof RENT_BUY_NOTE_KEYS;
}

const inRange = (x: Rat, lo: number, hi: number): boolean => x.gte(Rat.of(lo)) && x.lte(Rat.of(hi));

/**
 * Buying against renting, year by year, in cents.
 *
 * Method (also `rentbuy.note.method`): the renter keeps the down payment and closing costs invested. Every month both
 * people spend whatever their housing costs; whoever spends LESS puts the difference into savings, so the two end up
 * having spent the same. At the end of each year the buyer's wealth is "what selling would leave" plus any savings,
 * the renter's is their savings, and buying is ahead when the first is at least the second. Savings grow by
 * return/12 a month, rounded to cents; the home's value and the rent change once a year.
 *
 * Not included (said in `rentbuy.note.notIncluded`): income-tax effects, moving costs, mortgage insurance, a rate
 * that changes, or a home bought and sold at different times than the horizon.
 */
export function rentVsBuy(input: RentBuyInput): LoanResult<RentBuy> {
  const i = input;
  if (i.homePrice.sign() <= 0 || i.homePrice.gt(Rat.of(MAX_PRINCIPAL))) return fail('price');
  if (i.monthlyRent.sign() <= 0 || i.monthlyRent.gt(Rat.of(MAX_PRINCIPAL))) return fail('rent');
  if (!Number.isInteger(i.years) || i.years < 1 || i.years > MAX_HORIZON_YEARS) return fail('horizon');
  if (!Number.isInteger(i.termYears) || i.termYears < 1 || i.termYears * 12 > MAX_TERM_MONTHS) return fail('term');
  if (i.downPaymentPct.sign() < 0 || i.downPaymentPct.gte(HUNDRED)) return fail('down');
  if (i.mortgageRatePct.sign() < 0 || i.mortgageRatePct.gt(HUNDRED) || i.mortgageRatePct.d > MAX_RATE_DEN) return fail('rate');
  for (const p of [i.closingCostsPct, i.sellingCostsPct, i.propertyTaxPct, i.insurancePct, i.maintenancePct]) if (p.sign() < 0 || p.gt(HUNDRED)) return fail('costs');
  if (i.rentersInsuranceYearly.sign() < 0 || i.rentersInsuranceYearly.gt(Rat.of(MAX_PRINCIPAL))) return fail('costs');
  for (const g of [i.homeGrowthPct, i.rentGrowthPct, i.investReturnPct]) if (!inRange(g, -20, 30) || g.d > MAX_RATE_DEN) return fail('growth');

  const price = toCents(i.homePrice);
  const down = Rat.of(price).mul(i.downPaymentPct).div(HUNDRED).round('half-up');
  const closing = Rat.of(price).mul(i.closingCostsPct).div(HUNDRED).round('half-up');
  const loan = price - down;
  const upfront = down + closing;

  const am = amortize({ principal: centsToRat(loan), annualRatePct: i.mortgageRatePct, termMonths: i.termYears * 12 });
  if (!am.ok) return am;
  const { rows, summary } = am.value;

  const one = (pct: Rat): Rat => pct.div(HUNDRED);
  const homeAt = (y: number): Cents => Rat.of(price).mul(Rat.ONE.add(one(i.homeGrowthPct)).pow(y)).round('half-up');
  const rent0 = toCents(i.monthlyRent);
  const rentAt = (y: number): Cents => Rat.of(rent0).mul(Rat.ONE.add(one(i.rentGrowthPct)).pow(y - 1)).round('half-up'); // year 1 = the first rent
  const renterIns = Rat.of(toCents(i.rentersInsuranceYearly), 12n).round('half-up');
  const monthlyRate = one(i.investReturnPct).div(Rat.of(12));
  const grow = (bal: Cents): Cents => bal + Rat.of(bal).mul(monthlyRate).round('half-up');
  const yearly = (value: Cents, pct: Rat): Cents => Rat.of(value).mul(one(pct)).div(Rat.of(12)).round('half-up'); // one month's share

  let renter = upfront;
  let buyer = 0n;
  const table: RentBuyYear[] = [];
  let breakEven: number | null = null;
  for (let y = 1; y <= i.years; y++) {
    const start = homeAt(y - 1);
    const upkeep = yearly(start, i.propertyTaxPct) + yearly(start, i.insurancePct) + yearly(start, i.maintenancePct);
    const rentMonth = rentAt(y) + renterIns;
    let rentPaid = 0n;
    let ownerPaid = 0n;
    for (let m = 1; m <= 12; m++) {
      const k = (y - 1) * 12 + m;
      const pi = k <= rows.length ? rows[k - 1].payment : 0n;
      const owner = pi + upkeep;
      rentPaid += rentMonth;
      ownerPaid += owner;
      renter = grow(renter);
      buyer = grow(buyer);
      const diff = owner - rentMonth;
      if (diff > 0n) renter += diff;
      else buyer -= diff;
    }
    const value = homeAt(y);
    const balance = y * 12 <= rows.length ? rows[y * 12 - 1].balance : 0n;
    const selling = Rat.of(value).mul(one(i.sellingCostsPct)).round('half-up');
    const equity = value - selling - balance;
    const buyerWealth = equity + buyer;
    const advantage = buyerWealth - renter;
    // the start of the last run of ahead years: a run that a later year breaks starts again from the next ahead year
    if (advantage < 0n) breakEven = null;
    else if (breakEven === null) breakEven = y;
    table.push({ year: y, homeValue: value, loanBalance: balance, equityAfterSelling: equity, buyerSavings: buyer, buyerWealth, renterWealth: renter, advantage, rentPaid, ownerPaid });
  }
  return ok({ years: table, breakEvenYear: breakEven, upfront, loan, monthlyPayment: summary.payment, input, noteKeys: RENT_BUY_NOTE_KEYS });
}
