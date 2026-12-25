/** Number help: the plain word under an operator key. Digits and the decimal mark need none. Pure. */
const KEY_WORDS: Readonly<Record<string, string>> = {
  '+': 'plus', '−': 'minus', '-': 'minus', '×': 'times', '*': 'times', '÷': 'divide',
  '/': 'over', 'a/b': 'over', '%': 'percent', '( )': 'brackets', '(': 'open', ')': 'close',
  '^': 'power', '√': 'root', '=': 'equals', AC: 'clear', DEL: 'delete', '⌫': 'delete', '±': 'negate',
};

/** The i18n key of the word for a key's label ("×" -> "assist.key.times"), or null when the key gets no word. */
export function keyWordKey(label: string): string | null {
  return Object.prototype.hasOwnProperty.call(KEY_WORDS, label) ? `assist.key.${KEY_WORDS[label]}` : null;
}

/** Ideographs, kana and Hangul are about as wide as the type is tall; Latin letters in the mono face 0.6 of it. */
const em = (s: string): number => [...s].reduce((n, c) => n + (/[\u3000-\u9fff\uac00-\ud7af]/u.test(c) ? 1 : 0.6), 0);

/**
 * The size a key's word is set in so that it stays inside the key on `lines` lines without breaking a word:
 * 11 pt where it fits, down to 9. null when even 9 pt overflows: show something shorter, or nothing.
 */
export function fitKeyWord(word: string, width: number, lines: 1 | 2 = 1): { size: number } | null {
  const tokens = word.split(/\s+/);
  const need = lines === 1 ? em(word) : Math.max(...tokens.map(em), tokens.length > 1 ? em(word) / 1.7 : 0);
  const size = Math.min(11, Math.floor(width / need));
  return size >= 9 ? { size } : null;
}
