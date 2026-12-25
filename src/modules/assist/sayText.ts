/**
 * Number help: the sentence handed to the voice. English gets the number in words; other languages get the digits,
 * which the system voice reads in that language. A line with operators needs the translated operator words, and is
 * not read at all where they are missing (an English "plus" is never put into another language). Pure.
 */
import type { DecimalForm } from '../../engine/format';
import type { NumberSyntax } from '../../engine/numberSyntax';
import type { HelpNumber } from './helpNumber';
import { numberWords } from './numberWords';
import { SAY_KEYS, speechText, type SayWord, type SayWords } from './speak';

type Syntax = Pick<NumberSyntax, 'decimal' | 'group'>;

export interface SayInput {
  /** The text as the screen shows it: "1,243 + 1,194 = 2,437", "7/8", "1 1/2". */
  text: string;
  /** The same answer as a number, when it is one: it is then spelled where the language allows. */
  number?: HelpNumber | null;
  /**
   * Set when the screen shows this answer as a decimal. A repeating, cut-off or rounded one is then said as such
   * ("zero point six repeating", "about …") and never as if the digits were the whole value.
   */
  decimal?: DecimalForm | null;
  /** The exact answer as written, read instead of a decimal too small to show any digit but zero. */
  exact?: string;
}

/** The translation of a key in this language only (no English fallback), or undefined. */
export type Lookup = (key: string) => string | undefined;

export function sayText({ text, number, decimal, exact }: SayInput, lang: string, syntax: Syntax, lookup: Lookup): string | null {
  if (decimal && (decimal.repeat || decimal.ellipsis || decimal.approx)) {
    // 0.000000000000…: the digits on screen say nothing about the size, so the exact answer is read instead
    if (decimal.repeat || /(?!0)\p{Nd}/u.test(decimal.lead)) return sayInexact(decimal, syntax, lookup);
    return exact ? sayText({ text: exact }, lang, syntax, lookup) : null;
  }
  const words = number ? numberWords(number, lang) : null;
  if (words) return words;
  let line = text.replace(/…/g, '').trim();
  if (!line) return null;
  const mixed = /(\d)\s+(\d+\/\d+)/g;
  if (mixed.test(line)) {
    const and = lookup('assist.say.and');
    if (and === undefined) return null;
    line = line.replace(mixed, `$1 ${and} $2`);
  }
  return spoken(line, syntax, lookup);
}

/** The line with its signs put into this language's words, or null when one of them has no translation. */
function spoken(line: string, syntax: Syntax, lookup: Lookup): string | null {
  const say = Object.fromEntries((Object.keys(SAY_KEYS) as SayWord[]).map((k) => [k, lookup(SAY_KEYS[k]) ?? '\u0000'])) as SayWords;
  const out = speechText(line, say, syntax);
  return out.includes('\u0000') ? null : out;
}

function sayInexact(d: DecimalForm, syntax: Syntax, lookup: Lookup): string | null {
  const fill = (template: string | undefined, vars: Record<string, string | null>) =>
    template === undefined || Object.values(vars).includes(null) ? null : template.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k: string) => vars[k] ?? '');
  if (d.repeat) {
    // the same two sentences the screen reader gets (see decimalSpoken)
    return /\d$/.test(d.lead)
      ? fill(lookup('calc.repeatingPart'), { value: spoken(d.lead, syntax, lookup), digits: d.repeat })
      : fill(lookup('calc.repeating'), { value: spoken(d.lead + d.repeat, syntax, lookup) });
  }
  const about = lookup(SAY_KEYS.about);
  const value = spoken(d.lead, syntax, lookup);
  return about === undefined || value === null ? null : `${about} ${value}`;
}
