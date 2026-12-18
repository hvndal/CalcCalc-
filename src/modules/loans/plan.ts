/**
 * The loans screen's view maths, kept out of the components so it can be tested: grouping the payment table by year,
 * the extra-payment comparison, turning payments into a length of time, the geometry of the two drawings, and reading
 * the form fields. Pure: no React, no Date (today is passed in), no localisation except through the number syntax.
 *
 * Money stays in whole cents (bigint). `Number` appears only for pixels, and cents never come near 2^53 (the engine caps
 * a loan at a trillion dollars, 1e14 cents).
 */
import { Rat } from '../../engine/rat';
import { formatRatDecimal, parseNumber } from '../../engine/format';
import type { NumberSyntax } from '../../engine/numberSyntax';
import { addMonths, isValidYmd, type Ymd } from '../../engine/dates';
import {
  PERIODS_PER_YEAR, amortize, centsToRat, type Cents, type Frequency, type LoanErrorCode, type LoanInput, type LoanRow, type LoanSummary,
} from '../../engine/loans';

// ---------------------------------------------------------------------------------------------
// reading the fields

/** A non-negative number: an amount or a percentage. null when blank or not a number. */
export function readNumber(text: string, syntax: NumberSyntax): Rat | null {
  if (!text.trim()) return null;
  const r = parseNumber(text, syntax);
  return r && r.sign() >= 0 ? r : null;
}

/** A number that may be negative (a home that loses value, rent that falls). */
export function readSigned(text: string, syntax: NumberSyntax): Rat | null {
  if (!text.trim()) return null;
  return parseNumber(text, syntax);
}

/** A whole number (a count of years or payments); null for anything else. */
export function readWhole(text: string, syntax: NumberSyntax): number | null {
  const r = readNumber(text, syntax);
  if (!r || !r.isInt() || r.gt(Rat.of(1_000_000))) return null;
  return Number(r.n);
}

export type TermUnit = 'years' | 'months';

/** The term as a whole number of months. "2.5" years is 30 months; 2.51 years is not a whole number of months, so null. */
export function termMonths(text: string, unit: TermUnit, syntax: NumberSyntax): number | null {
  const r = readNumber(text, syntax);
  if (!r) return null;
  const months = unit === 'years' ? r.mul(Rat.of(12)) : r;
  if (!months.isInt() || months.gt(Rat.of(1_000_000))) return null;
  return Number(months.n);
}

/** Drops trailing zeros after the decimal mark ("6.50" -> "6.5", "20.00" -> "20"). */
export function trimDecimals(text: string, syntax: NumberSyntax): string {
  if (!text.includes(syntax.decimal)) return text;
  const zero = syntax.digits[0];
  let end = text.length;
  while (end > 0 && text[end - 1] === zero) end--;
  if (text.slice(end - syntax.decimal.length, end) === syntax.decimal) end -= syntax.decimal.length;
  return text.slice(0, end);
}

/** A Rat as text for a field: as many decimals as it needs (up to 4), no trailing zeros, no grouping. */
export function ratField(r: Rat, syntax: NumberSyntax): string {
  return trimDecimals(formatRatDecimal(r, 4, { ...syntax, group: '' }), syntax);
}

/** A rate in percent, up to `places` decimals, no trailing zeros, grouped as the language does (0.58333 for 7 / 12). */
export function pctText(r: Rat, syntax: NumberSyntax, places = 5): string {
  return trimDecimals(formatRatDecimal(r, places, syntax), syntax);
}

export const errorKey = (code: LoanErrorCode): string => `loans.error.${code}`;

// ---------------------------------------------------------------------------------------------
// dates

/** Date of payment 1 when today is `today`: a month from now (month ends clamp). null when the calendar runs out. */
export function firstPaymentAfter(today: Ymd): Ymd | undefined {
  if (!isValidYmd(today)) return undefined;
  const d = addMonths(today, 1);
  return d.ok ? d.value : undefined;
}

/** "Mar 2031"-style text in the user's language; falls back to the ISO date where Intl is missing. */
export function dateText(v: Ymd | null, lang: string, withDay = false): string {
  if (!v) return '';
  const iso = `${String(v.y).padStart(4, '0')}-${String(v.m).padStart(2, '0')}-${String(v.d).padStart(2, '0')}`;
  if (v.y < 100) return iso;
  try {
    return new Date(Date.UTC(v.y, v.m - 1, v.d)).toLocaleDateString(lang, {
      timeZone: 'UTC', year: 'numeric', month: 'short', ...(withDay ? { day: 'numeric' as const } : {}),
    });
  } catch {
    return iso;
  }
}

// ---------------------------------------------------------------------------------------------
// the payment table

export interface YearRow {
  /** 1-based year of the loan. */
  year: number;
  payments: number;
  interest: Cents;
  principal: Cents;
  extra: Cents;
  paid: Cents;
  /** What is still owed at the end of the year. */
  balance: Cents;
}

