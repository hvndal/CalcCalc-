import type { Rat } from '../engine/rat';
import { formatRatDecimal, parseNumber } from '../engine/format';
import { roundMinor } from '../engine/money';
import type { NumberSyntax } from '../engine/numberSyntax';

/** A non-negative amount or percentage; null when blank or unreadable. */
export function parseAmount(text: string, syntax?: NumberSyntax): Rat | null {
  if (!text.trim()) return null;
  const r = parseNumber(text, syntax);
  return r && r.sign() >= 0 ? r : null;
}

/** Rounded to cents, localised decimal mark and grouping. */
export function formatMoney(r: Rat, syntax?: NumberSyntax): string {
  return formatRatDecimal(roundMinor(r), 2, syntax);
}

/** tipSplit gives the leftover cents to the first shares; report how many people pay the lower amount. */
export function unevenShares(shares: Rat[]): { hi: Rat; lo: Rat; loCount: number } | null {
  if (shares.length < 2) return null;
  const hi = shares[0];
  const lo = shares[shares.length - 1];
  if (hi.eq(lo)) return null;
  return { hi, lo, loCount: shares.filter((s) => s.eq(lo)).length };
}
