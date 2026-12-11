import { convertIngredient, findDensityKey, type IngredientLine } from '../engine/cooking';
import { Rat } from '../engine/rat';
import { REGIONS, regionFor, unitDimension, type RegionProfile } from '../engine/units';

/**
 * The cup / spoon sizes to convert with: the region picked in Settings ('us', 'uk', 'au' ...),
 * otherwise the one that goes with the app language (en -> US, en-GB -> UK, ja -> Japan, else metric).
 */
export function kitchenProfile(region: string | null | undefined, language: string | null | undefined): RegionProfile {
  if (region && Object.prototype.hasOwnProperty.call(REGIONS, region)) return REGIONS[region as keyof typeof REGIONS];
  return regionFor(language || 'en');
}

/** Kitchen-scale rounding: to the gram, and to 5 g once past 100 g (halves round up). */
export function roundGrams(g: Rat): bigint {
  const step = g.gt(Rat.of(100)) ? 5n : 1n;
  return g.div(Rat.of(step)).add(Rat.of(1, 2)).floor() * step;
}

export type GramsLine =
  /** A volume of a known ingredient: `g` (and `gMax` for a range) are rounded grams. */
  | { kind: 'grams'; g: bigint; gMax: bigint | null; density: string }
  /** A volume of something the density table does not know: the line stays as written, with a note. */
  | { kind: 'unknown' }
  /** Nothing to convert: no amount, a count ("1 egg"), a weight ("250 g"), a pinch, a length. */
  | { kind: 'keep' };

/** "butter, softened" / "sugar (optional)" -> the ingredient itself, for the density lookup. */
const bareName = (name: string) => name.split(/[,;(]/)[0].trim();

/**
 * Cups to grams for one (already scaled) ingredient line. Only volume units are converted, and only
 * when the ingredient has a density; an amount too small for a kitchen scale (under half a gram)
 * stays as written rather than showing "0 g".
 */
export function gramsForLine(l: IngredientLine, profile: RegionProfile): GramsLine {
  if (!l.qty || !l.unit || unitDimension(l.unit) !== 'volume') return { kind: 'keep' };
  const density = findDensityKey(l.name) ?? findDensityKey(bareName(l.name));
  if (!density) return { kind: 'unknown' };
  const toG = (q: Rat) => roundGrams(convertIngredient(q, l.unit as string, 'g', density, profile) as Rat);
  const g = toG(l.qty);
  if (g === 0n) return { kind: 'keep' };
  return { kind: 'grams', g, gMax: l.qtyMax ? toG(l.qtyMax) : null, density };
}
