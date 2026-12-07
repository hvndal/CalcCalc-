import { Rat } from './rat';

/** Exact decimal expansion of a rational: int . frac (repeat)  — e.g. 7/12 → int "0", frac "58", repeat "3". */
export interface DecimalExpansion {
  negative: boolean;
  int: string; // digits, no sign, no grouping ("0" if none)
  frac: string; // non-repeating fractional digits
  repeat: string; // repeating block ('' when the decimal terminates)
  truncated: boolean; // true when the expansion was cut at maxDigits (then repeat is '')
}

export function expandDecimal(r: Rat, opts: { maxDigits?: number } = {}): DecimalExpansion {
  const max = opts.maxDigits ?? 60;
  const negative = r.n < 0n;
  const n = negative ? -r.n : r.n;
  const d = r.d;
  const int = (n / d).toString();
  let rem = n % d;
  const digits: string[] = [];
  const seen = new Map<bigint, number>();
  while (rem !== 0n && digits.length < max) {
    const at = seen.get(rem);
    if (at !== undefined) {
      return { negative, int, frac: digits.slice(0, at).join(''), repeat: digits.slice(at).join(''), truncated: false };
    }
    seen.set(rem, digits.length);
    rem *= 10n;
    digits.push((rem / d).toString());
    rem %= d;
  }
  return { negative, int, frac: digits.join(''), repeat: '', truncated: rem !== 0n };
}

/** Fixed decimals as a plain string with '.' and Latin digits (UI localises). Rounds half away from zero. */
export function toFixed(r: Rat, places: number): string {
  const scale = 10n ** BigInt(places);
  const scaled = r.mul(Rat.of(scale)).round('half-away');
  const neg = scaled < 0n;
  let s = (neg ? -scaled : scaled).toString().padStart(places + 1, '0');
  if (places > 0) s = s.slice(0, s.length - places) + '.' + s.slice(s.length - places);
  return (neg ? '-' : '') + s;
}
