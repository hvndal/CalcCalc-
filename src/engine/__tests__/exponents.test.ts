import { Rat } from '../rat';
import {
  scientific, fromScientific, powerExact, lawsOfExponents, logExact, changeOfBase, solveExponential,
  percentToRate, compound, solveForTime, halfLife, decay, doublingTime, growthRate,
} from '../exponents';

const R = (s: string) => Rat.of(s);
const laws = (t: string) => lawsOfExponents(t)?.result;
const lawNames = (t: string) => lawsOfExponents(t)!.steps.map((s) => s.law);

describe('scientific notation', () => {
  test('small decimal', () => {
    expect(scientific('0.00045')).toEqual({
      mantissa: '4.5', exponent: -4, text: '4.5e-4', engineering: '450e-6', plain: '0.00045', sigFigs: 2,
    });
  });
  test('large and integer inputs', () => {
    expect(scientific('123456')).toMatchObject({ mantissa: '1.23456', exponent: 5, engineering: '123.456e3' });
    expect(scientific('1200')).toMatchObject({ mantissa: '1.2', exponent: 3, engineering: '1.2e3', plain: '1200' });
    expect(scientific('100')).toMatchObject({ mantissa: '1', exponent: 2, engineering: '100e0' });
    expect(scientific('0.5')).toMatchObject({ text: '5e-1', engineering: '500e-3' });
    expect(scientific('12.5e-9')).toMatchObject({ text: '1.25e-8', engineering: '12.5e-9' });
    expect(scientific('6.02e23')).toMatchObject({ text: '6.02e23', engineering: '602e21', plain: '602000000000000000000000' });
    expect(scientific('1000000')!.engineering).toBe('1e6');
  });
  test('signs, zero and alternative syntax', () => {
    expect(scientific('-0.00045')).toMatchObject({ mantissa: '-4.5', engineering: '-450e-6', plain: '-0.00045' });
    expect(scientific('+5')!.text).toBe('5e0');
    expect(scientific('0')).toMatchObject({ mantissa: '0', exponent: 0, plain: '0' });
    expect(scientific('-0.000')!.text).toBe('0e0');
    expect(scientific('000123.4500')).toMatchObject({ text: '1.2345e2', plain: '123.45' });
    expect(scientific('4.5×10^-4')!.text).toBe('4.5e-4');
    expect(scientific('3x10^8')!.text).toBe('3e8');
    expect(scientific('1,234,567')!.text).toBe('1.234567e6');
    expect(scientific('5.')!.text).toBe('5e0');
    expect(scientific('.5')!.text).toBe('5e-1');
  });
  test('negative exponents use floor modulo for engineering', () => {
    expect(scientific('0.001')!.engineering).toBe('1e-3');
    expect(scientific('0.0001')!.engineering).toBe('100e-6');
    expect(scientific('0.00001')!.engineering).toBe('10e-6');
    expect(scientific('1e-7')!.engineering).toBe('100e-9');
  });
  test('huge exponents do not expand', () => {
    const s = scientific('1e999999999')!;
    expect(s.exponent).toBe(999999999);
    expect(s.plain).toBeNull();
    expect(scientific('1.5e-999999999')!.plain).toBeNull();
    expect(scientific('1e1001')!.plain).toBeNull();
    expect(scientific('1e1000')!.plain).toHaveLength(1001);
    expect(scientific('1e1234567890')).toBeNull();
    expect(scientific('9'.repeat(5000))!.exponent).toBe(4999);
  });
  test('invalid input', () => {
    for (const bad of ['', '  ', 'abc', '.', '-', 'e5', '1e', '1.2.3', '--1', '1e+', '12a']) expect(scientific(bad)).toBeNull();
    expect(scientific('1'.repeat(10001))).toBeNull();
  });
  test('fromScientific is exact', () => {
    expect(fromScientific('4.5e-4')!.toString()).toBe('9/20000');
    expect(fromScientific('3e8')!.toString()).toBe('300000000');
    expect(fromScientific('-1.5')!.toString()).toBe('-3/2');
    expect(fromScientific('0')!.toString()).toBe('0');
    expect(fromScientific('1.25e2')!.toString()).toBe('125');
    expect(fromScientific('x')).toBeNull();
    expect(fromScientific('1e5000')).toBeNull();
    const s = scientific('0.00045')!;
    expect(fromScientific(s.text)!.eq(R('0.00045'))).toBe(true);
  });
});