/** The table by year of the loan (26 biweekly payments or 12 monthly ones make a year). */
export function byYear(rows: readonly LoanRow[], frequency: Frequency): YearRow[] {
  const ppy = PERIODS_PER_YEAR[frequency];
  const out: YearRow[] = [];
  for (const r of rows) {
    const year = Math.floor((r.n - 1) / ppy) + 1;
    let y = out[out.length - 1];
    if (!y || y.year !== year) {
      y = { year, payments: 0, interest: 0n, principal: 0n, extra: 0n, paid: 0n, balance: 0n };
      out.push(y);
    }
    y.payments += 1;
    y.interest += r.interest;
    y.principal += r.principal;
    y.extra += r.extra;
    y.paid += r.payment;
    y.balance = r.balance;
  }
  return out;
}

/** A payment count as a length of time. Biweekly payments are 14 days apart (26 a year), so they are not counted as months. */
export function lengthOf(periods: number, frequency: Frequency): { years: number; months: number } {
  // 26 biweekly payments are a year, the same as 12 monthly ones
  const months = frequency === 'monthly' ? periods : Math.round((periods * 12) / PERIODS_PER_YEAR.biweekly);
  return { years: Math.floor(months / 12), months: months % 12 };
}

export const totalMonths = (periods: number, frequency: Frequency): number => {
  const l = lengthOf(periods, frequency);
  return l.years * 12 + l.months;
};

// ---------------------------------------------------------------------------------------------
// extra payments: what they save

export interface WhatIfInput {
  loan: LoanInput;
  /** Pay half the monthly payment every two weeks instead of the monthly payment. */
  biweekly: boolean;
  extraPerPeriod?: Rat;
  lump?: { period: number; amount: Rat };
}

export interface WhatIf {
  /** The loan as it is: the plain monthly payments. */
  base: LoanSummary;
  /** The same loan with the changes. */
  changed: LoanSummary;
  interestSaved: Cents;
  /** Whole months sooner (0 when the changes do not make it any sooner). */
  monthsSaved: number;
}

export function whatIf(i: WhatIfInput): { ok: true; value: WhatIf } | { ok: false; code: LoanErrorCode } {
  const base = amortize({ ...i.loan, frequency: 'monthly', extraPerPeriod: undefined, oneTimeExtra: undefined });
  if (!base.ok) return base;
  const frequency: Frequency = i.biweekly ? 'biweekly' : 'monthly';
  const changed = amortize({ ...i.loan, frequency, extraPerPeriod: i.extraPerPeriod, oneTimeExtra: i.lump && i.lump.amount.sign() > 0 ? i.lump : undefined });
  if (!changed.ok) return changed;
  const b = base.value.summary;
  const c = changed.value.summary;
  const saved = totalMonths(b.periods, 'monthly') - totalMonths(c.periods, frequency);
  return { ok: true, value: { base: b, changed: c, interestSaved: b.totalInterest - c.totalInterest, monthsSaved: Math.max(0, saved) } };
}

// ---------------------------------------------------------------------------------------------
// the drawings

/** Widths in pixels of the principal and interest parts of a bar `width` wide. Both 0 when nothing is owed. */
export function stackWidths(principal: Cents, interest: Cents, width: number): { p: number; i: number } {
  const total = principal + interest;
  if (total <= 0n || width <= 0) return { p: 0, i: 0 };
  const p = Math.round((Number(principal) / Number(total)) * width);
  return { p, i: width - p };
}

export interface Pt { x: number; y: number }

/**
 * Points of several series on one shared scale (so the lines can be compared), in a box of w x h with `pad` around it.
 * One year gives one point per series. A flat set of values is drawn along the middle.
 */
export function seriesPoints(series: readonly (readonly number[])[], w: number, h: number, pad: number): Pt[][] {
  const all = series.flat();
  if (all.length === 0) return series.map(() => []);
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const span = hi - lo;
  const n = Math.max(...series.map((s) => s.length));
  return series.map((s) => s.map((v, k) => ({
    x: n <= 1 ? w / 2 : pad + (k / (n - 1)) * (w - 2 * pad),
    y: span === 0 ? h / 2 : h - pad - ((v - lo) / span) * (h - 2 * pad),
  })));
}

export const pathOf = (pts: readonly Pt[]): string =>
  pts.map((p, k) => `${k === 0 ? 'M' : 'L'}${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(' ');

export function lengthOfPath(pts: readonly Pt[]): number {
  let len = 0;
  for (let k = 1; k < pts.length; k++) len += Math.hypot(pts[k].x - pts[k - 1].x, pts[k].y - pts[k - 1].y);
  return len;
}

/** Cents as a plain number, for drawing only. */
export const toDraw = (c: Cents): number => Number(c);

export { centsToRat };
