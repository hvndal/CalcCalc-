/**
 * Numeracy Assist: the copy check. Swapping two digits while copying a number (1,243 for 1,234)
 * is a common slip. When a typed number has the same digits as an earlier one in a different
 * order, the UI asks quietly whether it was meant to be the same. It never blocks or corrects.
 */

/** Only the digits 0-9 of a written number, in order. Separators, signs and spaces are dropped. */
export function digitsOf(text: string): string {
  let out = '';
  for (const ch of text) if (ch >= '0' && ch <= '9') out += ch;
  return out;
}

/**
 * True when both have the same digits, the same count of each, at least three of them,
 * and the order differs. "1243" vs "1234" -> true; "1234" vs "1234" -> false; "12" vs "21" -> false
 * (two-digit numbers are too short to say anything).
 */
export function isReordering(a: string, b: string): boolean {
  const da = digitsOf(a);
  const db = digitsOf(b);
  if (da.length < 3 || da.length !== db.length || da === db) return false;
  return Array.from(da).sort().join('') === Array.from(db).sort().join('');
}

/** The most recent earlier number that the typed one looks like a mis-copy of, or null. */
export function findLookalike(typed: string, earlier: readonly string[]): string | null {
  for (let i = earlier.length - 1; i >= 0; i--) {
    if (isReordering(typed, earlier[i])) return earlier[i];
  }
  return null;
}

/** Every number written in an expression, in order ("12.5 + 1,234" -> ["12.5", "1,234"]). */
export function numbersIn(expression: string): string[] {
  return expression.match(/\d[\d.,'  ]*\d|\d/g) ?? [];
}
