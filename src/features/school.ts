/** Whole number (optionally negative) of at most 15 digits, or null. */
export function parseWhole(text: string): bigint | null {
  const s = text.trim().replace(/^[−–]/, '-');
  return /^-?\d{1,15}$/.test(s) ? BigInt(s) : null;
}
