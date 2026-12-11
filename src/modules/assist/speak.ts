/**
 * Numeracy Assist: turns what is on screen into the sentence the on-device voice reads.
 * Pure text in, text out, so it can be unit-tested without a device. The words come from the
 * app's translations (`assist.say.*`); numbers are left as digits because the system voice reads
 * them in the user's language better than anything built here.
 */
import type { NumberSyntax } from '../../engine/numberSyntax';

export type SayWord =
  | 'plus' | 'minus' | 'times' | 'divide' | 'over' | 'power' | 'percent' | 'equals' | 'about'
  | 'open' | 'close' | 'root' | 'pi' | 'to' | 'negative';

export type SayWords = Record<SayWord, string>;

/** i18n key for each word, e.g. assist.say.plus. */
export const SAY_KEYS: Record<SayWord, string> = {
  plus: 'assist.say.plus', minus: 'assist.say.minus', times: 'assist.say.times', divide: 'assist.say.divide',
  over: 'assist.say.over', power: 'assist.say.power', percent: 'assist.say.percent', equals: 'assist.say.equals',
  about: 'assist.say.about', open: 'assist.say.open', close: 'assist.say.close', root: 'assist.say.root',
  pi: 'assist.say.pi', to: 'assist.say.to', negative: 'assist.say.negative',
};

const SYMBOLS: Record<string, SayWord> = {
  '+': 'plus', '-': 'minus', '−': 'minus', '–': 'minus',
  '×': 'times', '*': 'times', '·': 'times',
  '÷': 'divide', '/': 'over', '^': 'power', '%': 'percent',
  '=': 'equals', '≈': 'about', '(': 'open', ')': 'close',
  '√': 'root', 'π': 'pi', ':': 'to',
};

type Syntax = Pick<NumberSyntax, 'decimal' | 'group'>;

/**
 * "1,234.5 + 3/4" -> "1234.5 plus 3 over 4".
 * Grouping marks are removed so the voice does not read "one comma two three four"; the decimal
 * mark is kept as the locale writes it. A minus at the start, or right after another operator or
 * an opening bracket, is read as "negative".
 */
export function speechText(input: string, words: SayWords, syntax: Syntax): string {
  const out: string[] = [];
  const chars = Array.from(input);
  let i = 0;
  let expectsValue = true; // true at the start and after an operator or "("
  const isDigit = (ch: string | undefined) => ch !== undefined && ch >= '0' && ch <= '9';

  while (i < chars.length) {
    const ch = chars[i];
    if (isDigit(ch)) {
      let num = '';
      while (i < chars.length) {
        const c = chars[i];
        if (isDigit(c)) num += c;
        else if (c === syntax.decimal && isDigit(chars[i + 1])) num += c;
        else if ((c === syntax.group || c === ' ' || c === ' ' || c === "'") && isDigit(chars[i + 1]) && c !== syntax.decimal) { /* skip grouping */ }
        else break;
        i++;
      }
      out.push(num);
      expectsValue = false;
      continue;
    }
    const word = SYMBOLS[ch];
    if (word) {
      if (word === 'minus' && expectsValue) out.push(words.negative);
      else out.push(words[word]);
      expectsValue = word !== 'close' && word !== 'percent' && word !== 'pi';
      i++;
      continue;
    }
    if (/\s/.test(ch)) { i++; continue; }
    // letters and anything else: pass through as written, joined into one word
    let rest = '';
    while (i < chars.length && !isDigit(chars[i]) && !SYMBOLS[chars[i]] && !/\s/.test(chars[i])) rest += chars[i++];
    out.push(rest);
    expectsValue = false;
  }
  return out.join(' ');
}
