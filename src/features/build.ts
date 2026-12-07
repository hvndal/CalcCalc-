import { Rat } from '../engine/rat';
import { formatFeetInches, inchesToMm, parseLength, type FeetInches } from '../engine/length';
import type { NumberSyntax } from '../engine/numberSyntax';

export type Precision = 2 | 4 | 8 | 16 | 32 | 64;
export const PRECISIONS: readonly Precision[] = [2, 4, 8, 16, 32, 64];

export type LengthResult =
  | { status: 'empty' }
  | { status: 'error'; which: 'a' | 'b' }
  | { status: 'ok'; total: Rat; fi: FeetInches; mm: Rat };

/** a ± b in inches. A blank field counts as 0 once the other one has text. */
export function combineLengths(aText: string, bText: string, op: '+' | '-', precision: Precision, syntax?: NumberSyntax): LengthResult {
  const a = aText.trim();
  const b = bText.trim();
  if (!a && !b) return { status: 'empty' };
  const ra = a ? parseLength(a, syntax) : Rat.ZERO;
  if (!ra) return { status: 'error', which: 'a' };
  const rb = b ? parseLength(b, syntax) : Rat.ZERO;
  if (!rb) return { status: 'error', which: 'b' };
  const total = op === '+' ? ra.add(rb) : ra.sub(rb);
  return { status: 'ok', total, fi: formatFeetInches(total, precision), mm: inchesToMm(total) };
}
