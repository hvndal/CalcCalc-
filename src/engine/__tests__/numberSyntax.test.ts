// The table in numberSyntax.ts is frozen data; here (tests may use Intl) every row is re-derived from Node's Intl.
import { NUMBER_SYNTAX_ROWS, NATIVE_DIGITS, resolveNumberSyntax, EN } from '../numberSyntax';
import { formatInteger, parseNumber } from '../format';

function derive(locale: string) {
  const nf = new Intl.NumberFormat(`${locale}-u-nu-latn`, { maximumFractionDigits: 3 });
  const decimal = nf.formatToParts(1.5).find((p) => p.type === 'decimal')!.value;
  const big = nf.formatToParts(123456789);
  const group = big.find((p) => p.type === 'group')!.value;
  const sizes = big.filter((p) => p.type === 'integer').map((p) => p.value.length);
  const pattern = sizes.length > 2 && sizes[sizes.length - 2] === 2 ? '3;2' : '3';
  let minGrouping = 1;
  for (const n of [1000, 10000]) { if (!nf.formatToParts(n).some((p) => p.type === 'group')) minGrouping++; else break; }
  return [decimal, group, pattern, minGrouping];
}

describe('number syntax: table equals Node Intl', () => {
  test.each(Object.keys(NUMBER_SYNTAX_ROWS))('%s', (key) => {
    expect([...NUMBER_SYNTAX_ROWS[key]]).toEqual(derive(key));
  });
  test('native digit sets equal Intl numbering systems', () => {
    const nu: Record<string, string> = { 'ar-eg': 'arab', ar: 'arab', fa: 'arabext', bn: 'beng', hi: 'deva', mr: 'deva' };
    for (const [k, sys] of Object.entries(nu)) {
      const nf = new Intl.NumberFormat(`${k}-u-nu-${sys}`, { useGrouping: false });
      expect([...NATIVE_DIGITS[k]]).toEqual(Array.from({ length: 10 }, (_, i) => nf.format(i)));
    }
  });
  test('grouping of integers matches Intl for every row', () => {
    for (const key of Object.keys(NUMBER_SYNTAX_ROWS)) {
      const syn = resolveNumberSyntax(key);
      const nf = new Intl.NumberFormat(`${key}-u-nu-latn`, { maximumFractionDigits: 0 });
      for (const n of [0, 7, 999, 1000, 1234, 9999, 10000, 12345, 99999, 100000, 1234567, 12345678, 123456789, 1234567890123]) {
        expect([key, formatInteger(BigInt(n), syn)]).toEqual([key, nf.format(n)]);
      }
    }
  });
});