describe('powerExact: integer exponents', () => {
  test('2^-3 = 1/8', () => {
    const r = powerExact(R('2'), R('-3'));
    expect(r.kind).toBe('rat');
    expect(r.exact!.toString()).toBe('1/8');
    expect(r.text).toBe('1/8');
    expect(r.approx).toBe(0.125);
    expect(r.steps[0]).toBe('2^-3 = 1 / 2^3');
  });
  test('assorted', () => {
    expect(powerExact(R('2'), R('10')).text).toBe('1024');
    expect(powerExact(R('-2'), R('3')).text).toBe('-8');
    expect(powerExact(R('-2'), R('-3')).text).toBe('-1/8');
    expect(powerExact(R('-2'), R('4')).text).toBe('16');
    expect(powerExact(R('2/3'), R('-2')).text).toBe('9/4');
    expect(powerExact(R('1.5'), R('2')).text).toBe('9/4');
    expect(powerExact(R('5'), R('1')).text).toBe('5');
    expect(powerExact(R('7'), R('0')).text).toBe('1');
    expect(powerExact(R('-7'), R('0')).text).toBe('1');
    expect(powerExact(R('1'), R('123456789012345678901234567890')).text).toBe('1');
    expect(powerExact(R('-1'), R('123456789012345678901234567891')).text).toBe('-1');
    expect(powerExact(R('-1'), R('-4')).text).toBe('1');
  });
  test('zero cases', () => {
    expect(powerExact(R('0'), R('0')).kind).toBe('undefined');
    expect(powerExact(R('0'), R('-2')).kind).toBe('undefined');
    expect(powerExact(R('0'), R('-1/2')).kind).toBe('undefined');
    expect(powerExact(R('0'), R('3')).text).toBe('0');
    expect(powerExact(R('0'), R('1/2')).text).toBe('0');
    expect(powerExact(R('0'), R('0')).approx).toBeNaN();
  });
  test('big exact and over-cap approx', () => {
    const big = powerExact(R('2'), R('1000'));
    expect(big.kind).toBe('rat');
    expect(big.text).toHaveLength(302);
    expect(powerExact(R('2'), R('100000')).text).toHaveLength(30103);
    expect(powerExact(R('3/2'), R('3000')).kind).toBe('rat');
    const huge = powerExact(R('2'), R('1000000'));
    expect(huge.kind).toBe('approx');
    expect(huge.text).toMatch(/^≈ 9\.9006\d+e\+301029$/);
    expect(huge.approx).toBe(Infinity);
    const tiny = powerExact(R('2'), R('-1000000'));
    expect(tiny.kind).toBe('approx');
    expect(tiny.text).toMatch(/^≈ 1\.0100\d+e-301030$/);
    expect(tiny.approx).toBe(0);
    expect(powerExact(R('-3'), R('999999999999999999999')).text.startsWith('≈ -')).toBe(true);
    expect(powerExact(R('999/1000'), R('100000')).kind).toBe('approx');
  });
});

