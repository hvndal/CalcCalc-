import { Rat } from '../rat';
import { REGIONS } from '../units';
import { parseIngredientLine, scaleLine, toKitchenFraction, DENSITIES, convertIngredient, findDensityKey } from '../cooking';
import type { NumberSyntax } from '../numberSyntax';

const R = (s: string) => Rat.of(s);
const NBSP = ' ';
const DE: NumberSyntax = { decimal: ',', group: '.', pattern: '3', minGrouping: 1, digits: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'] };
const AR: NumberSyntax = { decimal: '٫', group: '٬', pattern: '3', minGrouping: 1, digits: ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'] };
const p = (s: string, syn?: NumberSyntax) => parseIngredientLine(s, syn);

describe('parseIngredientLine', () => {
  test('quantity forms', () => {
    expect(p('1 1/2 cups flour').qty?.toString()).toBe('3/2');
    expect(p('1-1/2 cups flour').qty?.toString()).toBe('3/2');
    expect(p('1½ cups flour').qty?.toString()).toBe('3/2');
    expect(p('½ tsp salt').qty?.toString()).toBe('1/2');
    expect(p('3/4 cup sugar').qty?.toString()).toBe('3/4');
    expect(p('0.25 cup sugar').qty?.toString()).toBe('1/4');
    expect(p('.5 cup sugar').qty?.toString()).toBe('1/2');
    expect(p('250g butter')).toMatchObject({ unit: 'g', name: 'butter' });
    expect(p('250 g butter').qty?.toString()).toBe('250');
    expect(p('1/0 cup mystery').qty?.toString()).toBe('1'); // bad fraction is not swallowed
  });
  test('ranges', () => {
    const r = p('2-3 tbsp oil');
    expect([r.qty?.toString(), r.qtyMax?.toString(), r.unit, r.name]).toEqual(['2', '3', 'tbsp', 'oil']);
    const r2 = p('1 1/2 to 2 cups milk');
    expect([r2.qty?.toString(), r2.qtyMax?.toString()]).toEqual(['3/2', '2']);
    const r3 = p('2–3 cloves garlic');
    expect(r3.qtyMax?.toString()).toBe('3');
    expect(p('3-2 apples').qtyMax).toBeNull(); // descending is not a range
  });
  test('missing quantity / unit', () => {
    expect(p('3 eggs')).toMatchObject({ unit: null, name: 'eggs' });
    const pinch = p('a pinch of salt');
    expect(pinch).toMatchObject({ qty: null, unit: 'pinch', name: 'salt' });
    expect(p('salt to taste')).toMatchObject({ qty: null, unit: null, name: 'salt to taste' });
    expect(p('pinch of nutmeg')).toMatchObject({ qty: null, unit: 'pinch', name: 'nutmeg' });
    expect(p('Cupcake liners')).toMatchObject({ qty: null, unit: null });
    expect(p('')).toMatchObject({ qty: null, unit: null, name: '' });
    expect(p('3 garlic cloves').unit).toBeNull();
    expect(p('2 large eggs').name).toBe('large eggs');
  });
  test('unit aliases', () => {
    const cases: [string, string][] = [
      ['1 tsp. salt', 'tsp'], ['1 teaspoon salt', 'tsp'], ['2 Tbsp butter', 'tbsp'], ['2 T butter', 'tbsp'], ['2 t sugar', 'tsp'],
      ['1 c. milk', 'cup'], ['2 cups milk', 'cup'], ['8 fl oz water', 'floz'], ['1 lb beef', 'lb'], ['2 lbs beef', 'lb'],
      ['3 ounces cheese', 'oz'], ['500 ml stock', 'ml'], ['1 l water', 'l'], ['2 kg potatoes', 'kg'], ['100 grams rice', 'g'],
      ['1 pint cream', 'pint'], ['2 qt stock', 'quart'], ['1 gallon milk', 'gallon'],
      ['2 EL Zucker', 'tbsp'], ['1 TL Salz', 'tsp'], ['2 cda aceite', 'tbsp'], ['1 cdta sal', 'tsp'],
      ['2 c. à s. de sucre', 'tbsp'], ['1 c. à c. de sel', 'tsp'], ['2 colher de sopa de açúcar', 'tbsp'], ['1 xícara de farinha', 'cup'],
      ['2 cucchiaio zucchero', 'tbsp'], ['1 tazza farina', 'cup'], ['2 el suiker', 'tbsp'], ['1 tl zout', 'tsp'], ['2 msk socker', 'tbsp'], ['1 tsk salt', 'tsp'],
    ];
    for (const [line, unit] of cases) expect([line, p(line).unit]).toEqual([line, unit]);
    expect(p('2 c. à s. de sucre').name).toBe('sucre');
    expect(p('1 xícara de farinha').name).toBe('farinha');
  });
  test('names keep commas and parentheses', () => {
    expect(p('1 cup butter, softened').name).toBe('butter, softened');
    expect(p('2 cups flour (sifted), plus extra').name).toBe('flour (sifted), plus extra');
    expect(p('1 (14 oz) can tomatoes').name).toBe('(14 oz) can tomatoes');
    expect(p('1 cup (120 g) flour').name).toBe('(120 g) flour');
  });
  test('number syntax', () => {
    expect(p('1,5 EL Zucker', DE)).toMatchObject({ unit: 'tbsp', name: 'Zucker' });
    expect(p('1,5 EL Zucker', DE).qty?.toString()).toBe('3/2');
    expect(p('0,25 l Milch', DE).qty?.toString()).toBe('1/4');
    expect(p('2,5-3 EL Öl', DE).qtyMax?.toString()).toBe('3');
    expect(p('٣ g ملح', AR).qty?.toString()).toBe('3');
    expect(p(`1${NBSP}1/2 cups flour`).qty?.toString()).toBe('3/2');
    expect(p('  - 2 cups   flour ').name).toBe('flour');
  });
  test('raw is preserved and scaleLine scales both ends', () => {
    const l = p('2-3 tbsp oil');
    expect(l.raw).toBe('2-3 tbsp oil');
    const s = scaleLine(l, R('3/2'));
    expect([s.qty?.toString(), s.qtyMax?.toString(), s.unit]).toEqual(['3', '9/2', 'tbsp']);
    expect(scaleLine(p('salt'), R('2')).qty).toBeNull();
    expect(scaleLine(p('1 1/2 cups flour'), R('3/2')).qty?.toString()).toBe('9/4');
  });
});

describe('toKitchenFraction', () => {
  test('exact', () => {
    expect(toKitchenFraction(R('9/4'))).toMatchObject({ whole: 2n, num: 1n, den: 4n, exact: true });
    expect(toKitchenFraction(R('1/3'))).toMatchObject({ whole: 0n, num: 1n, den: 3n, exact: true });
    expect(toKitchenFraction(R('2'))).toMatchObject({ whole: 2n, num: 0n, exact: true });
    expect(toKitchenFraction(R('0'))).toMatchObject({ whole: 0n, num: 0n, exact: true });
    expect(toKitchenFraction(R('6/8'))).toMatchObject({ num: 3n, den: 4n }); // reduced
  });
  test('nearest and error', () => {
    const k = toKitchenFraction(R('0.3'));
    expect(k.exact).toBe(false);
    expect(`${k.num}/${k.den}`).toBe('1/3');
    expect(k.error.eq(R('1/3').sub(R('0.3')))).toBe(true);
    expect(toKitchenFraction(R('0.95'))).toMatchObject({ whole: 1n, num: 0n, exact: false });
    expect(toKitchenFraction(R('2.99')).whole).toBe(3n);
    expect(toKitchenFraction(R('0.06'))).toMatchObject({ whole: 0n, num: 0n });
  });
  test('ties prefer the smaller denominator; custom dens', () => {
    // 5/16 sits exactly between 1/4 and 3/8 (and 1/3 is nearer still when thirds are allowed)
    expect(toKitchenFraction(R('5/16'), { dens: [2, 4, 8] })).toMatchObject({ num: 1n, den: 4n });
    expect(toKitchenFraction(R('5/16'))).toMatchObject({ num: 1n, den: 3n });
    expect(toKitchenFraction(R('0.3'), { dens: [2, 4, 8, 16] })).toMatchObject({ num: 5n, den: 16n });
    expect(toKitchenFraction(R('1/3'), { dens: [2, 4] }).exact).toBe(false);
    expect(() => toKitchenFraction(R('1/3'), { dens: [0] })).toThrow(RangeError);
  });
  test('negative values carry the sign', () => {
    const k = toKitchenFraction(R('-9/4'));
    expect([k.whole, k.num, k.den, k.exact]).toEqual([-2n, 1n, 4n, true]);
    expect(k.value.toString()).toBe('-9/4');
    const h = toKitchenFraction(R('-1/2'));
    expect([h.whole, h.num, h.den]).toEqual([0n, -1n, 2n]);
  });
});

describe('densities', () => {
  test('table size and shape', () => {
    const keys = Object.keys(DENSITIES);
    expect(keys.length).toBeGreaterThanOrEqual(40);
    for (const k of keys) {
      expect(DENSITIES[k].gPerCup.sign()).toBe(1);
      expect(Array.isArray(DENSITIES[k].aliases)).toBe(true);
    }
    expect(DENSITIES['all-purpose flour'].gPerCup.toString()).toBe('120');
    expect(DENSITIES['granulated sugar'].gPerCup.toString()).toBe('200');
    expect(DENSITIES['brown sugar'].gPerCup.toString()).toBe('213');
    expect(DENSITIES['powdered sugar'].gPerCup.toString()).toBe('120');
    expect(DENSITIES.butter.gPerCup.toString()).toBe('227');
    expect(DENSITIES.honey.gPerCup.toString()).toBe('340');
    expect(DENSITIES.milk.gPerCup.toString()).toBe('245');
    expect(DENSITIES.water.gPerCup.toString()).toBe('237');
    expect(DENSITIES['vegetable oil'].gPerCup.toString()).toBe('218');
    expect(DENSITIES.rice.gPerCup.toString()).toBe('185');
    expect(DENSITIES['rolled oats'].gPerCup.toString()).toBe('90');
    expect(DENSITIES['cocoa powder'].gPerCup.toString()).toBe('85');
    expect(DENSITIES['table salt'].gPerCup.toString()).toBe('288');
  });
  test('alias lookup', () => {
    expect(findDensityKey('Flour')).toBe('all-purpose flour');
    expect(findDensityKey('Unsalted Butter')).toBe('butter');
    expect(findDensityKey('eggs')).toBeNull();
    expect(findDensityKey('')).toBeNull();
    expect(findDensityKey('chopped walnuts')).toBe('walnuts');
    expect(findDensityKey('dark brown sugar')).toBe('brown sugar');
    expect(findDensityKey('sugar')).toBe('granulated sugar');
    expect(findDensityKey('oats')).toBe('rolled oats');
    expect(findDensityKey('confectioners’ sugar')).toBe('powdered sugar'); // curly apostrophe is folded
    expect(findDensityKey("confectioners' sugar")).toBe('powdered sugar');
  });
  test('the head noun (the last word) decides, not a modifier earlier in the name', () => {
    expect(findDensityKey('sesame oil')).toBe('vegetable oil'); // not sesame seeds
    expect(findDensityKey('almond milk')).toBe('milk'); // not almonds
    expect(findDensityKey('dark brown sugar')).toBe('brown sugar');
    expect(findDensityKey('cream cheese spread')).toBe('cream cheese'); // a multi-word alias may match mid-name
    expect(findDensityKey('cream of tartar')).toBeNull(); // "cream" is not the head here
    expect(findDensityKey('ice cream')).toBeNull(); // would otherwise be heavy cream; no density row exists
    expect(findDensityKey('vanilla ice creams')).toBeNull();
    expect(convertIngredient(R('1'), 'cup', 'g', 'sesame oil')!.toString()).toBe('218');
    expect(convertIngredient(R('1'), 'cup', 'g', 'almond milk')!.toString()).toBe('245');
    expect(convertIngredient(R('1'), 'cup', 'g', 'dark brown sugar')!.toString()).toBe('213');
    expect(convertIngredient(R('1'), 'cup', 'g', 'ice cream')).toBeNull();
  });
  test('a line whose last word is not a food keeps its HEAD grams (the longest alias anywhere in the name)', () => {
    const grams = (line: string) => { const l = p(line); return convertIngredient(l.qty!, l.unit!, 'g', l.name)?.toString() ?? null; };
    expect(grams('1 cup butter softened')).toBe('227');
    expect(grams('1 cup butter melted')).toBe('227');
    expect(grams('1 cup flour sifted')).toBe('120');
    expect(grams('1 cup flour for dusting')).toBe('120');
    expect(grams('1 cup pecan halves')).toBe('109');
    expect(grams('1 cup milk powder')).toBe('245');
    expect(grams('1 cup sesame oil')).toBe('218'); // the head noun wins over "sesame"
    expect(grams('1 cup almond milk')).toBe('245'); // the head noun wins over "almond"
    expect(grams('1 cup dark brown sugar')).toBe('213');
    expect(grams('1 cup ice cream')).toBeNull(); // would be heavy cream
    expect(grams('1 tsp cream of tartar')).toBeNull(); // would be heavy cream
    expect(findDensityKey('cream of tartars')).toBeNull();
    expect(findDensityKey('vanilla ice cream softened')).toBeNull();
  });
  test('a comma or bracket clause is cut off first, so a modifier in it does not decide', () => {
    expect(findDensityKey('sesame oil, divided')).toBe('vegetable oil');
    expect(findDensityKey('sesame oil (toasted)')).toBe('vegetable oil');
    expect(findDensityKey('almond milk, unsweetened')).toBe('milk');
    expect(findDensityKey('cream cheese, softened')).toBe('cream cheese');
    expect(findDensityKey('cream of tartar, sifted')).toBeNull();
    expect(findDensityKey('ice cream, softened')).toBeNull();
    expect(findDensityKey('flour, sifted')).toBe('all-purpose flour');
    expect(findDensityKey('walnuts, toasted')).toBe('walnuts');
    expect(convertIngredient(R('1'), 'cup', 'g', 'almond milk, unsweetened')!.toString()).toBe('245');
  });
  test('convertIngredient', () => {
    expect(convertIngredient(R('1'), 'cup', 'g', 'flour', REGIONS.us)!.toString()).toBe('120');
    expect(convertIngredient(R('2'), 'cup', 'g', 'sugar')!.toString()).toBe('400');
    expect(convertIngredient(R('227'), 'g', 'cup', 'butter')!.toString()).toBe('1');
    expect(convertIngredient(R('1'), 'cup', 'g', 'unobtainium')).toBeNull();
    // metric cup (250 ml) holds proportionally more
    expect(convertIngredient(R('1'), 'cup', 'g', 'water', REGIONS.metric)!.toNumber()).toBeCloseTo(237 * (250 / 236.588), 6);
    // same dimension passes through convert
    expect(convertIngredient(R('1'), 'kg', 'g', 'flour')!.toString()).toBe('1000');
    // round trip is exact
    const g = convertIngredient(R('3/2'), 'tbsp', 'g', 'honey', REGIONS.us)!;
    expect(convertIngredient(g, 'g', 'tbsp', 'honey', REGIONS.us)!.toString()).toBe('3/2');
    expect(() => convertIngredient(R('1'), 'cup', 'c', 'flour')).toThrow(RangeError);
  });
});
