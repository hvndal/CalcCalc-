import { Rat } from '../rat';
import { BMI_LIMITS, BMI_NOTE_KEYS, bmiImperial, bmiMetric, categoryOf, type BmiCategory } from '../body';

const R = (s: string | number) => Rat.of(s);
const val = <T,>(r: { ok: boolean; value?: T; code?: string }): T => {
  if (!r.ok) throw new Error(`expected ok, got ${r.code}`);
  return r.value as T;
};
const code = (r: { ok: boolean; code?: string }) => (r.ok ? 'ok' : r.code);
const cat = (kg: string, cm: string): [string, BmiCategory] => {
  const b = val(bmiMetric(R(kg), R(cm)));
  return [String(b.shown.toNumber()), b.category];
};

describe('BMI, metric', () => {
  it('70 kg at 175 cm: 70 / 1.75^2 = 22.857..., shown 22.9, healthy', () => {
    const b = val(bmiMetric(R(70), R(175)));
    expect(b.exact.toString()).toBe(R(70).div(R('3.0625')).toString());
    expect(b.shown.toString()).toBe(R('22.9').toString());
    expect(b.category).toBe('healthy');
    expect(b.categoryKey).toBe('body.category.healthy');
    expect(b.system).toBe('metric');
    expect(b.squaredHeight.toString()).toBe(R('3.0625').toString());
    expect(b.factor.toString()).toBe('1');
    expect(b.noteKeys).toEqual(BMI_NOTE_KEYS);
  });
  it('rounds to one decimal, half up', () => {
    // 74 / 4 = 18.5 exactly; 73.9 / 4 = 18.475 -> 18.5 (half up); 73.5 / 4 = 18.375 -> 18.4
    expect(val(bmiMetric(R('73.9'), R(200))).shown.toString()).toBe(R('18.5').toString());
    expect(val(bmiMetric(R('73.5'), R(200))).shown.toString()).toBe(R('18.4').toString());
  });
  it('category cutoffs 18.5 / 25 / 30, read from the shown one-decimal number (cm = 200, so BMI = kg / 4)', () => {
    expect(cat('73.5', '200')).toEqual(['18.4', 'underweight']);
    expect(cat('73.9', '200')).toEqual(['18.5', 'healthy']);
    expect(cat('74', '200')).toEqual(['18.5', 'healthy']);
    expect(cat('99.7', '200')).toEqual(['24.9', 'healthy']);
    expect(cat('99.8', '200')).toEqual(['25', 'overweight']); // 24.95 shows as 25.0, so it is "25 to 29.9"
    expect(cat('100', '200')).toEqual(['25', 'overweight']);
    expect(cat('119.7', '200')).toEqual(['29.9', 'overweight']);
    expect(cat('119.9', '200')).toEqual(['30', 'obese']);
    expect(cat('120', '200')).toEqual(['30', 'obese']);
    expect(cat('150', '200')).toEqual(['37.5', 'obese']);
  });
  it('categoryOf on the shown value directly', () => {
    expect(categoryOf(R('18.4'))).toBe('underweight');
    expect(categoryOf(R('18.5'))).toBe('healthy');
    expect(categoryOf(R('24.9'))).toBe('healthy');
    expect(categoryOf(R('25'))).toBe('overweight');
    expect(categoryOf(R('29.9'))).toBe('overweight');
    expect(categoryOf(R('30'))).toBe('obese');
    expect(categoryOf(R('80'))).toBe('obese');
  });
  it('fractional inputs work', () => {
    expect(cat('65.5', '162.5')).toEqual(['24.8', 'healthy']); // 65.5 / 2.640625 = 24.804
  });
});

describe('BMI, imperial', () => {
  it('160 lb at 5 ft 9 in: 703 * 160 / 69^2 = 23.625 -> 23.6, healthy', () => {
    const b = val(bmiImperial(R(160), R(5), R(9)));
    expect(b.exact.toString()).toBe(R(703 * 160).div(R(4761)).toString());
    expect(b.shown.toString()).toBe(R('23.6').toString());
    expect(b.category).toBe('healthy');
    expect(b.system).toBe('imperial');
    expect(b.inches.toString()).toBe('69');
    expect(b.factor.toString()).toBe('703');
  });
  it('reports the metric equivalents exactly (1 lb = 0.45359237 kg, 1 in = 2.54 cm)', () => {
    const b = val(bmiImperial(R(160), R(5), R(9)));
    expect(b.kg.toString()).toBe(R('72.5747792').toString());
    expect(b.cm.toString()).toBe(R('175.26').toString());
  });
  it('feet 0 and all inches is the same person', () => {
    expect(val(bmiImperial(R(160), R(0), R(69))).exact.toString()).toBe(val(bmiImperial(R(160), R(5), R(9))).exact.toString());
  });
  it('agrees with the metric formula to one decimal for the same person', () => {
    const i = val(bmiImperial(R(200), R(6), R(0)));
    expect(i.shown.toString()).toBe(R('27.1').toString()); // 703*200/5184 = 27.12
    expect(i.category).toBe('overweight');
    const m = val(bmiMetric(i.kg, i.cm));
    expect(m.shown.toString()).toBe(i.shown.toString());
  });
});

describe('BMI input errors', () => {
  it('weight outside the adult range is a typed error', () => {
    expect(code(bmiMetric(R('19.9'), R(175)))).toBe('weight');
    expect(code(bmiMetric(R('650.1'), R(175)))).toBe('weight');
    expect(code(bmiMetric(R(0), R(175)))).toBe('weight');
    expect(code(bmiMetric(R(-70), R(175)))).toBe('weight');
    expect(code(bmiImperial(R(0), R(5), R(9)))).toBe('weight');
    expect(code(bmiImperial(R(10), R(5), R(9)))).toBe('weight');
  });
  it('height outside the adult range is a typed error', () => {
    expect(code(bmiMetric(R(70), R('99.9')))).toBe('height');
    expect(code(bmiMetric(R(70), R('250.1')))).toBe('height');
    expect(code(bmiMetric(R(70), R(0)))).toBe('height');
    expect(code(bmiMetric(R(70), R(-175)))).toBe('height');
    expect(code(bmiImperial(R(160), R(0), R(0)))).toBe('height');
    expect(code(bmiImperial(R(160), R(-5), R(9)))).toBe('height');
    expect(code(bmiImperial(R(160), R(9), R(0)))).toBe('height');
  });
  it('the limits themselves are allowed', () => {
    expect(code(bmiMetric(R(BMI_LIMITS.kg.min), R(BMI_LIMITS.cm.max)))).toBe('ok');
    expect(code(bmiMetric(R(BMI_LIMITS.kg.max), R(BMI_LIMITS.cm.min)))).toBe('ok');
  });
  it('huge values are errors, not Infinity', () => {
    expect(code(bmiMetric(R('99999999999999999999'), R(175)))).toBe('weight');
  });
});
