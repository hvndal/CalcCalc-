/**
 * The rough answer as text, in the user's number format: "about 400" next to 437.
 * Display only. It is worked out from the exact value and never fed back into a calculation.
 */
import { calculate } from '../../engine/parse';
import { formatValue } from '../../engine/format';
import type { NumberSyntax } from '../../engine/numberSyntax';
import { toApprox, type Value } from '../../engine/value';
import { ballparkIfUseful } from './ballpark';

/** null when a rough answer would add nothing (small whole numbers, already-round values) or cannot be written plainly. */
export function ballparkText(value: Value, syntax: NumberSyntax): string | null {
  const x = toApprox(value);
  if (!Number.isFinite(x)) return null;
  const abs = Math.abs(x);
  if (abs !== 0 && (abs < 1e-6 || abs >= 1e21)) return null;
  const rough = ballparkIfUseful(x);
  if (rough === null) return null;
  // written out in full (no exponent), read back by the engine, then formatted like every other number
  const plain = rough.toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: 20 });
  const parsed = calculate(plain);
  if (!parsed.ok) return null;
  // the decimal form: grouped like the big answer on screen, and never a fraction (0.03, not 3/100)
  const d = formatValue(parsed.value, syntax).decimal;
  return d.repeat || d.ellipsis ? null : d.lead;
}
