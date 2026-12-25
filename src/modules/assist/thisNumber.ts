/**
 * Number help: what the aids draw. Place bands, place-value parts and where a value sits on its line. Pure; display only.
 */
import { formatInteger } from '../../engine/format';
import type { NumberSyntax } from '../../engine/numberSyntax';
import { numberLine, type NumberLine } from './ballpark';
import type { HelpNumber } from './helpNumber';
import { bandNameKey, placeValueParts } from './placeValue';

/** ASCII digits written with the locale's grouping and digit glyphs: "2000" -> "2,000". */
export const writeWhole = (digits: string, syntax: NumberSyntax): string => formatInteger(BigInt(digits), syntax);

/** A decimal written in the locale's format. */
export function writeDecimal(n: Extract<HelpNumber, { kind: 'decimal' }>, syntax: NumberSyntax): string {
  const frac = Array.from(n.frac, (d) => syntax.digits[Number(d)]).join('');
  return (n.negative ? '-' : '') + writeWhole(n.int, syntax) + (frac ? syntax.decimal + frac : '');
}

export interface Band {
  digits: string;
  nameKey: string;
  /** Set on the lowest band only, whose name is "under {{n}}". */
  under: string | null;
}

export interface Bands {
  sign: string;
  groups: Band[];
  /** Whether the answer as written has grouping marks (Spanish writes 2437 without one). */
  separator: string;
  /** The decimal mark and the digits after it, "" for a whole number. */
  fraction: string;
}

/**
 * The bands of a number, or null when bands add nothing or cannot be named: a fraction, a number under 1,000 (one
 * group), or one with more groups than there are names. On null, show the ordinary answer.
 */
export function placeBands(n: HelpNumber | null, syntax: NumberSyntax): Bands | null {
  if (!n || n.kind !== 'decimal') return null;
  const parts = placeValueParts(writeDecimal(n, syntax), syntax);
  if (!parts || parts.groups.length < 2) return null;
  const groups: Band[] = [];
  for (const g of parts.groups) {
    const nameKey = bandNameKey(g.band, syntax.pattern);
    if (!nameKey) return null;
    groups.push({ digits: g.text, nameKey, under: g.band === 0 ? writeWhole('1000', syntax) : null });
  }
  const written = n.int.length >= 3 + syntax.minGrouping;
  return {
    sign: parts.sign,
    groups,
    separator: written ? syntax.group : '',
    fraction: n.frac ? writeDecimal(n, syntax).slice(writeDecimal(n, syntax).lastIndexOf(syntax.decimal)) : '',
  };
}

export type Place = 'thousands' | 'hundreds' | 'tens' | 'ones';
const PLACES: readonly (readonly [Place, number])[] = [['thousands', 1000], ['hundreds', 100], ['tens', 10], ['ones', 1]];

export interface CounterRow {
  place: Place;
  count: number;
  /** What one counter is worth. */
  unit: number;
}

/**
 * Counters for a whole number up to 9,999 either side of zero (of its size, when negative): every place from the
 * highest one down, zeros included. null for anything bigger, a decimal or a fraction: the number line alone then.
 */
export function placeCounters(n: HelpNumber | null): CounterRow[] | null {
  if (!n || n.kind !== 'decimal' || n.frac !== '') return null;
  const v = Number(n.int);
  if (!(v <= 9999)) return null;
  const rows = PLACES.map(([place, unit]) => ({ place, unit, count: Math.floor(v / unit) % 10 }));
  const first = rows.findIndex((r) => r.count > 0);
  return first < 0 ? [rows[rows.length - 1]] : rows.slice(first);
}

/**
 * The number as a sum of its places: "2,000 + 400 + 30 + 7", "10 + 2 + 0.5", "-30 - 7". null when there are fewer
 * than two parts, for fractions, and past 15 digits.
 */
export function placeSum(n: HelpNumber | null, syntax: NumberSyntax): string | null {
  if (!n || n.kind !== 'decimal' || n.int.length + n.frac.length > 15) return null;
  const parts: string[] = [];
  Array.from(n.int).forEach((d, i) => {
    if (d !== '0') parts.push(writeWhole(d + '0'.repeat(n.int.length - i - 1), syntax));
  });
  Array.from(n.frac).forEach((d, i) => {
    if (d !== '0') parts.push(`${syntax.digits[0]}${syntax.decimal}${syntax.digits[0].repeat(i)}${syntax.digits[Number(d)]}`);
  });
  if (parts.length < 2) return null;
  return n.negative ? `-${parts.join(' - ')}` : parts.join(' + ');
}

export type Nearer = 'atZero' | 'atEnd' | 'half' | 'nearerZero' | 'nearerEnd';

export interface Sits {
  line: NumberLine;
  /** The end of the line on the value's side of zero: 10,000, or -10,000 for a negative value. */
  end: number;
  /** Which of zero and that end the value is nearer. Judged by size, so it reads right for negatives too. */
  nearer: Nearer;
}

/** Where a value sits, or null when a line would be unreadable (not finite, a trillion or more, or tiny). */
export function whereItSits(x: number): Sits | null {
  const abs = Math.abs(x);
  if (!(abs < 1e12) || (abs !== 0 && abs < 1e-3)) return null;
  const line = numberLine(x);
  if (!line) return null;
  const share = abs / line.max;
  const nearer: Nearer = share === 0 ? 'atZero' : share === 1 ? 'atEnd' : share === 0.5 ? 'half' : share < 0.5 ? 'nearerZero' : 'nearerEnd';
  return { line, end: x < 0 ? line.min : line.max, nearer };
}
