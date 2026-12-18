import { Rat } from '../rat';
import { calculate } from '../parse';
import { EN, resolveNumberSyntax } from '../numberSyntax';
import { formatInteger, formatRatDecimal, formatValue } from '../format';
import type { Value } from '../value';

const val = (s: string): Value => { const r = calculate(s); if (!r.ok) throw new Error(`${s}: ${r.code}`); return r.value; };
const de = resolveNumberSyntax('de', 'DE'), inn = resolveNumberSyntax('en', 'IN'), es = resolveNumberSyntax('es', 'ES'), fr = resolveNumberSyntax('fr', 'FR');
const arNative = resolveNumberSyntax('ar', 'EG', { nativeDigits: true }), hiNative = resolveNumberSyntax('hi', 'IN', { nativeDigits: true });

describe('number syntax: formatInteger', () => {
  test('grouping patterns and minGrouping', () => {
    expect(formatInteger(1234567n)).toBe('1,234,567');
    expect(formatInteger(-1234567n, inn)).toBe('-12,34,567');
    expect(formatInteger(123n, inn)).toBe('123');
    expect(formatInteger(1000n, inn)).toBe('1,000');
    expect(formatInteger(100000n, inn)).toBe('1,00,000');
    expect(formatInteger(1234n, es)).toBe('1234');
    expect(formatInteger(12345n, es)).toBe('12.345');
    expect(formatInteger(1234567n, fr)).toBe('1 234 567');
    expect(formatInteger(0n)).toBe('0');
  });
  test('native digits', () => {
    expect(formatInteger(1234n, arNative)).toBe('١,٢٣٤');
    expect(formatInteger(1234567n, hiNative)).toBe('१२,३४,५६७');
    expect(formatInteger(-5n, arNative)).toBe('-٥');
  });
  test('formatRatDecimal rounds half away and localises', () => {
    expect(formatRatDecimal(Rat.of('1234.565'), 2, de)).toBe('1.234,57');
    expect(formatRatDecimal(Rat.of('-0.004'), 2)).toBe('0.00');
    expect(formatRatDecimal(Rat.of(2, 3), 0)).toBe('1');
    expect(formatRatDecimal(Rat.of('0.5'), 1, arNative)).toBe('٠.٥');
  });
});

describe('number syntax: formatValue decimals', () => {
  test('repeating, terminating and truncated', () => {
    expect(formatValue(val('1/7')).decimal).toEqual({ lead: '0.', repeat: '142857', ellipsis: false, approx: false });
    expect(formatValue(val('1/7'), EN, { maxDecimals: 6 }).decimal).toEqual({ lead: '0.', repeat: '142857', ellipsis: false, approx: false }); // period fills the budget
    expect(formatValue(val('1/6')).decimal).toEqual({ lead: '0.1', repeat: '6', ellipsis: false, approx: false });
    expect(formatValue(val('1/17')).decimal).toEqual({ lead: '0.058823529411', repeat: '', ellipsis: true, approx: false });
    expect(formatValue(val('1/2^20')).decimal.ellipsis).toBe(true);
    expect(formatValue(val('1/8192')).decimal).toEqual({ lead: '0.000122070312', repeat: '', ellipsis: true, approx: false }); // 13 decimals > 12
    expect(formatValue(val('1/4096')).decimal).toEqual({ lead: '0.000244140625', repeat: '', ellipsis: false, approx: false }); // exactly 12
    expect(formatValue(val('-5/4')).decimal.lead).toBe('-1.25');
    expect(formatValue(val('-1/3'), de).decimal).toEqual({ lead: '-0,', repeat: '3', ellipsis: false, approx: false });
    expect(formatValue(val('1234567/8'), inn).decimal.lead).toBe('1,54,320.875');
    expect(formatValue(val('12')).decimal).toEqual({ lead: '12', repeat: '', ellipsis: false, approx: false });
  });
  test('native digits reach every field', () => {
    const f = formatValue(val('1/3'), arNative);
    expect(f.decimal.lead).toBe('٠.');
    expect(f.decimal.repeat).toBe('٣');
    expect(f.exact).toEqual({ type: 'fraction', negative: false, num: '١', den: '٣' });
    expect(f.plain).toBe('١/٣');
  });
});

