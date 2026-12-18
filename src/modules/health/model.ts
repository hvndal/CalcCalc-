/**
 * The BMI screen's logic, pure: reading the fields, the plain-language range for an error, and the working lines.
 * The formula and the category are src/engine/body.ts. Adults only; nothing here is about food, calories or weight loss.
 */
import { Rat } from '../../engine/rat';
import { bmiImperial, bmiMetric, BMI_LIMITS, LB_IN_KG, type Bmi, type BmiErrorCode } from '../../engine/body';
import { parseNumber } from '../../engine/format';
import { EN, type NumberSyntax } from '../../engine/numberSyntax';
import { shownNumber } from '../everyday/format';

export type System = 'metric' | 'imperial';

export interface BmiFields {
  /** kg or lb */
  weight: string;
  /** cm */
  cm: string;
  /** feet and inches */
  ft: string;
  inch: string;
}

/** The person's answer to "are you 18 or over?": null until they answer. A category is shown only to an adult. */
export type AdultAnswer = boolean | null;

export type BmiRead =
  | { kind: 'blank' } // nothing to compute from yet
  | { kind: 'unreadable'; field: 'weight' | 'cm' | 'ft' | 'inch' } // something typed is not a number
  | { kind: 'range'; code: BmiErrorCode }
  | { kind: 'unanswered' } // the numbers are fine, but the person has not said whether they are 18 or over
  | { kind: 'minor' } // under 18: BMI categories are for adults, so none is shown
  | { kind: 'ok'; bmi: Bmi };

const num = (text: string, syntax: NumberSyntax): Rat | null | 'blank' => {
  if (!text.trim()) return 'blank';
  const r = parseNumber(text, syntax);
  return r && r.sign() >= 0 ? r : null;
};

const counted = (bmi: Bmi, adult: AdultAnswer): BmiRead => (adult === null ? { kind: 'unanswered' } : adult ? { kind: 'ok', bmi } : { kind: 'minor' });

/**
 * What the fields say: a BMI, "not yet", the field that cannot be read, which entry is outside the range the engine
 * accepts, or why no category is shown yet (the person has not said they are 18 or over, or is under 18).
 */
export function readBmi(system: System, f: BmiFields, adult: AdultAnswer, syntax: NumberSyntax = EN): BmiRead {
  const w = num(f.weight, syntax);
  if (w === null) return { kind: 'unreadable', field: 'weight' };
  if (system === 'metric') {
    const h = num(f.cm, syntax);
    if (h === null) return { kind: 'unreadable', field: 'cm' };
    if (w === 'blank' || h === 'blank') return { kind: 'blank' };
    const r = bmiMetric(w, h);
    return r.ok ? counted(r.value, adult) : { kind: 'range', code: r.code };
  }
  const ft = num(f.ft, syntax);
  const inch = num(f.inch, syntax);
  if (ft === null) return { kind: 'unreadable', field: 'ft' };
  if (inch === null) return { kind: 'unreadable', field: 'inch' };
  // feet and inches may be given alone (6 ft, or 72 in); one blank counts as 0
  if (w === 'blank' || (ft === 'blank' && inch === 'blank')) return { kind: 'blank' };
  const r = bmiImperial(w, ft === 'blank' ? Rat.ZERO : ft, inch === 'blank' ? Rat.ZERO : inch);
  return r.ok ? counted(r.value, adult) : { kind: 'range', code: r.code };
}

/**
 * The range the engine accepts for each entry, as words for an error message, in the units being typed
 * ("20 to 650 kg", "3 ft 4 in to 8 ft 2 in"). It is a typo guard, not an age check. kg and cm are SI symbols and
 * are not translated; the imperial words come from `units`.
 */
export function rangeText(system: System, code: BmiErrorCode, units: { lb: string; ft: string; inch: string }): { min: string; max: string } {
  if (system === 'metric') {
    return code === 'weight'
      ? { min: `${BMI_LIMITS.kg.min} kg`, max: `${BMI_LIMITS.kg.max} kg` }
      : { min: `${BMI_LIMITS.cm.min} cm`, max: `${BMI_LIMITS.cm.max} cm` };
  }
  if (code === 'weight') {
    // rounded inwards, so every weight in the stated range is accepted
    const lo = Rat.of(BMI_LIMITS.kg.min).div(LB_IN_KG).ceil();
    const hi = Rat.of(BMI_LIMITS.kg.max).div(LB_IN_KG).floor();
    return { min: `${lo} ${units.lb}`, max: `${hi} ${units.lb}` };
  }
  const inchesOf = (cm: number, up: boolean) => {
    const v = Rat.of(cm).div(Rat.of('2.54'));
    return Number(up ? v.ceil() : v.floor());
  };
  const ftIn = (n: number) => `${Math.floor(n / 12)} ${units.ft} ${n % 12} ${units.inch}`;
  return { min: ftIn(inchesOf(BMI_LIMITS.cm.min, true)), max: ftIn(inchesOf(BMI_LIMITS.cm.max, false)) };
}

/**
 * The printed working of a BMI: the height squared, then the division, ending on the number shown to one decimal.
 * `names` holds the three line labels and the word for inches (`inch`); m, kg and cm are SI symbols.
 */
export function bmiSums(b: Bmi, names: { height: string; squared: string; bmi: string; inch: string }, syntax: NumberSyntax = EN): { name: string; sum: string }[] {
  const n = (r: Rat, places = 6) => shownNumber(r, syntax, places);
  if (b.system === 'metric') {
    const m = b.cm.div(Rat.of(100));
    return [
      { name: names.height, sum: `${n(b.cm)} ÷ 100 = ${n(m)} m` },
      { name: names.squared, sum: `${n(m)} × ${n(m)} = ${n(b.squaredHeight)}` },
      { name: names.bmi, sum: `${n(b.kg)} ÷ ${n(b.squaredHeight)} → ${n(b.exact, 1)}` },
    ];
  }
  return [
    { name: names.height, sum: `${n(b.inches)} ${names.inch}` },
    { name: names.squared, sum: `${n(b.inches)} × ${n(b.inches)} = ${n(b.squaredHeight)}` },
    { name: names.bmi, sum: `${n(b.factor)} × ${n(b.lb)} ÷ ${n(b.squaredHeight)} → ${n(b.exact, 1)}` },
  ];
}