describe('powerExact: rational exponents', () => {
  test('perfect roots are exact', () => {
    expect(powerExact(R('8'), R('2/3')).exact!.toString()).toBe('4');
    expect(powerExact(R('16'), R('1/4')).text).toBe('2');
    expect(powerExact(R('16'), R('3/4')).text).toBe('8');
    expect(powerExact(R('1/4'), R('-1/2')).text).toBe('2');
    expect(powerExact(R('27/8'), R('2/3')).text).toBe('9/4');
    expect(powerExact(R('-8'), R('1/3')).text).toBe('-2');
    expect(powerExact(R('-8'), R('2/3')).text).toBe('4');
    expect(powerExact(R('-27'), R('-1/3')).text).toBe('-1/3');
    expect(powerExact(R('1'), R('5/7')).text).toBe('1');
    expect(powerExact(R('-1'), R('1/3')).text).toBe('-1');
    expect(powerExact(R('4'), R('3/2')).text).toBe('8');
    expect(powerExact(R('0.25'), R('1/2')).text).toBe('1/2');
  });
  test('simplified radicals', () => {
    const r = powerExact(R('12'), R('1/2'));
    expect(r.kind).toBe('radical');
    expect(r.text).toBe('2·√3');
    expect(r.exact).toBeUndefined();
    expect(r.approx).toBeCloseTo(3.4641016151, 9);
    expect(powerExact(R('72'), R('1/2')).text).toBe('6·√2');
    expect(powerExact(R('50'), R('1/2')).text).toBe('5·√2');
    expect(powerExact(R('2'), R('1/2')).text).toBe('√2');
    expect(powerExact(R('10'), R('1/2')).text).toBe('√10');
    expect(powerExact(R('24'), R('1/3')).text).toBe('2·∛3');
    expect(powerExact(R('2'), R('2/3')).text).toBe('∛4');
    expect(powerExact(R('2'), R('4/3')).text).toBe('2·∛2');
    expect(powerExact(R('4'), R('1/4')).text).toBe('√2');
    expect(powerExact(R('9'), R('1/4')).text).toBe('√3');
    expect(powerExact(R('2'), R('1/5')).text).toBe('⁵√2');
    expect(powerExact(R('2'), R('1/4')).text).toBe('∜2');
    expect(powerExact(R('-24'), R('1/3')).text).toBe('-2·∛3');
    expect(powerExact(R('-2'), R('3/3')).text).toBe('-2');
  });
  test('denominators are rationalised', () => {
    expect(powerExact(R('1/2'), R('1/2')).text).toBe('√2/2');
    expect(powerExact(R('3'), R('-1/2')).text).toBe('√3/3');
    expect(powerExact(R('2'), R('-1/3')).text).toBe('∛4/2');
    expect(powerExact(R('3/4'), R('1/2')).text).toBe('√3/2');
    expect(powerExact(R('5/9'), R('1/2')).text).toBe('√5/3');
    expect(powerExact(R('1/10'), R('1/2')).text).toBe('√(10)/10');
  });
  test('even roots of negatives are undefined', () => {
    expect(powerExact(R('-4'), R('1/2')).kind).toBe('undefined');
    expect(powerExact(R('-16'), R('3/4')).kind).toBe('undefined');
    expect(powerExact(R('-4'), R('1/2')).text).toBe('undefined');
  });
  test('radicals agree numerically with Math.pow', () => {
    const bases = ['2', '3', '5', '6', '12', '18', '1/2', '2/3', '50', '72', '100', '0.01', '1000', '7/12'];
    const exps = ['1/2', '1/3', '2/3', '3/2', '-1/2', '-1/3', '5/4', '7/6', '-3/4', '5/2', '1/6'];
    for (const b of bases) {
      for (const e of exps) {
        const r = powerExact(R(b), R(e));
        const want = Math.pow(R(b).toNumber(), R(e).toNumber());
        expect(['rat', 'radical']).toContain(r.kind);
        expect(Math.abs(r.approx - want) / want).toBeLessThan(1e-9);
      }
    }
  });
  test('uncapped factoring falls back to approx', () => {
    const r = powerExact(Rat.of(10n ** 25n + 1n), R('1/2'));
    expect(r.kind).toBe('approx');
    expect(r.approx).toBeCloseTo(3.1622776601683795e12, -2);
    expect(powerExact(R('2'), R('1/1000001')).kind).toBe('radical');
  });
});

