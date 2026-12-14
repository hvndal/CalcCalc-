import type { NumberSyntax } from './numberSyntax';
import { Rat, gcd } from './rat';
import { readQuantity } from './cooking';

const MM_PER_INCH = Rat.of('25.4');

export const inchesToMm = (inches: Rat): Rat => inches.mul(MM_PER_INCH);
export const mmToInches = (mm: Rat): Rat => mm.div(MM_PER_INCH);

/** Length unit tokens, longest first. `inchesPer` is the exact size of one unit in inches. */
const LENGTH_UNITS: { token: string; inchesPer: Rat; alpha: boolean; feet?: boolean; inch?: boolean }[] = (() => {
  const inch = Rat.ONE;
  const ft = Rat.of(12);
  const rows: [string[], Rat, boolean?, boolean?][] = [
    [['"', '″', '”', "''", '’’', 'inches', 'inch', 'in'], inch, false, true],
    [["'", '′', '’', 'feet', 'foot', 'ft'], ft, true],
    [['yards', 'yard', 'yd'], Rat.of(36)],
    [['miles', 'mile', 'mi'], Rat.of(63360)],
    [['millimeters', 'millimeter', 'millimetres', 'millimetre', 'mm'], mmToInches(Rat.ONE)],
    [['centimeters', 'centimeter', 'centimetres', 'centimetre', 'cm'], mmToInches(Rat.of(10))],
    [['kilometers', 'kilometer', 'kilometres', 'kilometre', 'km'], mmToInches(Rat.of(1000000))],
    [['meters', 'meter', 'metres', 'metre', 'm'], mmToInches(Rat.of(1000))],
  ];
  const out: { token: string; inchesPer: Rat; alpha: boolean; feet?: boolean; inch?: boolean }[] = [];
  for (const [tokens, per, feet, isInch] of rows) {
    for (const token of tokens) out.push({ token, inchesPer: per, alpha: /^[a-z]/.test(token), feet, inch: isInch });
  }
  return out.sort((a, b) => b.token.length - a.token.length);
})();

const isLetter = (c: string | undefined) => c !== undefined && /\p{L}/u.test(c);

/**
 * Parses a length into total INCHES. Segments are summed: "5' 3 1/2\"", "5ft 3-1/2in", "1m 20cm".
 * A bare number is inches ("7-3/8" = 7 3/8 in), and a bare trailing number after feet is inches ("5' 3").
 * Returns null for empty or unparseable input.
 */
export function parseLength(text: string, syntax?: NumberSyntax): Rat | null {
  const dec = syntax?.decimal ?? '.';
  let s = text;
  if (syntax?.digits) {
    const map = new Map(syntax.digits.map((g, i) => [g, String(i)] as const));
    s = Array.from(s, (ch) => map.get(ch) ?? ch).join('');
  }
  s = s.replace(/\s+/g, ' ').trim();
  if (!s) return null;
  let negative = false;
  if (s[0] === '-' || s[0] === '−') { negative = true; s = s.slice(1).trimStart(); }

  let pos = 0;
  let total = Rat.ZERO;
  let segments = 0;
  let prevWasFeet = false;
  let pendingBare = false; // a bare number was read; only legal as the last segment
  while (pos < s.length) {
    if (pendingBare) return null;
    while (s[pos] === ' ') pos++;
    const q = readQuantity(s, pos, dec);
    if (!q) return null;
    pos = q.end;
    while (s[pos] === ' ') pos++;
    const rest = s.slice(pos).toLowerCase();
    const unit = LENGTH_UNITS.find((u) => rest.startsWith(u.token) && (!u.alpha || !isLetter(rest[u.token.length])));
    if (unit) {
      total = total.add(q.value.mul(unit.inchesPer));
      pos += unit.token.length;
      prevWasFeet = !!unit.feet;
      while (s[pos] === '.' && unit.alpha) pos++; // "in." / "ft."
    } else {
      if (segments > 0 && !prevWasFeet) return null;
      total = total.add(q.value);
      pendingBare = true;
    }
    segments++;
    while (s[pos] === ' ' || s[pos] === ',') pos++;
  }
  if (segments === 0) return null; // a lone sign ("-", "−") has no length
  return negative ? total.neg() : total;
}

export interface FeetInches { negative: boolean; feet: bigint; inches: bigint; num: bigint; den: bigint; exact: boolean; error: Rat }

/** Rounds to the nearest 1/precision inch (ties away from zero) and splits into feet, inches and a reduced fraction. */
export function formatFeetInches(inches: Rat, precision: 2 | 4 | 8 | 16 | 32 | 64 = 16): FeetInches {
  if (![2, 4, 8, 16, 32, 64].includes(precision)) throw new RangeError('precision must be 2, 4, 8, 16, 32 or 64');
  const p = BigInt(precision);
  const units = inches.abs().mul(Rat.of(p)).round('half-away');
  const whole = units / p;
  const rem = units % p;
  const g = gcd(rem, p);
  const shown = Rat.of(units, p);
  const signedShown = inches.sign() < 0 ? shown.neg() : shown;
  const error = signedShown.sub(inches);
  return {
    negative: inches.sign() < 0 && units > 0n,
    feet: whole / 12n,
    inches: whole % 12n,
    num: rem === 0n ? 0n : rem / g,
    den: rem === 0n ? 1n : p / g,
    exact: error.sign() === 0,
    error,
  };
}

export function splitLength(total: Rat, parts: number): Rat {
  if (!Number.isInteger(parts) || parts < 1) throw new RangeError('parts must be a positive integer');
  return total.div(Rat.of(parts));
}
