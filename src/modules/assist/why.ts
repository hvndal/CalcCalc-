/**
 * Numeracy Assist: the "why is this here?" card. Long-pressing a key shows three plain lines
 * (what it is called, what it does, when you would use it) and one example that can be tapped
 * into the screen. This file only maps symbols to translation keys; the words live in the locale files.
 */

export interface WhyCard {
  /** i18n keys. */
  nameKey: string;
  doesKey: string;
  whenKey: string;
  /** A worked example to try, as typed (not translated: it is maths). */
  example: string;
}

const card = (id: string, example: string): WhyCard => ({
  nameKey: `assist.why.${id}.name`,
  doesKey: `assist.why.${id}.does`,
  whenKey: `assist.why.${id}.when`,
  example,
});

/** Keyed by the symbol printed on the key. */
export const WHY_CARDS: Readonly<Record<string, WhyCard>> = {
  '+': card('plus', '12 + 30'),
  '−': card('minus', '50 − 18'),
  '×': card('times', '4 × 25'),
  '÷': card('divide', '60 ÷ 4'),
  '/': card('fraction', '3/4 + 1/8'),
  '( )': card('brackets', '2 × (3 + 4)'),
  '^': card('power', '2^5'),
  '%': card('percent', '15% × 80'),
  '√': card('root', '√(144)'),
  'π': card('pi', '2 × π × 3'),
  '=': card('equals', '1/3 + 1/6'),
  ':': card('ratio', '3:5'),
};

export function whyCardFor(symbol: string): WhyCard | null {
  const key = symbol === '-' ? '−' : symbol === '*' ? '×' : symbol === '(' || symbol === ')' ? '( )' : symbol;
  return WHY_CARDS[key] ?? null;
}

/** Ids used in the keys above, for the locale completeness test. */
export const WHY_IDS: readonly string[] = Object.values(WHY_CARDS).map((c) => c.nameKey.split('.')[2]);
