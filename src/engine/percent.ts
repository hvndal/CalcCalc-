/**
 * Percentages and "how much do I save", exact (Rat). Nothing here rounds: a screen rounds money to cents with
 * `roundMinor` (money.ts) and a percentage to the places it shows. money.ts keeps `percentOf`, `percentChange`,
 * `discount` and `clampPct` as they were; this file adds the typed-error versions the percent and savings screens use.
 *
 * Every function returns `{ ok: true, value }` or `{ ok: false, code }`; a division by zero is a code, never NaN
 * (there is no floating point in here at all).
 */
import { Rat } from './rat';
import { percentOf as pctOf } from './money';

export type PercentErrorCode =
  | 'zero-whole' // "what percent of 0": undefined
  | 'zero-base' // percent change from 0: undefined
  | 'negative' // a price or amount below 0
  | 'out-of-range' // a discount below 0 or above 100
  | 'too-many'; // more discounts than the screen allows

export type PercentResult<T> = { ok: true; value: T } | { ok: false; code: PercentErrorCode };
const ok = <T>(value: T): PercentResult<T> => ({ ok: true, value });
const fail = (code: PercentErrorCode): { ok: false; code: PercentErrorCode } => ({ ok: false, code });

const HUNDRED = Rat.of(100);

/** X% of Y: `pct / 100 * base`. Negative inputs are allowed (a loss, a refund). */
export const percentOfAmount = (pct: Rat, base: Rat): Rat => pctOf(pct, base);

/** "X is what percent of Y": part / whole * 100. */
export function whatPercent(part: Rat, whole: Rat): PercentResult<{ ratio: Rat; percent: Rat }> {
  if (whole.sign() === 0) return fail('zero-whole');
  const ratio = part.div(whole);
  return ok({ ratio, percent: ratio.mul(HUNDRED) });
}

export interface PercentChange {
  /** to - from */
  change: Rat;
  /** change / from * 100 (negative for a drop) */
  percent: Rat;
  direction: 'up' | 'down' | 'same';
}

/** Percent change from `from` to `to`, measured against `from`. */
export function percentChangeBetween(from: Rat, to: Rat): PercentResult<PercentChange> {
  if (from.sign() === 0) return fail('zero-base');
  const change = to.sub(from);
  return ok({
    change,
    percent: change.div(from).mul(HUNDRED),
    direction: change.sign() > 0 ? 'up' : change.sign() < 0 ? 'down' : 'same',
  });
}

export interface Adjusted {
  /** 1 + pct/100 for add, 1 - pct/100 for subtract. */
  factor: Rat;
  /** The amount added or taken off (always >= 0 for a pct >= 0). */
  amount: Rat;
  result: Rat;
}

/** `base` plus or minus pct percent of itself. A percent above 100 may take the result below 0: that is arithmetic, not an error. */
export function adjustByPercent(base: Rat, pct: Rat, direction: 'add' | 'subtract'): Adjusted {
  const amount = pctOf(pct, base);
  const result = direction === 'add' ? base.add(amount) : base.sub(amount);
  const rate = pct.div(HUNDRED);
  return { factor: direction === 'add' ? Rat.ONE.add(rate) : Rat.ONE.sub(rate), amount, result };
}

/** Percent off from a was-price and a now-price ("was 80, now 60": 25% off). */
export function percentOff(was: Rat, now: Rat): PercentResult<{ saved: Rat; percent: Rat }> {
  if (was.sign() === 0) return fail('zero-whole');
  const saved = was.sub(now);
  return ok({ saved, percent: saved.div(was).mul(HUNDRED) });
}

export const MAX_DISCOUNTS = 4;

export interface DiscountStep {
  pct: Rat;
  before: Rat;
  /** The money this step takes off (pct of `before`, not of the original price). */
  off: Rat;
  after: Rat;
}

export interface Savings {
  price: Rat;
  steps: DiscountStep[];
  /** Price after every discount, before tax. */
  discounted: Rat;
  saved: Rat;
  /** saved / price * 100; 0 when the price is 0. For two discounts a and b this is a + b - a*b/100, never a + b. */
  effectivePct: Rat;
  /** The sum of the percentages, which is what people tend to assume. */
  addedPct: Rat;
  /** What taking addedPct off the original price once would save (held to the price): the "not a + b" comparison. */
  addedSaved: Rat;
  /** addedSaved - saved: how much less the stacked discounts really save than the sum suggests (>= 0). */
  overstated: Rat;
  tax: Rat;
  /** discounted + tax */
  final: Rat;
}

/**
 * The price after one discount, or two (or more) taken one after the other: each percentage comes off the price the
 * previous one left, so 20% then 10% is `price * 0.8 * 0.9`, a 28% saving, not 30%. Optional sales tax is charged on
 * the discounted price.
 */
export function savings(price: Rat, discountPcts: readonly Rat[], taxPct: Rat = Rat.ZERO): PercentResult<Savings> {
  if (price.sign() < 0 || taxPct.sign() < 0) return fail('negative');
  if (discountPcts.length > MAX_DISCOUNTS) return fail('too-many');
  for (const p of discountPcts) if (p.sign() < 0 || p.gt(HUNDRED)) return fail('out-of-range');
  const steps: DiscountStep[] = [];
  let cur = price;
  let addedPct = Rat.ZERO;
  for (const pct of discountPcts) {
    const off = pctOf(pct, cur);
    steps.push({ pct, before: cur, off, after: cur.sub(off) });
    cur = cur.sub(off);
    addedPct = addedPct.add(pct);
  }
  const saved = price.sub(cur);
  const addedSaved = pctOf(addedPct.gt(HUNDRED) ? HUNDRED : addedPct, price);
  const tax = pctOf(taxPct, cur);
  return ok({
    price,
    steps,
    discounted: cur,
    saved,
    effectivePct: price.sign() === 0 ? Rat.ZERO : saved.div(price).mul(HUNDRED),
    addedPct,
    addedSaved,
    overstated: addedSaved.sub(saved),
    tax,
    final: cur.add(tax),
  });
}
