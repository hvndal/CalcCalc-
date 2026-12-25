/**
 * Number help: a number spelled out. Spelling is language specific, so only English is done here (en, en-GB, en-AU,
 * en-IN). Every other language gets null and the words are hidden: English words are never shown in another language.
 * Anything past the supported size is also null; nothing is guessed. Pure.
 */
import type { HelpNumber } from './helpNumber';

interface Style {
  /** "four hundred and thirty-seven" (British, Australian, Indian) against "four hundred thirty-seven". */
  and: boolean;
  /** lakh and crore instead of million. */
  indian: boolean;
  negative: string;
}

/** null = no words in this language. */
function styleFor(lang: string): Style | null {
  const [base, region] = lang.toLowerCase().split(/[-_]/);
  if (base !== 'en') return null;
  if (region === 'in') return { and: true, indian: true, negative: 'minus' };
  if (region === 'gb' || region === 'au') return { and: true, indian: false, negative: 'minus' };
  return { and: false, indian: false, negative: 'negative' };
}

export const hasNumberWords = (lang: string): boolean => styleFor(lang) !== null;

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const ORDINALS = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth', 'sixteenth', 'seventeenth', 'eighteenth', 'nineteenth'];
const TENTH = ['', '', 'twentieth', 'thirtieth', 'fortieth', 'fiftieth', 'sixtieth', 'seventieth', 'eightieth', 'ninetieth'];

function under100(n: number): string {
  if (n < 20) return ONES[n];
  return n % 10 ? `${TENS[Math.floor(n / 10)]}-${ONES[n % 10]}` : TENS[Math.floor(n / 10)];
}

/** 1..999 */
function under1000(n: number, style: Style): string {
  const h = Math.floor(n / 100);
  const r = n % 100;
  const parts = h ? [`${ONES[h]} hundred`] : [];
  if (r) parts.push((h && style.and ? 'and ' : '') + under100(r));
  return parts.join(' ');
}

const SCALES: readonly (readonly [number, string])[] = [[1e12, 'trillion'], [1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']];
const INDIAN_SCALES: readonly (readonly [number, string])[] = [[1e7, 'crore'], [1e5, 'lakh'], [1e3, 'thousand']];

/** The largest whole number spelled, plus one. */
const limitOf = (style: Style) => (style.indian ? 1e10 : 1e15);

export interface WordGroup {
  words: string;
  /** What this group is worth, in ASCII digits: "2000" for "two thousand". */
  value: string;
}

/** A whole number (ASCII digits) as its spoken groups, or null when it is too big. */
function groupsOf(digits: string, style: Style): WordGroup[] | null {
  const n = Number(digits);
  if (!/^\d+$/.test(digits) || !(n < limitOf(style))) return null;
  if (n === 0) return [{ words: ONES[0], value: '0' }];
  const out: WordGroup[] = [];
  let rest = n;
  for (const [size, name] of style.indian ? INDIAN_SCALES : SCALES) {
    const count = Math.floor(rest / size);
    if (!count) continue;
    out.push({ words: `${under1000(count, style)} ${name}`, value: String(count * size) });
    rest -= count * size;
  }
  const h = Math.floor(rest / 100);
  const low = rest % 100;
  if (h) out.push({ words: `${ONES[h]} hundred`, value: String(h * 100) });
  if (low) out.push({ words: under100(low), value: String(low) });
  return out;
}

function joinGroups(groups: WordGroup[], style: Style): string {
  return groups
    .map((g, i) => (style.and && i === groups.length - 1 && i > 0 && Number(g.value) < 100 ? `and ${g.words}` : g.words))
    .join(' ');
}

function cardinal(digits: string, style: Style): string | null {
  const groups = groupsOf(digits, style);
  return groups ? joinGroups(groups, style) : null;
}

/** "third", "twenty-first", "hundredth"; null for the denominators that read better as "over". */
function ordinal(n: number): string | null {
  if (n === 100) return 'hundredth';
  if (n === 1000) return 'thousandth';
  if (n < 1 || n > 100) return null;
  if (n < 20) return ORDINALS[n];
  return n % 10 ? `${TENS[Math.floor(n / 10)]}-${ORDINALS[n % 10]}` : TENTH[Math.floor(n / 10)];
}

function fractionWords(num: string, den: string, style: Style): string | null {
  const top = cardinal(num, style);
  const bottom = cardinal(den, style);
  if (!top || !bottom) return null;
  const d = Number(den);
  const one = num === '1';
  if (d === 2) return `${top} ${one ? 'half' : 'halves'}`;
  if (d === 4) return `${top} ${one ? 'quarter' : 'quarters'}`;
  const ord = d > 2 ? ordinal(d) : null;
  return ord ? `${top} ${ord}${one ? '' : 's'}` : `${top} over ${bottom}`;
}

/** The whole number in groups, each with what it is worth. null for fractions, decimals and unsupported input. */
export function wordGroups(n: HelpNumber, lang: string): WordGroup[] | null {
  const style = styleFor(lang);
  if (!style || n.kind !== 'decimal' || n.frac !== '' || n.negative) return null;
  return groupsOf(n.int, style);
}

/** "two thousand four hundred thirty-seven", "negative zero point five", "one and three quarters", or null. */
export function numberWords(n: HelpNumber, lang: string): string | null {
  const style = styleFor(lang);
  if (!style) return null;
  let body: string | null;
  if (n.kind === 'fraction') {
    const part = fractionWords(n.num, n.den, style);
    const whole = n.whole ? cardinal(n.whole, style) : '';
    body = part === null || whole === null ? null : whole ? `${whole} and ${part}` : part;
  } else {
    const whole = cardinal(n.int, style);
    body = whole === null || n.frac === '' ? whole : `${whole} point ${Array.from(n.frac, (d) => ONES[Number(d)]).join(' ')}`;
  }
  return body === null ? null : n.negative ? `${style.negative} ${body}` : body;
}
