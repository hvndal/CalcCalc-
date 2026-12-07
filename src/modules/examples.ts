/**
 * What a screen receives when someone taps an example in the "?" sheet.
 * `text` is the translated example exactly as shown (a sum, a recipe, a length sum ...);
 * `index` is its position, for screens whose fields do not map onto one string.
 */
export interface ModuleExample {
  index: 0 | 1 | 2;
  key: string;
  text: string;
}

export type BinaryOp = '+' | '-' | '×' | '÷';
export interface BinaryExample { a: string; op: BinaryOp; b: string }

/**
 * Splits "5' 3 3/8\" + 2' 4 1/2\"" or "3/4 ÷ 5/6" at the first operator that has a space on both
 * sides. The unicode minus is returned as '-'. null when the text is not of that shape, so a
 * screen can simply ignore an example it cannot read.
 */
export function parseBinaryExample(text: string): BinaryExample | null {
  const m = /^(.*?\S)\s+([+\-−–×÷])\s+(\S.*)$/.exec(text.trim());
  if (!m) return null;
  const op = (m[2] === '−' || m[2] === '–' ? '-' : m[2]) as BinaryOp;
  return { a: m[1], op, b: m[3] };
}

/** "3/4" -> ['3', '4']; a whole number gets the bottom 1. null for anything else. */
export function parseFractionText(text: string): [string, string] | null {
  const m = /^\s*(-?\d+)\s*(?:\/\s*(\d+))?\s*$/.exec(text);
  return m ? [m[1], m[2] ?? '1'] : null;
}
