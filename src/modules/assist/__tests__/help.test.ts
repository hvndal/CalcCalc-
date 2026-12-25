import en from '../../../i18n/locales/en.json';
import { calculate, formatValue } from '../../../engine';
import { EN, resolveNumberSyntax } from '../../../engine/numberSyntax';
import {
  bandNameKey, copyCheck, hasNumberWords, helpNumber, keyWordKey, numberWords, placeBands, placeCounters, placeSum,
  sayText, voiceLanguage, whereItSits, wordGroups, type HelpNumber,
} from '..';

const num = (input: string, view: 'exact' | 'decimal' = 'exact', syntax = EN, mixed = false): HelpNumber | null => {
  const r = calculate(input, { syntax });
  if (!r.ok) throw new Error(`${input}: ${r.code}`);
  return helpNumber(formatValue(r.value, syntax, { mixed }), view, syntax);
};
const words = (input: string, lang = 'en', view: 'exact' | 'decimal' = 'exact', mixed = false) => {
  const n = num(input, view, EN, mixed);
  return n ? numberWords(n, lang) : null;
};
const has = (key: string) => typeof key.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], en) === 'string';

describe('the number on screen', () => {
  it('follows the view: a fraction, then its decimal', () => {
    expect(num('1/2')).toEqual({ kind: 'fraction', negative: false, whole: '', num: '1', den: '2' });
    expect(num('1/2', 'decimal')).toEqual({ kind: 'decimal', negative: false, int: '0', frac: '5' });
  });
  it('reads the locale\'s own writing', () => {
    const de = resolveNumberSyntax('de');
    expect(num('1234567,5', 'decimal', de)).toEqual({ kind: 'decimal', negative: false, int: '1234567', frac: '5' });
    expect(num('−2437')).toEqual({ kind: 'decimal', negative: true, int: '2437', frac: '' });
  });
  it('is nothing when it cannot be said exactly', () => {
    expect(num('1/3', 'decimal')).toBeNull(); // repeating
    expect(num('√(2)')).toBeNull();
    expect(num('√(2)', 'decimal')).toBeNull();
    expect(num('π')).toBeNull();
  });
});

describe('number words', () => {
  it.each([
    ['0', 'zero'], ['7', 'seven'], ['21', 'twenty-one'], ['105', 'one hundred five'],
    ['2437', 'two thousand four hundred thirty-seven'],
    ['1000005', 'one million five'],
    ['123456789', 'one hundred twenty-three million four hundred fifty-six thousand seven hundred eighty-nine'],
    ['−50', 'negative fifty'], ['2.5', 'two point five'], ['−0.05', 'negative zero point zero five'],
    ['1/2', 'one half'], ['3/4', 'three quarters'], ['2/3', 'two thirds'], ['−1/8', 'negative one eighth'],
    ['21/100', 'twenty-one hundredths'], ['1/22', 'one twenty-second'], ['7/250', 'seven over two hundred fifty'],
  ])('%s', (input, out) => {
    expect(words(input, 'en', /[.]/.test(input) ? 'decimal' : 'exact')).toBe(out);
  });
  it('mixed numbers', () => {
    expect(words('7/4', 'en', 'exact', true)).toBe('one and three quarters');
  });
  it('British and Australian English use "and"', () => {
    expect(words('2437', 'en-GB')).toBe('two thousand four hundred and thirty-seven');
    expect(words('2037', 'en-AU')).toBe('two thousand and thirty-seven');
    expect(words('−5', 'en-GB')).toBe('minus five');
  });
  it('Indian English uses lakh and crore', () => {
    expect(words('1234567', 'en-IN')).toBe('twelve lakh thirty-four thousand five hundred and sixty-seven');
    expect(words('25000000', 'en-IN')).toBe('two crore fifty lakh');
    expect(words('10000000000', 'en-IN')).toBeNull();
  });
  it('is hidden past the supported size and in other languages', () => {
    expect(words('999999999999999')).not.toBeNull();
    expect(words('1000000000000000')).toBeNull();
    for (const lang of ['de', 'fr', 'es-MX', 'he', 'ja']) {
      expect(words('5', lang)).toBeNull();
      expect(hasNumberWords(lang)).toBe(false);
    }
  });
  it('gives each group with what it is worth', () => {
    expect(wordGroups(num('2437')!, 'en')).toEqual([
      { words: 'two thousand', value: '2000' }, { words: 'four hundred', value: '400' }, { words: 'thirty-seven', value: '37' },
    ]);
    expect(wordGroups(num('1/2')!, 'en')).toBeNull();
  });
});

