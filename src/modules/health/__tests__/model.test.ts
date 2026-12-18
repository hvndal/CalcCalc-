import { resolveNumberSyntax, type NumberSyntax } from '../../../engine/numberSyntax';
import { formatRatDecimal } from '../../../engine/format';
import { bmiSums, rangeText, readBmi, type BmiFields, type System } from '../model';

const f = (o: Partial<BmiFields>): BmiFields => ({ weight: '', cm: '', ft: '', inch: '', ...o });
const shown = (r: ReturnType<typeof readBmi>) => (r.kind === 'ok' ? formatRatDecimal(r.bmi.shown, 1) : r.kind);
const U = { lb: 'lb', ft: 'ft', inch: 'in' };
/** The reading for a person who has said they are 18 or over; the question itself is tested in its own block. */
const readAdult = (system: System, fields: BmiFields, syntax?: NumberSyntax) => readBmi(system, fields, true, syntax);

describe('the adult question', () => {
  it('no category until the person says whether they are 18 or over', () => {
    expect(readBmi('metric', f({ weight: '70', cm: '175' }), null)).toEqual({ kind: 'unanswered' });
    expect(readBmi('imperial', f({ weight: '160', ft: '5', inch: '9' }), null)).toEqual({ kind: 'unanswered' });
  });
  it('under 18: no category, even for a size that is inside the range the engine accepts', () => {
    expect(readBmi('metric', f({ weight: '40', cm: '150' }), false)).toEqual({ kind: 'minor' });
  });
  it('a blank, unreadable or out-of-range entry is still named before the question', () => {
    expect(readBmi('metric', f({ weight: '70' }), null).kind).toBe('blank');
    expect(readBmi('metric', f({ weight: 'abc', cm: '175' }), null)).toEqual({ kind: 'unreadable', field: 'weight' });
    expect(readBmi('metric', f({ weight: '70', cm: '17' }), false)).toEqual({ kind: 'range', code: 'height' });
  });
  it('an adult who answers yes gets the result', () => {
    expect(shown(readBmi('metric', f({ weight: '70', cm: '175' }), true))).toBe('22.9');
  });
});

describe('readBmi', () => {
  it('70 kg, 175 cm is 22.9 (22.857...)', () => {
    const r = readAdult('metric', f({ weight: '70', cm: '175' }));
    expect(shown(r)).toBe('22.9');
    if (r.kind === 'ok') expect(r.bmi.category).toBe('healthy');
  });
  it('160 lb, 5 ft 9 in is 23.6 (703 x 160 / 69^2)', () => {
    const r = readAdult('imperial', f({ weight: '160', ft: '5', inch: '9' }));
    expect(shown(r)).toBe('23.6');
    if (r.kind === 'ok') expect(r.bmi.exact.eq(r.bmi.factor.mul(r.bmi.lb).div(r.bmi.squaredHeight))).toBe(true);
  });
  it('82 kg, 190 cm is 22.7', () => {
    expect(shown(readAdult('metric', f({ weight: '82', cm: '190' })))).toBe('22.7');
  });
  it('feet alone, or inches alone, are a height', () => {
    expect(shown(readAdult('imperial', f({ weight: '180', ft: '6' })))).toBe(shown(readAdult('imperial', f({ weight: '180', inch: '72' }))));
  });
  it('the category is read from the number shown: 24.95 reads 25.0, so overweight', () => {
    // 77.9 kg at 1.77 m is 24.86; pick a weight whose exact value is just under 25 but shows 25.0
    const r = readAdult('metric', f({ weight: '78.34', cm: '177' })); // 78.34 / 3.1329 = 25.0056
    if (r.kind !== 'ok') throw new Error('expected a value');
    expect(r.bmi.category).toBe('overweight');
    const edge = readAdult('metric', f({ weight: '24.95', cm: '100' })); // exactly 24.95 -> shows 25.0 (half up)
    if (edge.kind !== 'ok') throw new Error('expected a value');
    expect(formatRatDecimal(edge.bmi.shown, 1)).toBe('25.0');
    expect(edge.bmi.category).toBe('overweight');
  });
  it('blank until both are given; an unreadable field is named', () => {
    expect(readAdult('metric', f({ weight: '70' })).kind).toBe('blank');
    expect(readAdult('imperial', f({ weight: '160' })).kind).toBe('blank');
    expect(readAdult('metric', f({ weight: 'abc', cm: '175' }))).toEqual({ kind: 'unreadable', field: 'weight' });
    expect(readAdult('metric', f({ weight: '70', cm: '1x' }))).toEqual({ kind: 'unreadable', field: 'cm' });
    expect(readAdult('metric', f({ weight: '-70', cm: '175' }))).toEqual({ kind: 'unreadable', field: 'weight' });
  });
  it('a child\'s height or a typo is a range error with its own code', () => {
    expect(readAdult('metric', f({ weight: '70', cm: '17' }))).toEqual({ kind: 'range', code: 'height' });
    expect(readAdult('metric', f({ weight: '7', cm: '175' }))).toEqual({ kind: 'range', code: 'weight' });
    expect(readAdult('imperial', f({ weight: '160', ft: '2' }))).toEqual({ kind: 'range', code: 'height' });
  });
  it('reads a decimal comma with the language\'s syntax', () => {
    expect(shown(readAdult('metric', f({ weight: '70,5', cm: '175' }), resolveNumberSyntax('de')))).toBe('23.0');
  });
});

describe('rangeText', () => {
  it('says the limits in the unit being typed', () => {
    expect(rangeText('metric', 'weight', U)).toEqual({ min: '20 kg', max: '650 kg' });
    expect(rangeText('metric', 'height', U)).toEqual({ min: '100 cm', max: '250 cm' });
    expect(rangeText('imperial', 'weight', U)).toEqual({ min: '45 lb', max: '1433 lb' });
    expect(rangeText('imperial', 'height', U)).toEqual({ min: '3 ft 4 in', max: '8 ft 2 in' });
  });
  it('every weight inside the stated range is accepted', () => {
    expect(readAdult('imperial', f({ weight: '45', ft: '5', inch: '9' })).kind).toBe('ok');
    expect(readAdult('imperial', f({ weight: '1433', ft: '8', inch: '2' })).kind).toBe('ok');
  });
});

describe('bmiSums', () => {
  const names = { height: 'h', squared: 's', bmi: 'b', inch: 'in' };
  it('metric: the height in metres, squared, then divided', () => {
    const r = readAdult('metric', f({ weight: '70', cm: '175' }));
    if (r.kind !== 'ok') throw new Error('expected a value');
    expect(bmiSums(r.bmi, names).map((x) => x.sum)).toEqual([
      '175 ÷ 100 = 1.75 m',
      '1.75 × 1.75 = 3.0625',
      '70 ÷ 3.0625 → ≈ 22.9',
    ]);
  });
  it('imperial: 703 times pounds over inches squared', () => {
    const r = readAdult('imperial', f({ weight: '160', ft: '5', inch: '9' }));
    if (r.kind !== 'ok') throw new Error('expected a value');
    expect(bmiSums(r.bmi, names).map((x) => x.sum)).toEqual([
      '69 in',
      '69 × 69 = 4,761',
      '703 × 160 ÷ 4,761 → ≈ 23.6',
    ]);
  });
});
