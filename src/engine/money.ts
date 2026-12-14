import { Rat } from './rat';

const HUNDRED = Rat.of(100);

/**
 * Rounds to `digits` decimals. 'half-up' rounds ties away from zero (so -2.5 -> -3, symmetric like a receipt);
 * 'half-even' is banker's rounding.
 */
export function roundMinor(r: Rat, digits = 2, mode: 'half-up' | 'half-even' = 'half-up'): Rat {
  if (!Number.isInteger(digits) || digits < 0) throw new RangeError('digits must be a non-negative integer');
  const scale = Rat.of(10n ** BigInt(digits));
  return Rat.of(r.mul(scale).round(mode === 'half-up' ? 'half-away' : 'half-even')).div(scale);
}

/**
 * Splits bill + tip between `people`. The tip is rounded to cents; `roundTotalUp` makes the total the next whole
 * unit (tip absorbs the difference). Shares are whole cents and sum EXACTLY to total: leftover cents go to the
 * first shares, one each.
 */
export function tipSplit(o: { bill: Rat; tipPct: Rat; people: number; roundTotalUp?: boolean }): { tip: Rat; total: Rat; shares: Rat[] } {
  if (!Number.isInteger(o.people) || o.people < 1) throw new RangeError('people must be a positive integer');
  let tip = roundMinor(o.bill.mul(o.tipPct).div(HUNDRED));
  let total = roundMinor(o.bill.add(tip));
  if (o.roundTotalUp) {
    total = Rat.of(total.ceil());
    tip = total.sub(o.bill);
  }
  const cents = total.mul(HUNDRED).trunc(); // total is a whole number of cents
  const n = BigInt(o.people);
  let base = cents / n;
  if (cents < 0n && base * n !== cents) base -= 1n; // floor division so the leftover is in [0, n)
  const leftover = cents - base * n;
  const shares: Rat[] = [];
  for (let i = 0n; i < n; i++) shares.push(Rat.of(base + (i < leftover ? 1n : 0n), 100n));
  return { tip, total, shares };
}

/** A discount percentage held to 0..100: above 100 would make the price negative, below 0 would raise it. */
export const clampPct = (pct: Rat): Rat => (pct.lt(Rat.ZERO) ? Rat.ZERO : pct.gt(HUNDRED) ? HUNDRED : pct);

/**
 * Exact (unrounded) results; callers round for display. The discount is clamped with `clampPct`; a screen that shows the
 * percentage must show the clamped value too.
 */
export function discount(price: Rat, pct: Rat, taxPct: Rat = Rat.ZERO): { discounted: Rat; saved: Rat; final: Rat } {
  const discounted = price.mul(Rat.ONE.sub(clampPct(pct).div(HUNDRED)));
  return { discounted, saved: price.sub(discounted), final: discounted.mul(Rat.ONE.add(taxPct.div(HUNDRED))) };
}

export const percentOf = (pct: Rat, base: Rat): Rat => pct.mul(base).div(HUNDRED);

export function percentChange(from: Rat, to: Rat): Rat | null {
  return from.sign() === 0 ? null : to.sub(from).div(from).mul(HUNDRED);
}

export const markup = (cost: Rat, pct: Rat): Rat => cost.mul(Rat.ONE.add(pct.div(HUNDRED)));

/** Profit margin in percent of the selling price; null when price is 0. */
export function margin(price: Rat, cost: Rat): Rat | null {
  return price.sign() === 0 ? null : price.sub(cost).div(price).mul(HUNDRED);
}
