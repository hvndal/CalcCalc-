/**
 * Body mass index, adults only, exact.
 *
 *   metric:   BMI = kg / (m * m)               (m = cm / 100)
 *   imperial: BMI = 703 * lb / (in * in)       (the CDC's formula; 703 is its rounded factor)
 *
 * The value is held as an exact Rat and shown to ONE decimal, rounded half up. The category is read from that shown
 * number (CDC and WHO practice), so a screen never prints "25.0" beside "healthy". Cutoffs are the standard adult ones:
 * below 18.5, 18.5 to 24.9, 25 to 29.9, 30 and over. They are the same for every adult and say nothing about one
 * person: BMI is a rough screening number (it ignores muscle, bones, age and sex), so every result carries the two
 * note keys in `BMI_NOTE_KEYS` and no advice of any kind. Nothing here is about food, calories or weight loss.
 */
import { Rat } from './rat';
import { roundMinor } from './money';

export type BmiErrorCode = 'weight' | 'height';
export type BmiCategory = 'underweight' | 'healthy' | 'overweight' | 'obese';

export type BmiResult<T> = { ok: true; value: T } | { ok: false; code: BmiErrorCode };

/** i18n keys of the two notes every BMI result shows. */
export const BMI_NOTE_KEYS = ['body.note.adultsOnly', 'body.note.roughScreen'] as const;

/**
 * Plausible ranges for the entries: outside them the input is an error (a typo, or a size no BMI describes), not a
 * result. The floors are low enough to type a child's size, so the screen asks whether the person is 18 or over
 * before it shows a category (src/modules/health/model.ts). These limits are a typo guard, not an age check.
 */
export const BMI_LIMITS = {
  kg: { min: 20, max: 650 },
  cm: { min: 100, max: 250 },
} as const;

export const LB_IN_KG = Rat.of('0.45359237'); // exact by definition
export const IN_IN_CM = Rat.of('2.54'); // exact by definition
const IMPERIAL_FACTOR = Rat.of(703);

/** Upper (exclusive) cutoffs in order, as shown to one decimal. */
export const BMI_CUTOFFS: readonly { category: BmiCategory; from: Rat; below: Rat | null }[] = [
  { category: 'underweight', from: Rat.ZERO, below: Rat.of('18.5') },
  { category: 'healthy', from: Rat.of('18.5'), below: Rat.of(25) },
  { category: 'overweight', from: Rat.of(25), below: Rat.of(30) },
  { category: 'obese', from: Rat.of(30), below: null },
];

export interface Bmi {
  system: 'metric' | 'imperial';
  /** The inputs in both unit systems (exact; the other system is converted). */
  kg: Rat;
  cm: Rat;
  lb: Rat;
  inches: Rat;
  /** The working: the number divided by the squared height, times `factor` (1 for metric, 703 for imperial). */
  squaredHeight: Rat; // m^2 for metric, in^2 for imperial
  factor: Rat;
  /** Exact value. */
  exact: Rat;
  /** Rounded half up to one decimal: what is shown and what the category is read from. */
  shown: Rat;
  category: BmiCategory;
  /** i18n key of the neutral category line, `body.category.<category>`. */
  categoryKey: string;
  noteKeys: typeof BMI_NOTE_KEYS;
}

export function categoryOf(shown: Rat): BmiCategory {
  for (const c of BMI_CUTOFFS) if (c.below === null || shown.lt(c.below)) return c.category;
  return 'obese';
}

function build(system: 'metric' | 'imperial', kg: Rat, cm: Rat, lb: Rat, inches: Rat): BmiResult<Bmi> {
  if (kg.lt(Rat.of(BMI_LIMITS.kg.min)) || kg.gt(Rat.of(BMI_LIMITS.kg.max))) return { ok: false, code: 'weight' };
  if (cm.lt(Rat.of(BMI_LIMITS.cm.min)) || cm.gt(Rat.of(BMI_LIMITS.cm.max))) return { ok: false, code: 'height' };
  const metric = system === 'metric';
  const m = cm.div(Rat.of(100));
  const squaredHeight = metric ? m.mul(m) : inches.mul(inches);
  const factor = metric ? Rat.ONE : IMPERIAL_FACTOR;
  const exact = metric ? kg.div(squaredHeight) : factor.mul(lb).div(squaredHeight);
  const shown = roundMinor(exact, 1);
  const category = categoryOf(shown);
  return { ok: true, value: { system, kg, cm, lb, inches, squaredHeight, factor, exact, shown, category, categoryKey: `body.category.${category}`, noteKeys: BMI_NOTE_KEYS } };
}

/** Kilograms and centimetres. */
export function bmiMetric(kg: Rat, cm: Rat): BmiResult<Bmi> {
  return build('metric', kg, cm, kg.div(LB_IN_KG), cm.div(IN_IN_CM));
}

/** Pounds, and height as feet plus inches (`feet` may be 0 when the whole height is in inches). */
export function bmiImperial(lb: Rat, feet: Rat, inches: Rat): BmiResult<Bmi> {
  const totalIn = feet.mul(Rat.of(12)).add(inches);
  return build('imperial', lb.mul(LB_IN_KG), totalIn.mul(IN_IN_CM), lb, totalIn);
}
