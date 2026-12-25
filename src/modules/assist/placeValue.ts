/**
 * Numeracy Assist: split a written number into its place-value groups so the UI can band them
 * (ones, thousands, millions ...). Pure: no React, no Intl. Rendering only, never used to compute.
 */
import type { NumberSyntax } from '../../engine/numberSyntax';

export interface DigitGroup {
  /** The digits of this group exactly as written, e.g. "234". */
  text: string;
  /** 0 = the group that ends at the ones place, 1 = the next group to the left, and so on. */
  band: number;
}

export interface PlaceValueParts {
  /** "" or the minus sign as it was written. */
  sign: string;
  /** Whole-number groups, left to right. */
  groups: DigitGroup[];
  /** Digits after the decimal mark, "" when there are none. */
  fraction: string;
}

type Syntax = Pick<NumberSyntax, 'decimal' | 'group' | 'pattern' | 'digits'>;

const SPACES = /[\s   ]/g;

/**
 * "1,234,567.89" -> groups 1 | 234 | 567 (bands 2, 1, 0), fraction "89".
 * Grouping follows the locale pattern: '3' (1,234,567) or '3;2' (12,34,567).
 * Returns null when the text is not one plain number, so callers can fall back to plain text.
 */
export function placeValueParts(text: string, syntax: Syntax): PlaceValueParts | null {
  let s = text.trim();
  let sign = '';
  if (s.startsWith('-') || s.startsWith('−')) {
    sign = s[0];
    s = s.slice(1);
  }
  // drop grouping marks (the locale's own, plus any kind of space)
  s = s.replace(SPACES, '');
  if (syntax.group && !/\s/.test(syntax.group)) s = s.split(syntax.group).join('');

  const cut = s.indexOf(syntax.decimal);
  const whole = cut < 0 ? s : s.slice(0, cut);
  const fraction = cut < 0 ? '' : s.slice(cut + syntax.decimal.length);

  const isDigit = (ch: string) => (ch >= '0' && ch <= '9') || syntax.digits.includes(ch);
  if (whole.length === 0 && fraction.length === 0) return null;
  for (const ch of whole + fraction) if (!isDigit(ch)) return null;

  const chars = Array.from(whole.length ? whole : '0');
  const groups: DigitGroup[] = [];
  let end = chars.length;
  let band = 0;
  while (end > 0) {
    const size = band === 0 || syntax.pattern === '3' ? 3 : 2;
    const start = Math.max(0, end - size);
    groups.unshift({ text: chars.slice(start, end).join(''), band });
    end = start;
    band += 1;
  }
  return { sign, groups, fraction };
}

/** i18n keys of the band names for three-digit grouping, index = band. The first takes {{n}}: "under 1,000". */
export const BAND_NAME_KEYS: readonly string[] = [
  'assist.band.ones',
  'assist.band.thousands',
  'assist.band.millions',
  'assist.band.billions',
  'assist.band.trillions',
];

/** Indian 3;2 grouping names its groups differently: ones, thousands, lakhs, crores. */
const INDIAN_BAND_KEYS: readonly string[] = ['assist.band.ones', 'assist.band.thousands', 'assist.band.lakhs', 'assist.band.crores'];

/** The name of a band under this grouping, or null past the last named one. */
export function bandNameKey(band: number, pattern: NumberSyntax['pattern']): string | null {
  return (pattern === '3;2' ? INDIAN_BAND_KEYS : BAND_NAME_KEYS)[band] ?? null;
}
