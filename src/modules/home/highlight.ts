/** Which parts of a search result's title matched what was typed. Pure. */
import { normalize } from '../tasks';

export interface Segment {
  text: string;
  hit: boolean;
}

/**
 * Splits `title` into matched and unmatched runs, keeping the title's own letters (accents and case).
 * Each query word marks its first word start; failing that, a word of 3 or more letters marks its first
 * appearance anywhere. Words that only matched a keyword mark nothing.
 */
export function highlight(title: string, query: string): Segment[] {
  const chars = Array.from(title);
  // the normalized title, one character at a time, remembering which original character each came from
  let plain = '';
  const from: number[] = [];
  chars.forEach((c, i) => {
    // a lone combining mark belongs to the letter before it
    if (/^\p{M}$/u.test(c)) return;
    const n = normalize(c) || ' ';
    for (const x of n) {
      plain += x;
      from.push(i);
    }
  });
  const marked = new Array<boolean>(chars.length).fill(false);
  for (const word of normalize(query).split(' ').filter(Boolean)) {
    let at = -1;
    for (let i = plain.indexOf(word); i >= 0; i = plain.indexOf(word, i + 1)) {
      if (i === 0 || plain[i - 1] === ' ') { at = i; break; }
    }
    if (at < 0 && word.length >= 3) at = plain.indexOf(word);
    if (at < 0) continue;
    const last = from[at + word.length - 1];
    for (let i = from[at]; i <= last; i++) marked[i] = true;
    for (let i = last + 1; i < chars.length && /^\p{M}$/u.test(chars[i]); i++) marked[i] = true;
  }
  const out: Segment[] = [];
  chars.forEach((c, i) => {
    const prev = out[out.length - 1];
    if (prev && prev.hit === marked[i]) prev.text += c;
    else out.push({ text: c, hit: marked[i] });
  });
  return out;
}