describe('lawsOfExponents', () => {
  test('textbook simplifications', () => {
    expect(laws('(x^3*x^-5)^2 / x^4')).toBe('1/x^8');
    expect(laws('(2a^2b)^3')).toBe('8a^6b^3');
    expect(laws('x^(1/2)*x^(3/2)')).toBe('x^2');
    expect(laws('x^5/x^2')).toBe('x^3');
    expect(laws('(x^2)^3')).toBe('x^6');
    expect(laws('x^0')).toBe('1');
    expect(laws('2^-3')).toBe('1/8');
    expect(laws('x^-1')).toBe('1/x');
    expect(laws('4x^-2')).toBe('4/x^2');
    expect(laws('x/x')).toBe('1');
    expect(laws('2x*3x')).toBe('6x^2');
    expect(laws('a^2*b^3/(a*b)')).toBe('ab^2');
    expect(laws('x/(y/z)')).toBe('xz/y');
    expect(laws('(x^2)^(1/2)')).toBe('x');
    expect(laws('(4x^2)^(1/2)')).toBe('2x');
    expect(laws('(x^2y^4)^(1/2)')).toBe('xy^2');
    expect(laws('(8x^3)^(1/3)')).toBe('2x');
    expect(laws('(-2x)^2')).toBe('4x^2');
    expect(laws('(-8)^(1/3)')).toBe('-2');
    expect(laws('x^(-1/2)')).toBe('1/x^(1/2)');
    expect(laws('(2^3)^2')).toBe('64');
    expect(laws('x×x')).toBe('x^2');
    expect(laws('(a^2 b)^3 / (a b^2)')).toBe('a^5b');
  });
  test('precedence rules', () => {
    expect(laws('x^1/2')).toBe('x/2');
    expect(laws('-x^2')).toBe('-x^2');
    expect(laws('2a^2b')).toBe('2a^2b');
    expect(laws('3/4x')).toBe('3x/4');
    expect(laws('2/3^2')).toBe('2/9');
    expect(laws('x/2y')).toBe('x/(2y)');
    expect(laws('3x^2/6x')).toBe('x/2');
    expect(laws('2.5x*2')).toBe('5x');
    expect(laws('2(3)')).toBe('6');
    expect(laws('(x)(y)')).toBe('xy');
    expect(laws('x^2y')).toBe('x^2y');
    expect(laws('  x ^ 2 ')).toBe('x^2');
  });
  test('law steps', () => {
    expect(lawNames('(x^3*x^-5)^2 / x^4')).toEqual(['product', 'power-of-power', 'quotient', 'negative']);
    const s = lawsOfExponents('(x^3*x^-5)^2 / x^4')!.steps;
    expect(s[0]).toEqual({ law: 'product', from: 'x^3·x^-5', to: 'x^-2' });
    expect(s[1]).toEqual({ law: 'power-of-power', from: '(x^-2)^2', to: 'x^-4' });
    expect(s[2]).toEqual({ law: 'quotient', from: 'x^-4/x^4', to: 'x^-8' });
    expect(s[3]).toEqual({ law: 'negative', from: 'x^-8', to: '1/x^8' });
    const p = lawsOfExponents('(2a^2b)^3')!.steps;
    expect(p[0]).toEqual({ law: 'power-of-product', from: '(2a^2b)^3', to: '2^3·(a^2)^3·b^3' });
    expect(p.map((x) => x.law)).toContain('power-of-power');
    expect(lawNames('x^0')).toEqual(['zero']);
    expect(lawNames('x/x')).toEqual(['quotient', 'zero']);
    expect(lawNames('x^(1/2)*x^(1/4)')).toEqual(['product', 'rational']);
    expect(lawsOfExponents('x^(1/2)*x^(1/4)')!.result).toBe('x^(3/4)');
    expect(lawsOfExponents('x^(1/2)')!.steps[0]).toEqual({ law: 'rational', from: 'x^(1/2)', to: '√x' });
    expect(lawsOfExponents('x')!.steps).toEqual([]);
  });
  test('rejects what it cannot do', () => {
    for (const bad of [
      '', '   ', 'x+1', 'x-1', 'x^y', 'x^2^3', '1/0', 'x/0', '(x', 'x)', ')', '(2x)^(1/2)', '0^0', 'x^1000000', 'x^(1/0)',
      'x(y+1)', '2*', '*x', 'x/', 'x^', 'x^(', 'x^(1', '2x2', 'x²', 'x^.5', '.5x', 'x**2', '(-4)^(1/2)',
    ]) expect(lawsOfExponents(bad)).toBeNull();
    expect(lawsOfExponents('(2^999)^999')).toBeNull();
    expect(lawsOfExponents('x'.repeat(201))).toBeNull();
    expect(lawsOfExponents('('.repeat(25) + 'x' + ')'.repeat(25))).toBeNull();
  });
  test('stays fast on abusive input', () => {
    const t0 = Date.now();
    expect(lawsOfExponents('((((2^99)^99)^99)^99)^99')).toBeNull();
    expect(lawsOfExponents('((x^999)^999)^999')).not.toBeNull();
    expect(Date.now() - t0).toBeLessThan(500);
  });
});