describe('number syntax: contract table', () => {
  const NBSP = ' ', NNBSP = ' ';
  // [key, decimal, group, minGrouping, pattern]; Intl wins where the contract table disagrees (see DEVIATIONS)
  test.each([
    ['en-US', '.', ',', 1, '3'], ['en-GB', '.', ',', 1, '3'], ['en-AU', '.', ',', 1, '3'], ['en-CA', '.', ',', 1, '3'], ['en-IN', '.', ',', 1, '3;2'],
    ['en-ZA', ',', NBSP, 1, '3'], ['fr-FR', ',', NNBSP, 1, '3'], ['fr-CA', ',', NBSP, 1, '3'], ['de-DE', ',', '.', 1, '3'], ['de-AT', ',', NBSP, 1, '3'],
    ['de-CH', '.', "'", 1, '3'], ['es-ES', ',', '.', 2, '3'], ['es-MX', '.', ',', 1, '3'], ['pt-BR', ',', '.', 1, '3'], ['pt-PT', ',', NBSP, 2, '3'],
    ['nl', ',', '.', 1, '3'], ['sv', ',', NBSP, 1, '3'], ['da', ',', '.', 1, '3'], ['nb', ',', NBSP, 1, '3'], ['no', ',', NBSP, 1, '3'], ['fi', ',', NBSP, 1, '3'],
    ['pl', ',', NBSP, 2, '3'], ['cs', ',', NBSP, 1, '3'], ['sk', ',', NBSP, 1, '3'], ['ro', ',', '.', 1, '3'], ['bg', ',', NBSP, 2, '3'], ['hr', ',', '.', 1, '3'],
    ['el', ',', '.', 1, '3'], ['tr', ',', '.', 1, '3'], ['ru', ',', NBSP, 1, '3'], ['uk', ',', NBSP, 1, '3'], ['id', ',', '.', 1, '3'], ['vi', ',', '.', 1, '3'],
    ['ms', '.', ',', 1, '3'], ['th', '.', ',', 1, '3'], ['ja', '.', ',', 1, '3'], ['ko', '.', ',', 1, '3'], ['zh', '.', ',', 1, '3'], ['hi', '.', ',', 1, '3;2'],
    ['bn', '.', ',', 1, '3;2'], ['he', '.', ',', 1, '3'], ['ar', '.', ',', 1, '3'],
  ])('%s', (key, decimal, group, minGrouping, pattern) => {
    const [lang, region] = key.split('-');
    expect(resolveNumberSyntax(lang, region)).toMatchObject({ decimal, group, minGrouping, pattern });
  });
  test('where Intl (CLDR in this Node) differs from docs/ENGINE_API.md, Intl wins', () => {
    expect(resolveNumberSyntax('fr', 'CH')).toMatchObject({ decimal: ',', group: "'" }); // contract said U+202F
    expect(resolveNumberSyntax('it').minGrouping).toBe(2);
    expect(resolveNumberSyntax('hu').minGrouping).toBe(2);
    expect(resolveNumberSyntax('sl').minGrouping).toBe(2);
    expect(resolveNumberSyntax('ca').minGrouping).toBe(1);
  });
  test('resolution rules', () => {
    expect(resolveNumberSyntax('pt-BR')).toEqual(resolveNumberSyntax('pt', 'BR'));
    expect(resolveNumberSyntax('PT_pt', undefined)).toMatchObject({ group: NBSP });
    expect(resolveNumberSyntax('de', 'XX')).toMatchObject({ decimal: ',', group: '.' }); // unknown region → language
    expect(resolveNumberSyntax('en', 'NZ')).toEqual(EN);
    expect(resolveNumberSyntax('xx', 'YY')).toBe(EN);
    expect(resolveNumberSyntax('fa', undefined, { nativeDigits: true }).digits[1]).toBe('۱');
    expect(resolveNumberSyntax('de', 'DE', { nativeDigits: true }).digits[1]).toBe('1');
    expect(resolveNumberSyntax('hi', 'IN', { nativeDigits: true })).toMatchObject({ pattern: '3;2', decimal: '.' });
  });
  test('parseNumber lenient rules', () => {
    const de = resolveNumberSyntax('de', 'DE');
    const p = (s: string, syn = EN) => parseNumber(s, syn)?.toString() ?? null;
    expect(p('1.234', de)).toBe('1234');
    expect(p('1.5', de)).toBe('3/2');
    expect(p('1.2345', de)).toBe('2469/2000');
    expect(p('1,5')).toBe('3/2');
    expect(p('1,234')).toBe('1234');
    expect(p('1,2345')).toBe('2469/2000');
    expect(p('-1 234,5', de)).toBe('-2469/2');
    expect(p('1 1/2')).toBe('3/2');
    expect(p('3/4')).toBe('3/4');
    expect(p('2½')).toBe('5/2');
    expect(p('½')).toBe('1/2');
    expect(p('1e3')).toBe('1000');
    expect(p('١٢٣')).toBe('123');
    expect(p('abc')).toBeNull();
    expect(p('')).toBeNull();
    expect(p('1,2,3')).toBeNull();
    expect(p('1/0')).toBeNull();
    expect(p('1.2.3')).toBeNull();
  });
});
