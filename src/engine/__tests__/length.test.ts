import { Rat } from '../rat';
import { parseLength, formatFeetInches, splitLength, inchesToMm, mmToInches } from '../length';

const R = (s: string) => Rat.of(s);

describe('parseLength', () => {
  test.each([
    ['5\' 3 1/2"', '127/2'], ["5'3\"", '63'], ['5ft 3-1/2in', '127/2'], ['5 feet 3 inches', '63'], ['63.5in', '127/2'], ['3 1/2"', '7/2'],
    ['7-3/8', '59/8'], ['3/8"', '3/8'], ['12', '12'], ['1/2', '1/2'], ['5\' 3', '63'], ["6'", '72'], ['2 yd', '72'], ['1 mile', '63360'],
    ['3½"', '7/2'], ['-5\' 3"', '-63'], ['10 ft 2 in', '122'], ['0"', '0'],
  ])('%s', (s, want) => {
    expect(parseLength(s)!.toString()).toBe(R(want).toString());
  });
  test('metric converts exactly', () => {
    expect(parseLength('150cm')!.eq(R('1500').div(R('25.4')))).toBe(true);
    expect(parseLength('12mm')!.eq(R('12').div(R('25.4')))).toBe(true);
    expect(parseLength('1.5m')!.eq(R('1500').div(R('25.4')))).toBe(true);
    expect(parseLength('25.4 mm')!.toString()).toBe('1');
    expect(parseLength('1m 20cm')!.eq(R('1200').div(R('25.4')))).toBe(true);
    expect(parseLength('2 km')!.eq(R('2000000').div(R('25.4')))).toBe(true);
  });
  test('decimal comma via syntax', () => {
    const de = { decimal: ',', group: '.', pattern: '3' as const, minGrouping: 1, digits: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'] };
    expect(parseLength('1,5 m', de)!.eq(R('1500').div(R('25.4')))).toBe(true);
    expect(parseLength('2,5"', de)!.toString()).toBe('5/2');
  });
  test('rejects garbage and empties', () => {
    for (const bad of ['', '   ', 'abc', '5 apples', "5' x", '1m 20', '5" 3', '--3', '-', '−', ' - ']) expect([bad, parseLength(bad)]).toEqual([bad, null]);
  });
});

describe('formatFeetInches', () => {
  test('exact and rounded', () => {
    expect(formatFeetInches(R('127/2'))).toMatchObject({ negative: false, feet: 5n, inches: 3n, num: 1n, den: 2n, exact: true });
    expect(formatFeetInches(R('100'), 16)).toMatchObject({ feet: 8n, inches: 4n, num: 0n, den: 1n, exact: true });
    const g = formatFeetInches(R('1/3'), 16);
    expect([g.exact, `${g.num}/${g.den}`]).toEqual([false, '5/16']);
    expect(g.error.eq(R('5/16').sub(R('1/3')))).toBe(true);
    expect(formatFeetInches(R('1/3'), 2)).toMatchObject({ num: 1n, den: 2n });
    expect(formatFeetInches(R('11.99'), 16)).toMatchObject({ feet: 1n, inches: 0n, num: 0n });
  });
  test('ties round away from zero', () => {
    expect(formatFeetInches(R('1/32'), 16)).toMatchObject({ num: 1n, den: 16n });
    const n = formatFeetInches(R('-1/32'), 16);
    expect(n).toMatchObject({ negative: true, num: 1n, den: 16n });
  });
  test('negatives, zero, tiny, precision', () => {
    const neg = formatFeetInches(R('-63'));
    expect(neg).toMatchObject({ negative: true, feet: 5n, inches: 3n, exact: true });
    expect(formatFeetInches(R('0'))).toMatchObject({ negative: false, feet: 0n, inches: 0n, num: 0n, exact: true });
    expect(formatFeetInches(R('-1/1000'))).toMatchObject({ negative: false, exact: false });
    expect(formatFeetInches(R('3/64'), 64)).toMatchObject({ num: 3n, den: 64n, exact: true });
    expect(() => formatFeetInches(R('1'), 10 as 16)).toThrow(RangeError);
  });
});

test('split & mm', () => {
  expect(splitLength(R('96'), 5).toString()).toBe('96/5');
  expect(() => splitLength(R('96'), 0)).toThrow(RangeError);
  expect(inchesToMm(R('1')).toString()).toBe('127/5');
  expect(mmToInches(R('127/5')).toString()).toBe('1');
});