describe('number syntax: formatValue exact forms', () => {
  test('integer, fraction, mixed', () => {
    expect(formatValue(val('-1234567'), de).exact).toEqual({ type: 'integer', text: '-1.234.567' });
    expect(formatValue(val('-1234567'), de).plain).toBe('-1234567');
    expect(formatValue(val('-7/3'), EN, { mixed: true }).exact).toEqual({ type: 'mixed', negative: true, whole: '2', num: '1', den: '3' });
    expect(formatValue(val('-7/3'), EN, { mixed: true }).plain).toBe('-2 1/3');
    expect(formatValue(val('-7/3'), EN).exact).toEqual({ type: 'fraction', negative: true, num: '7', den: '3' });
    expect(formatValue(val('2/3'), EN, { mixed: true }).exact.type).toBe('fraction');
    expect(formatValue(val('4/2'), EN, { mixed: true }).exact.type).toBe('integer');
  });
  test('surds', () => {
    const f = formatValue(val('sqrt(8)'));
    expect(f.exact).toEqual({ type: 'surd', negative: false, coef: { num: '2', den: '1' }, radicand: '2' });
    expect(f.plain).toBe('2√2');
    expect(f.decimal).toEqual({ lead: '2.828427124746', repeat: '', ellipsis: false, approx: true });
    const g = formatValue(val('-1/sqrt(2)'));
    expect(g.exact).toEqual({ type: 'surd', negative: true, coef: { num: '1', den: '2' }, radicand: '2' });
    expect(g.plain).toBe('-√2/2');
    expect(g.decimal.lead).toBe('-0.707106781187');
    expect((formatValue(val('sqrt(2)')).exact as { coef: unknown }).coef).toBeNull();
    expect(formatValue(val('sqrt(2)'), de).decimal.lead).toBe('1,414213562373');
    expect(formatValue(val('sqrt(2)'), EN, { maxDecimals: 30 }).decimal.lead).toBe('1.41421356237309504880168872421');
  });
  test('pi', () => {
    const f = formatValue(val('3pi/4'));
    expect(f.exact).toEqual({ type: 'pi', negative: false, coef: { num: '3', den: '4' } });
    expect(f.plain).toBe('3π/4');
    expect(f.decimal.lead).toBe('2.356194490192');
    const g = formatValue(val('-pi'));
    expect(g.exact).toEqual({ type: 'pi', negative: true, coef: null });
    expect(g.plain).toBe('-π');
    expect(g.decimal).toEqual({ lead: '-3.14159265359', repeat: '', ellipsis: false, approx: true });
    expect(formatValue(val('pi/2')).plain).toBe('π/2');
    expect(formatValue(val('2pi')).plain).toBe('2π');
    expect(formatValue(val('1000pi')).decimal.lead).toBe('3,141.592653589793');
  });
  test('approx', () => {
    const f = formatValue(val('sin(10)'));
    expect(f.exact).toEqual({ type: 'approx', text: '0.173648177667' });
    expect(f.decimal).toEqual({ lead: '0.173648177667', repeat: '', ellipsis: false, approx: true });
    expect(formatValue({ kind: 'approx', x: 1234.5 }).exact).toEqual({ type: 'approx', text: '1,234.5' });
    expect(formatValue({ kind: 'approx', x: 1234.5 }).plain).toBe('1234.5');
    expect(formatValue({ kind: 'approx', x: 1234.5 }, de).plain).toBe('1234,5');
    expect(formatValue({ kind: 'approx', x: 1e25 }).plain).toBe('1×10^25');
    expect(formatValue({ kind: 'approx', x: -1.5e-9 }).plain).toBe('-1.5×10^-9');
    expect(formatValue({ kind: 'approx', x: 0.000001234 }).plain).toBe('0.000001234');
    expect(formatValue({ kind: 'approx', x: 0 }).plain).toBe('0');
    expect(formatValue({ kind: 'approx', x: 123456789012345680000 }).plain).toBe('123456789012346000000'); // 15 significant digits
    expect(formatValue({ kind: 'approx', x: 1234.5678 }, EN, { maxDecimals: 2 }).plain).toBe('1234.57');
    expect(formatValue({ kind: 'approx', x: 0.000123456 }, EN, { maxDecimals: 3 }).plain).toBe('0.000123'); // |x| < 1 keeps maxDecimals significant digits
    expect(formatValue({ kind: 'approx', x: 9.999e30 }, EN, { maxDecimals: 1 }).plain).toBe('1×10^31');
    expect(formatValue({ kind: 'approx', x: 0.1 + 0.2 }).plain).toBe('0.3');
  });
});
