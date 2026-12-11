import { parseIngredientLine, scaleLine } from '../../engine/cooking';
import { Rat } from '../../engine/rat';
import { REGIONS } from '../../engine/units';
import { gramsForLine, kitchenProfile, roundGrams } from '../cooking';

const line = (s: string) => parseIngredientLine(s);
const grams = (s: string, region: keyof typeof REGIONS = 'us') => gramsForLine(line(s), REGIONS[region]);

describe('roundGrams', () => {
  it('rounds to the gram up to 100 g and to 5 g above', () => {
    expect(roundGrams(Rat.of('6.75'))).toBe(7n);
    expect(roundGrams(Rat.of('6.4'))).toBe(6n);
    expect(roundGrams(Rat.of('0.4'))).toBe(0n);
    expect(roundGrams(Rat.of(100))).toBe(100n);
    expect(roundGrams(Rat.of('100.4'))).toBe(100n);
    expect(roundGrams(Rat.of(103))).toBe(105n);
    expect(roundGrams(Rat.of('182.4'))).toBe(180n);
    expect(roundGrams(Rat.of('182.5'))).toBe(185n);
  });
});

describe('gramsForLine', () => {
  it('converts a cup of a known ingredient with the US cup', () => {
    expect(grams('1 cup flour')).toEqual({ kind: 'grams', g: 120n, gMax: null, density: 'all-purpose flour' });
    expect(grams('1 1/2 cups flour')).toMatchObject({ kind: 'grams', g: 180n });
    expect(grams('2 tbsp sugar')).toMatchObject({ kind: 'grams', g: 25n, density: 'granulated sugar' });
  });
  it('gives different grams for a US and a metric cup', () => {
    const us = grams('2 cups flour', 'us');
    const metric = grams('2 cups flour', 'metric');
    const jp = grams('2 cups flour', 'jp');
    expect(us).toMatchObject({ kind: 'grams', g: 240n }); // 2 × 120
    expect(metric).toMatchObject({ kind: 'grams', g: 255n }); // 500 ml × 120/236.588 = 253.6 -> 255
    expect(jp).toMatchObject({ kind: 'grams', g: 205n }); // 400 ml -> 202.9 -> 205
  });
  it('uses the regional spoon too (Australian tablespoon is 20 ml)', () => {
    expect(grams('3 tbsp butter', 'us')).toMatchObject({ g: 43n });
    expect(grams('3 tbsp butter', 'au')).toMatchObject({ g: 58n });
  });
  it('converts both ends of a range', () => {
    expect(grams('2-3 tbsp olive oil')).toMatchObject({ kind: 'grams', g: 27n, gMax: 41n, density: 'olive oil' });
  });
  it('looks past a descriptor after a comma or in brackets', () => {
    expect(grams('1/3 cup butter, softened')).toMatchObject({ kind: 'grams', g: 76n, density: 'butter' });
    expect(grams('1 cup milk (warm)')).toMatchObject({ kind: 'grams', g: 245n, density: 'milk' });
  });
  it('flags a volume of an ingredient with no density', () => {
    expect(grams('1 cup xanthan gum')).toEqual({ kind: 'unknown' });
    expect(grams('2 tbsp capers, drained')).toEqual({ kind: 'unknown' });
  });
  it('leaves weights, counts, pinches, lengths and bare text untouched', () => {
    expect(grams('250 g butter')).toEqual({ kind: 'keep' });
    expect(grams('1 lb flour')).toEqual({ kind: 'keep' });
    expect(grams('1 egg')).toEqual({ kind: 'keep' });
    expect(grams('a pinch of salt')).toEqual({ kind: 'keep' });
    expect(grams('3 cm ginger')).toEqual({ kind: 'keep' });
    expect(grams('salt to taste')).toEqual({ kind: 'keep' });
  });
  it('never shows 0 g: an amount under half a gram stays as written', () => {
    expect(grams('1/16 tsp yeast')).toEqual({ kind: 'keep' });
    expect(grams('1/8 tsp salt')).toMatchObject({ kind: 'grams', g: 1n }); // 0.75 g
  });
  it('works on scaled lines', () => {
    const scaled = scaleLine(line('1 1/2 cups flour'), Rat.of(6, 4));
    expect(gramsForLine(scaled, REGIONS.us)).toMatchObject({ kind: 'grams', g: 270n });
  });
});

describe('kitchenProfile', () => {
  it('uses the region picked in settings', () => {
    expect(kitchenProfile('uk', 'en').id).toBe('uk');
    expect(kitchenProfile('jp', 'de').id).toBe('jp');
    expect(kitchenProfile('us', 'fr').id).toBe('us');
  });
  it('falls back to the language when no region is set or it is unknown', () => {
    expect(kitchenProfile(null, 'en').id).toBe('us');
    expect(kitchenProfile(null, 'en-GB').id).toBe('uk');
    expect(kitchenProfile(null, 'de').id).toBe('metric');
    expect(kitchenProfile(null, 'ja').id).toBe('jp');
    expect(kitchenProfile('atlantis', 'en-AU').id).toBe('au');
    expect(kitchenProfile(undefined, null).id).toBe('us');
    expect(kitchenProfile('toString', 'en').id).toBe('us');
  });
});