describe('logarithms', () => {
  test('exact results', () => {
    expect(logExact(R('1024'), R('2')).exact!.toString()).toBe('10');
    expect(logExact(R('8'), R('2')).text).toBe('3');
    expect(logExact(R('2'), R('4')).text).toBe('1/2');
    expect(logExact(R('0.01'), R('10')).text).toBe('-2');
    expect(logExact(R('8'), R('1/2')).text).toBe('-3');
    expect(logExact(R('1/8'), R('4')).text).toBe('-3/2');
    expect(logExact(R('27/8'), R('3/2')).text).toBe('3');
    expect(logExact(R('2'), R('8')).text).toBe('1/3');
    expect(logExact(R('6'), R('36')).text).toBe('1/2');
    expect(logExact(R('100'), R('10')).kind).toBe('rat');
    expect(logExact(R('5'), R('5')).text).toBe('1');
    expect(logExact(R('1'), R('7')).text).toBe('0');
    expect(logExact(R('1/9'), R('1/3')).text).toBe('2');
    expect(logExact(R('64'), R('4')).text).toBe('3');
    expect(logExact(R('1024'), R('2')).approx).toBe(10);
    expect(logExact(R('8'), R('2')).steps).toEqual(['8 = 2^3', '2 = 2^1', 'log_2(8) = 3 / 1 = 3']);
  });
  test('irrational results are approximations', () => {
    const r = logExact(R('3'), R('2'));
    expect(r.kind).toBe('approx');
    expect(r.exact).toBeUndefined();
    expect(r.text).toBe('≈ 1.584962501');
    expect(r.approx).toBeCloseTo(1.5849625007, 9);
    expect(logExact(R('10'), R('2')).approx).toBeCloseTo(3.3219280949, 9);
    expect(logExact(R('2'), R('3')).kind).toBe('approx');
    expect(logExact(R('6'), R('12')).kind).toBe('approx');
    expect(logExact(R('2'), R('10')).approx).toBeCloseTo(0.30103, 5);
    expect(logExact(R('8'), R('9')).kind).toBe('approx');
  });
  test('undefined inputs', () => {
    expect(logExact(R('0'), R('2')).kind).toBe('undefined');
    expect(logExact(R('-4'), R('2')).kind).toBe('undefined');
    expect(logExact(R('4'), R('0')).kind).toBe('undefined');
    expect(logExact(R('4'), R('-2')).kind).toBe('undefined');
    expect(logExact(R('4'), R('1')).kind).toBe('undefined');
    expect(logExact(R('4'), R('1')).approx).toBeNaN();
  });
  test('huge numbers', () => {
    const t0 = Date.now();
    expect(logExact(Rat.of(10n ** 1000n), R('10')).text).toBe('1000');
    expect(logExact(Rat.of(2n ** 3000n), R('2')).text).toBe('3000');
    expect(logExact(Rat.of(10n ** 1000n + 1n), R('10')).kind).toBe('approx');
    expect(logExact(Rat.of(1, 10n ** 1000n), R('10')).approx).toBeCloseTo(-1000, 6);
    expect(logExact(Rat.of(3n ** 2000n), Rat.of(3n ** 1000n)).kind).toBe('rat');
    expect(Date.now() - t0).toBeLessThan(1000);
  });
  test('integer powers always give exact logs', () => {
    for (const b of [2, 3, 5, 10, 12]) {
      for (let k = -6; k <= 12; k++) {
        const v = Rat.of(b).pow(k);
        expect(logExact(v, Rat.of(b)).exact!.toString()).toBe(String(k));
      }
    }
  });
  test('change of base and exponential equations', () => {
    const c = changeOfBase(R('8'), R('2'))!;
    expect(c.approx).toBeCloseTo(3, 12);
    expect(c.steps[0]).toBe('log_2(8) = ln(8) / ln(2)');
    expect(changeOfBase(R('0'), R('2'))).toBeNull();
    expect(changeOfBase(R('2'), R('1'))).toBeNull();
    expect(solveExponential(R('2'), R('8')).text).toBe('3');
    expect(solveExponential(R('2'), R('8')).steps[0]).toBe('2^x = 8');
    expect(solveExponential(R('2'), R('10')).kind).toBe('approx');
    expect(solveExponential(R('2'), R('10')).approx).toBeCloseTo(3.32193, 5);
    expect(solveExponential(R('1/2'), R('4')).text).toBe('-2');
    expect(solveExponential(R('2'), R('-1')).kind).toBe('undefined');
    expect(solveExponential(R('2'), R('0')).text).toBe('no solution');
    expect(solveExponential(R('-2'), R('4')).kind).toBe('undefined');
    expect(solveExponential(R('1'), R('1')).text).toBe('every x');
    expect(solveExponential(R('1'), R('5')).text).toBe('no solution');
    expect(solveExponential(R('4'), R('1/2')).text).toBe('-1/2');
  });
});

