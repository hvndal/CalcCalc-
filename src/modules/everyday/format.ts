/**
 * Number text for the everyday screens (percentages, dates, BMI, GPA). Pure.
 *
 * A value that ends within the places asked for is printed exactly ("43.2", "75"). One that does not (1/3 of 100)
 * is rounded half up and marked with "≈", so a rounded number is never shown as if it were exact.
 */
import { Rat } from '../../engine/rat';
import { formatRatDecimal } from '../../engine/format';
import { EN, type NumberSyntax } from '../../engine/numberSyntax';

/** How many decimal places an exact decimal needs (the larger of the factors of 2 and 5 in the denominator); null when it never ends. */
export function decimalPlaces(r: Rat): number | null {
  let d = r.d;
  let twos = 0;
  let fives = 0;
  while (d % 2n === 0n) { d /= 2n; twos++; }
  while (d % 5n === 0n) { d /= 5n; fives++; }
  return d === 1n ? Math.max(twos, fives) : null;
}

/** True when `r` can be printed exactly with at most `places` decimals. */
export function isExactWithin(r: Rat, places: number): boolean {
  const p = decimalPlaces(r);
  return p !== null && p <= places;
}

/**
 * The number as text: exact when it ends within `places` decimals (no trailing zeros), otherwise "≈ " and the value
 * rounded half up to `places`. Grouping and the decimal mark follow `syntax`.
 */
export function shownNumber(r: Rat, syntax: NumberSyntax = EN, places = 6): string {
  const p = decimalPlaces(r);
  if (p !== null && p <= places) return formatRatDecimal(r, p, syntax);
  return `≈ ${formatRatDecimal(r, places, syntax)}`;
}

/** `shownNumber` with a % sign on the number (the sign goes after the number, past the ≈). */
export const shownPercent = (r: Rat, syntax: NumberSyntax = EN, places = 4): string => `${shownNumber(r, syntax, places)}%`;

/** Always `places` decimals ("3.50"), with "≈ " in front when the value had to be rounded to get there. */
export function shownFixed(r: Rat, syntax: NumberSyntax = EN, places = 2): string {
  const text = formatRatDecimal(r, places, syntax);
  return isExactWithin(r, places) ? text : `≈ ${text}`;
}

/**
 * Money inside the working of a sum (not the result line): at least two decimals, and exact to six places when it ends
 * there. A step is never rounded to the cent, so the printed steps add up; a value that needs more is marked "≈".
 */
export function shownMoneyWorking(r: Rat, syntax: NumberSyntax = EN): string {
  const p = decimalPlaces(r);
  if (p !== null && p <= 6) return formatRatDecimal(r, Math.max(p, 2), syntax);
  return `≈ ${formatRatDecimal(r, 6, syntax)}`;
}