describe('place bands', () => {
  const bands = (input: string, lang = 'en') => {
    const syntax = resolveNumberSyntax(lang);
    return placeBands(num(input, 'exact', syntax), syntax);
  };
  it('names each group, the lowest as "under 1,000"', () => {
    const b = bands('2437')!;
    expect(b.groups).toEqual([{ digits: '2', nameKey: 'assist.band.thousands', under: null }, { digits: '437', nameKey: 'assist.band.ones', under: '1,000' }]);
    expect(b.separator).toBe(',');
  });
  it('Indian grouping says lakhs and crores, never millions', () => {
    expect(bands('12345678', 'en-IN')!.groups.map((g) => g.nameKey)).toEqual(['assist.band.crores', 'assist.band.lakhs', 'assist.band.thousands', 'assist.band.ones']);
    expect(bandNameKey(4, '3;2')).toBeNull();
  });
  it('writes no separator where the language writes none', () => {
    expect(bands('2437', 'es')!.separator).toBe('');
    expect(bands('24370', 'es')!.separator).toBe('.');
  });
  it('is null for small numbers, fractions and numbers with more groups than names', () => {
    expect(bands('437')).toBeNull();
    expect(bands('1/2')).toBeNull();
    expect(bands('1000000000000000000')).toBeNull();
    expect(placeBands(null, EN)).toBeNull();
  });
  it('every band name has its words', () => {
    for (let i = 0; i < 5; i++) expect(has(bandNameKey(i, '3')!)).toBe(true);
    for (let i = 0; i < 4; i++) expect(has(bandNameKey(i, '3;2')!)).toBe(true);
  });
});

describe('counters and parts', () => {
  const rows = (input: string) => placeCounters(num(input))?.map((r) => `${r.count} ${r.place}`) ?? null;
  it('every place from the highest down, zeros kept', () => {
    expect(rows('2007')).toEqual(['2 thousands', '0 hundreds', '0 tens', '7 ones']);
    expect(rows('0')).toEqual(['0 ones']);
    expect(rows('−50')).toEqual(['5 tens', '0 ones']);
    expect(rows('9999')).toHaveLength(4);
    expect(rows('10000')).toBeNull();
    expect(rows('1/2')).toBeNull();
  });
  it('the sum of places', () => {
    expect(placeSum(num('2437'), EN)).toBe('2,000 + 400 + 30 + 7');
    expect(placeSum(num('−37'), EN)).toBe('-30 - 7');
    expect(placeSum(num('12.05', 'decimal'), EN)).toBe('10 + 2 + 0.05');
    expect(placeSum(num('400'), EN)).toBeNull();
  });
});

describe('where it sits', () => {
  it('judges nearness by size, so negatives read right', () => {
    expect(whereItSits(2437)).toMatchObject({ nearer: 'nearerZero', end: 10000 });
    expect(whereItSits(-50)).toMatchObject({ nearer: 'half', end: -100 });
    expect(whereItSits(-80)).toMatchObject({ nearer: 'nearerEnd', end: -100 });
    expect(whereItSits(-12)).toMatchObject({ nearer: 'nearerZero', end: -100 });
    expect(whereItSits(0)).toMatchObject({ nearer: 'atZero' });
    expect(whereItSits(1000)).toMatchObject({ nearer: 'atEnd' });
    expect(whereItSits(0.5)).toMatchObject({ nearer: 'half', end: 1 });
  });
  it('gives no line that could not be read', () => {
    for (const x of [1e12, 1e-9, Infinity, NaN]) expect(whereItSits(x)).toBeNull();
  });
});

describe('words on keys', () => {
  it.each(['+', '−', '×', '÷', '/', 'a/b', '%', '( )', '(', ')', '^', '√', '=', 'AC', 'DEL', '±'])('%s has a word', (l) => {
    expect(has(keyWordKey(l)!)).toBe(true);
  });
  it('digits and the decimal mark have none', () => {
    for (const l of ['7', '.', ',', 'constructor']) expect(keyWordKey(l)).toBeNull();
  });
});

describe('copy check on a line', () => {
  it('finds the earlier number', () => {
    expect(copyCheck('1,243 + 1,194', ['1,234 + 5', '1,239'])).toBe('1,234');
  });
  it('leaves a number that was used before, or nothing alike', () => {
    expect(copyCheck('1,243 + 1', ['1,234', '1,243'])).toBeNull();
    expect(copyCheck('1,194', ['1,234'])).toBeNull();
    expect(copyCheck('', [])).toBeNull();
  });
});

describe('what the voice reads', () => {
  const lookup = (key: string) => key.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], en) as string | undefined;
  const none = () => undefined;
  it('English spells the answer', () => {
    expect(sayText({ text: '2,437', number: num('2437') }, 'en', EN, lookup)).toBe('two thousand four hundred thirty-seven');
  });
  it('a line is read with operator words', () => {
    expect(sayText({ text: '1,243 + 1,194 = 2,437' }, 'en', EN, lookup)).toBe('1243 plus 1194 equals 2437');
    expect(sayText({ text: '1 1/2' }, 'en', EN, lookup)).toBe('1 and 1 over 2');
  });
  it('a language without operator words reads plain numbers only, never English', () => {
    const de = resolveNumberSyntax('de');
    expect(sayText({ text: '2.437' }, 'de', de, none)).toBe('2437');
    expect(sayText({ text: '1/2' }, 'de', de, none)).toBeNull();
    expect(sayText({ text: '−5' }, 'de', de, none)).toBeNull();
  });
  it('voice tags', () => {
    expect(voiceLanguage('zh-Hant')).toBe('zh-TW');
    expect(voiceLanguage('de')).toBe('de-DE');
    expect(voiceLanguage('en-IN')).toBe('en-IN');
  });
});