describe('growth and decay', () => {
  test('percentToRate', () => {
    expect(percentToRate('5%')!.toString()).toBe('1/20');
    expect(percentToRate(' 5.25 ')!.toString()).toBe('21/400');
    expect(percentToRate('-2%')!.toString()).toBe('-1/50');
    expect(percentToRate('abc')).toBeNull();
    expect(percentToRate('')).toBeNull();
  });
  test('compound interest', () => {
    const a = compound({ principal: R('1000'), rate: R('0.05'), n: 1, years: 10 })!;
    expect(a.value).toBe(1628.89);
    expect(a.interest).toBe(628.89);
    expect(a.exact!.eq(R('1000').mul(R('1.05').pow(10)))).toBe(true);
    expect(a.growthFactor).toBeCloseTo(1.628894627, 8);
    expect(compound({ principal: R('1000'), rate: R('0.05'), n: 12, years: 10 })!.value).toBe(1647.01);
    expect(compound({ principal: R('1000'), rate: R('0.05'), n: 'continuous', years: 10 })!.value).toBe(1648.72);
    expect(compound({ principal: R('1000'), rate: R('0.05'), n: 4, years: 0 })!.value).toBe(1000);
    expect(compound({ principal: R('1000'), rate: R('0.05'), n: 2, years: 2.5 })!.exact).not.toBeNull();
    expect(compound({ principal: R('1000'), rate: R('0.05'), n: 12, years: 30 })!.value).toBe(4467.74);
  });
  test('compound approx path and guards', () => {
    const big = compound({ principal: R('1000'), rate: R('0.05'), n: 365, years: 30 })!;
    expect(big.exact).toBeNull();
    expect(big.value).toBeCloseTo(1000 * Math.pow(1 + 0.05 / 365, 365 * 30), 1);
    const frac = compound({ principal: R('100'), rate: R('0.1'), n: 1, years: 0.5 })!;
    expect(frac.exact).toBeNull();
    expect(frac.value).toBe(104.88);
    expect(compound({ principal: R('1000'), rate: R('0.05'), n: 0, years: 1 })).toBeNull();
    expect(compound({ principal: R('1000'), rate: R('0.05'), n: 1.5, years: 1 })).toBeNull();
    expect(compound({ principal: R('1000'), rate: R('0.05'), n: 12, years: -1 })).toBeNull();
    expect(compound({ principal: R('1000'), rate: R('0.05'), n: 12, years: 5000 })).toBeNull();
    expect(compound({ principal: R('1000'), rate: R('0.05'), n: 12, years: NaN })).toBeNull();
    expect(compound({ principal: R('1000'), rate: R('-12'), n: 12, years: 1 })).toBeNull();
    expect(compound({ principal: R('1000'), rate: R('-0.05'), n: 1, years: 2 })!.value).toBe(902.5);
  });
  test('time to reach a target', () => {
    const t = solveForTime({ principal: R('1000'), rate: R('0.07'), target: R('2000'), n: 1 })!;
    expect(t.years).toBe(10.2448);
    expect(t.exact).toBeNull();
    const ex = solveForTime({ principal: R('1'), rate: R('1'), target: R('2'), n: 1 })!;
    expect(ex.years).toBe(1);
    expect(ex.exact!.toString()).toBe('1');
    expect(solveForTime({ principal: R('1'), rate: R('1'), target: R('9/4'), n: 2 })!.exact!.toString()).toBe('1');
    expect(solveForTime({ principal: R('1'), rate: R('1'), target: R('27/8'), n: 2 })!.exact!.toString()).toBe('3/2');
    expect(solveForTime({ principal: R('1000'), rate: R('0.05'), target: R('2000'), n: 12 })!.years).toBeCloseTo(13.8918, 3);
    expect(solveForTime({ principal: R('1'), rate: R('0.1'), target: R('2'), n: 'continuous' })!.years).toBeCloseTo(6.9315, 4);
    expect(solveForTime({ principal: R('1000'), rate: R('-0.05'), target: R('500'), n: 1 })!.years).toBeCloseTo(13.5134, 3);
    expect(solveForTime({ principal: R('1000'), rate: R('0.05'), target: R('500'), n: 1 })).toBeNull();
    expect(solveForTime({ principal: R('1000'), rate: R('0'), target: R('2000'), n: 1 })).toBeNull();
    expect(solveForTime({ principal: R('0'), rate: R('0.05'), target: R('2000'), n: 1 })).toBeNull();
    expect(solveForTime({ principal: R('10'), rate: R('0.05'), target: R('-5'), n: 1 })).toBeNull();
    expect(solveForTime({ principal: R('10'), rate: R('0.05'), target: R('20'), n: 0 })).toBeNull();
  });
  test('half-life', () => {
    const h = halfLife({ amount0: R('80'), amountT: R('20'), t: R('10') })!;
    expect(h.exact!.toString()).toBe('5');
    expect(h.halfLife).toBe(5);
    const g = halfLife({ amount0: R('100'), amountT: R('60'), t: R('3') })!;
    expect(g.exact).toBeNull();
    expect(g.halfLife).toBeCloseTo(4.0708, 3);
    expect(g.decayConstant).toBeCloseTo(Math.log(100 / 60) / 3, 12);
    expect(halfLife({ amount0: R('80'), amountT: R('40'), t: R('5730') })!.halfLife).toBe(5730);
    expect(halfLife({ amount0: R('20'), amountT: R('80'), t: R('10') })).toBeNull();
    expect(halfLife({ amount0: R('20'), amountT: R('20'), t: R('10') })).toBeNull();
    expect(halfLife({ amount0: R('20'), amountT: R('0'), t: R('10') })).toBeNull();
    expect(halfLife({ amount0: R('20'), amountT: R('5'), t: R('0') })).toBeNull();
  });
  test('decay', () => {
    const d = decay(R('100'), R('5'), R('10'))!;
    expect(d.exact!.toString()).toBe('25');
    expect(d.amount).toBe(25);
    expect(d.halfLives).toBe(2);
    expect(d.fractionRemaining).toBe(0.25);
    const e = decay(R('100'), R('5'), R('7'))!;
    expect(e.exact).toBeNull();
    expect(e.amount).toBeCloseTo(37.8929, 3);
    expect(decay(R('100'), R('5'), R('0'))!.exact!.toString()).toBe('100');
    expect(decay(R('1'), R('1/2'), R('3/2'))!.exact!.toString()).toBe('1/8');
    expect(decay(R('100'), R('0'), R('1'))).toBeNull();
    expect(decay(R('100'), R('5'), R('-1'))).toBeNull();
    expect(decay(R('-1'), R('5'), R('1'))).toBeNull();
    expect(decay(R('100'), R('1'), R('100000'))!.exact).toBeNull();
  });
  test('doubling time and rule of 72', () => {
    const d = doublingTime(R('0.07'))!;
    expect(d.years).toBe(10.2448);
    expect(d.rule72).toBe(10.2857);
    expect(d.rule70).toBe(10);
    expect(d.rule72ErrorPercent).toBe(0.4);
    expect(doublingTime(R('1'))!.years).toBe(1);
    expect(doublingTime(R('0.72'))!.rule72).toBe(1);
    expect(doublingTime(R('0'))).toBeNull();
    expect(doublingTime(R('-0.1'))).toBeNull();
  });
  test('growth rate', () => {
    const g = growthRate({ start: R('100'), end: R('121'), years: 2 })!;
    expect(g.exact!.toString()).toBe('1/10');
    expect(g.percent).toBe(10);
    expect(g.rate).toBeCloseTo(0.1, 12);
    expect(growthRate({ start: R('100'), end: R('200'), years: 1 })!.exact!.toString()).toBe('1');
    const h = growthRate({ start: R('100'), end: R('150'), years: 3 })!;
    expect(h.exact).toBeNull();
    expect(h.percent).toBe(14.4714);
    expect(growthRate({ start: R('100'), end: R('50'), years: 1 })!.exact!.toString()).toBe('-1/2');
    expect(growthRate({ start: R('0'), end: R('50'), years: 1 })).toBeNull();
    expect(growthRate({ start: R('10'), end: R('0'), years: 1 })).toBeNull();
    expect(growthRate({ start: R('10'), end: R('20'), years: 0 })).toBeNull();
  });
});
