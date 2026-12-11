import { Rat } from '../../engine/rat';
import { combineLengths } from '../build';
import { formatMoney, parseAmount, unevenShares } from '../money';
import { tipSplit } from '../../engine/money';
import { parseWhole } from '../school';
import { formatFactors, parseFactorable, parseMatrix, parseRadicand } from '../lab';
import { filterLanguages, languageLabel } from '../../i18n/languageNames';

describe('build.combineLengths', () => {
  it('adds feet-inch fractions exactly', () => {
    const r = combineLengths("5' 3 3/8\"", "2' 4 1/2\"", '+', 16);
    expect(r.status).toBe('ok');
    if (r.status === 'ok') {
      expect(r.fi).toMatchObject({ feet: 7n, inches: 7n, num: 7n, den: 8n, exact: true });
      expect(r.total.eq(Rat.of(735, 8))).toBe(true);
    }
  });
  it('reports inexact rounding to the chosen denominator', () => {
    const r = combineLengths('1/3', '', '+', 16);
    expect(r.status === 'ok' && r.fi.exact).toBe(false);
  });
  it('subtracts, treats a blank first field as zero, and flags which field is bad', () => {
    const r = combineLengths('', '3"', '-', 16);
    expect(r.status === 'ok' && r.total.eq(Rat.of(-3))).toBe(true);
    expect(combineLengths('abc', '1', '+', 16)).toEqual({ status: 'error', which: 'a' });
    expect(combineLengths('1', 'abc', '+', 16)).toEqual({ status: 'error', which: 'b' });
    expect(combineLengths(' ', '', '+', 16)).toEqual({ status: 'empty' });
  });
  it('converts to millimetres', () => {
    const r = combineLengths('1"', '', '+', 16);
    expect(r.status === 'ok' && r.mm.eq(Rat.of('25.4'))).toBe(true);
  });
});

describe('money helpers', () => {
  it('parses non-negative amounts only', () => {
    expect(parseAmount('12.50')?.eq(Rat.of('12.5'))).toBe(true);
    expect(parseAmount('-3')).toBeNull();
    expect(parseAmount('')).toBeNull();
    expect(parseAmount('x')).toBeNull();
  });
  it('formats to cents', () => {
    expect(formatMoney(Rat.of(5, 3))).toBe('1.67');
    expect(formatMoney(Rat.of(1234567, 100))).toBe('12,345.67');
  });
  it('detects uneven shares', () => {
    const out = tipSplit({ bill: Rat.of(100), tipPct: Rat.of(10), people: 3 });
    const u = unevenShares(out.shares);
    expect(u).not.toBeNull();
    expect(u!.loCount + out.shares.filter((s) => s.eq(u!.hi)).length).toBe(3);
    expect(unevenShares(tipSplit({ bill: Rat.of(100), tipPct: Rat.of(0), people: 4 }).shares)).toBeNull();
  });
});

describe('school.parseWhole', () => {
  it('accepts signed whole numbers only', () => {
    expect(parseWhole(' 12 ')).toBe(12n);
    expect(parseWhole('−3')).toBe(-3n);
    expect(parseWhole('1.5')).toBeNull();
    expect(parseWhole('')).toBeNull();
    expect(parseWhole('1'.repeat(16))).toBeNull();
  });
});

describe('lab helpers', () => {
  it('writes factorisations with superscripts', () => {
    expect(formatFactors([{ p: 2n, e: 3 }, { p: 3n, e: 1 }, { p: 11n, e: 2 }])).toBe('2³ × 3 × 11²');
    expect(formatFactors([{ p: 7n, e: 10 }])).toBe('7¹⁰');
  });
  it('bounds the number to factor', () => {
    expect(parseFactorable('360 360')).toEqual({ n: 360360n });
    expect(parseFactorable('1')).toEqual({ error: 'range' });
    expect(parseFactorable('9223372036854775808')).toEqual({ error: 'range' });
    expect(parseFactorable('12a')).toEqual({ error: 'syntax' });
  });
  it('parses matrices with fractions and rejects blanks', () => {
    const m = parseMatrix([['1/2', '3'], ['-1', '0.25']]);
    expect(m?.[0][0].eq(Rat.of(1, 2))).toBe(true);
    expect(m?.[1][1].eq(Rat.of(1, 4))).toBe(true);
    expect(parseMatrix([['1', ''], ['2', '3']])).toBeNull();
  });
  it('parses a radicand', () => {
    expect(parseRadicand('2')?.eq(Rat.of(2))).toBe(true);
    expect(parseRadicand('-2')).toBeNull();
  });
});

describe('language picker helpers', () => {
  it('shows native names and falls back to the code', () => {
    expect(languageLabel('de')).toBe('Deutsch');
    expect(languageLabel('xx')).toBe('xx');
  });
  it('filters by endonym or code, ignoring case and accents', () => {
    const codes = ['en', 'es', 'fr', 'de', 'pt-BR', 'ja'];
    expect(filterLanguages(codes, '')).toEqual(codes);
    expect(filterLanguages(codes, 'FRANCAIS')).toEqual(['fr']);
    expect(filterLanguages(codes, 'por')).toEqual(['pt-BR']);
    expect(filterLanguages(codes, 'ja')).toEqual(['ja']);
    expect(filterLanguages(codes, 'zzz')).toEqual([]);
  });
});
