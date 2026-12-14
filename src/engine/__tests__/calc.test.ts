import { Rat } from '../rat';
import { calculate } from '../parse';
import { resolveNumberSyntax, EN } from '../numberSyntax';
import { formatValue } from '../format';
import type { CalcOptions } from '../parse';
import type { Value } from '../value';

const val = (s: string, o?: CalcOptions): Value => {
  const r = calculate(s, o);
  if (!r.ok) throw new Error(`${s}: ${r.code}`);
  return r.value;
};
const rat = (s: string, o?: CalcOptions) => {
  const v = val(s, o);
  if (v.kind !== 'rat') throw new Error(`${s}: not rat (${v.kind})`);
  return v.r.toString();
};
const code = (s: string, o?: CalcOptions) => { const r = calculate(s, o); return r.ok ? 'ok' : r.code; };
const num = (s: string, o?: CalcOptions) => { const v = val(s, o); return v.kind === 'rat' ? v.r.toNumber() : v.kind === 'approx' ? v.x : NaN; };

describe('calculator: precedence and associativity', () => {
  test.each([
    ['2^3^2', '512'], ['(2^3)^2', '64'], ['10-4-3', '3'], ['100/10/5', '2'], ['2-3+4', '3'], ['8/2*4', '16'],
    ['-2^2', '-4'], ['(-2)^2', '4'], ['2^-2', '1/4'], ['2^-1^2', '1/2'], ['--3', '3'], ['3--3', '6'], ['2*-3', '-6'], ['+5', '5'],
    ['-3!', '-6'], ['2^3!', '64'], ['-7 mod 3', '2'], ['7 mod -3', '-2'], ['5.5 mod 2', '3/2'], ['mod(-7,3)', '2'], ['2*3 mod 4', '2'],
    ['2+3*4^2', '50'], ['1+2*3-4/2', '5'], ['0^0', '1'], ['0^5', '0'], ['(1/2)^-3', '8'],
  ])('%s = %s', (src, want) => expect(rat(src)).toBe(want));

  test('implicit multiplication', () => {
    expect(rat('2(3+4)')).toBe('14');
    expect(rat('(1+1)(2+2)')).toBe('8');
    expect(rat('3sqrt(4)')).toBe('6');
    expect(rat('2x3')).toBe('6');
    expect(rat('2 × 3 · 2')).toBe('12');
    expect(rat('6/2(1+2)')).toBe('9'); // same precedence as ×, left to right
    expect(val('2sqrt(2)')).toMatchObject({ kind: 'surd', radicand: 2n });
    expect(rat('3 ÷ 4 : 2')).toBe('3/8');
  });
});

describe('calculator: percent', () => {
  test.each([
    ['200+10%-10%', '198'], ['100+50%', '150'], ['200-25%', '150'], ['50%', '1/2'], ['50%*50%', '1/4'], ['50+10%*2', '251/5'],
    ['50+(10%)', '501/10'], ['10%+10%', '11/100'], ['1000*5%', '50'], ['5%%', '1/2000'], ['(50+10)%', '3/5'],
  ])('%s = %s', (src, want) => expect(rat(src)).toBe(want));
});

describe('calculator: numbers, fractions, constants', () => {
  test('unicode and mixed fractions', () => {
    expect(rat('½+⅓')).toBe('5/6');
    expect(rat('2¾')).toBe('11/4');
    expect(rat('1 ½')).toBe('3/2');
    expect(rat('2 3/4*2')).toBe('11/2');
    expect(rat('1 1/2 + 2 1/2')).toBe('4');
    expect(code('1/2 3/4')).toBe('syntax');
    expect(code('1 1/0')).toBe('divByZero');
    expect(rat('1 000/3')).toBe('1000/3'); // numerator with a leading zero is not a mixed number
    expect(rat('2 500/4')).toBe('625'); // 3-digit numerator after a 1-3 digit lead: a space group wins
    expect(rat('2 000/4')).toBe('500');
    expect(rat('12 345/6')).toBe('4115/2');
    expect(rat('1 25/50')).toBe('3/2');
    expect(rat('2 500/4', { syntax: resolveNumberSyntax('fr', 'FR') })).toBe('625');
    expect(rat('1 500/3', { syntax: resolveNumberSyntax('fr', 'FR') })).toBe('500');
  });
  test('leading marks; "e" is Euler\'s number unless digits-e-digits is scientific notation', () => {
    expect(rat('.5+.25')).toBe('3/4');
    expect(rat('1e3')).toBe('1000');
    expect(rat('1E3')).toBe('1000');
    expect(rat('2e10')).toBe('20000000000');
    expect(rat('1.5e3')).toBe('1500');
    expect(rat('2e0')).toBe('2');
    expect(rat('1e3/4')).toBe('250');
    expect(num('2e+3')).toBeCloseTo(2 * Math.E + 3, 12); // signed forms are unchanged: 2·e + 3
    expect(num('2e-3')).toBeCloseTo(2 * Math.E - 3, 12); // 2·e − 3
    expect(num('2e')).toBeCloseTo(2 * Math.E, 12);
    expect(val('2e').kind).toBe('approx');
    // a mixed number: the Unicode fraction slash (U+2044) reads like "/", and an exponent glued to the denominator scales it
    expect(rat('1 1⁄2')).toBe('3/2');
    expect(rat('2 1⁄2')).toBe('5/2');
    expect(rat('1 1/2e3')).toBe('2001/2000'); // 1 + 1/2000, as 1/2e3 is 1/2000
    expect(rat('2 1/2e3')).toBe('4001/2000');
    expect(rat('1 1⁄2e3')).toBe('2001/2000');
    expect(rat('1 1/2E3')).toBe('2001/2000');
    expect(rat('1 1/2e0')).toBe('3/2');
    expect(num('1 1/2e')).toBeCloseTo(1.5 * Math.E, 12); // no digits after e: the e is the constant, as before
    expect(code('1 1/0e3')).toBe('divByZero');
    expect(code('1 1/2e10001')).toBe('overflow');
  });
  test('fraction slash U+2044 is division, like "/" and U+2215', () => {
    expect(rat('1⁄2')).toBe('1/2');
    expect(rat('3⁄4 + 1')).toBe('7/4');
    expect(rat('1∕2')).toBe('1/2');
  });
  test('tiny approximate results are not flushed to 0', () => {
    expect(num('1/2^1000*e') / (2 ** -1000 * Math.E)).toBeCloseTo(1, 12);
  });
  test('constants times parentheses', () => {
    expect(val('2pi(3)')).toMatchObject({ kind: 'pi' });
    expect((val('2pi(3)') as { coef: Rat }).coef.toString()).toBe('6');
    expect(val('π(2)')).toMatchObject({ kind: 'pi' });
    expect(num('2e(3)')).toBeCloseTo(6 * Math.E, 12);
    expect(code('pi(')).toBe('unbalanced');
  });
  test('surd and pi algebra', () => {
    expect(val('sqrt(12)')).toMatchObject({ kind: 'surd', radicand: 3n });
    expect(val('1/sqrt(2)')).toMatchObject({ kind: 'surd', radicand: 2n });
    expect(rat('sqrt(2)^2')).toBe('2');
    expect(rat('sqrt(2)-sqrt(2)')).toBe('0');
    expect(rat('pi-pi')).toBe('0');
    expect(rat('sqrt(2)/sqrt(8)')).toBe('1/2');
    expect(val('sqrt(2)*sqrt(3)').kind).toBe('approx');
    expect(val('pi+1').kind).toBe('approx');
    expect(val('3pi/4')).toMatchObject({ kind: 'pi' });
    expect(val('-pi*2')).toMatchObject({ kind: 'pi' });
    expect(rat('8^(1/2)/sqrt(2)')).toBe('2');
    expect(val('8^(1/2)')).toMatchObject({ kind: 'surd', radicand: 2n });
    expect(rat('4^(3/2)')).toBe('8');
    expect(val('27^(1/3)').kind).toBe('approx');
    expect(rat('cbrt(27)')).toBe('3');
    expect(rat('cbrt(-8/27)')).toBe('-2/3');
  });
  test('rounding and logs', () => {
    expect(rat('round(2.567,2)')).toBe('257/100');
    expect(rat('floor(-0.5)')).toBe('-1');
    expect(rat('ceil(-0.5)')).toBe('0');
    expect(rat('log(0.001)')).toBe('-3');
    expect(val('log(2)').kind).toBe('approx');
    expect(rat('ln(1)')).toBe('0');
    expect(rat('exp(0)')).toBe('1');
    expect(num('exp(1)')).toBeCloseTo(Math.E, 12);
    expect(rat('max(1,5,3)')).toBe('5');
    expect(rat('gcd(12,18,24)')).toBe('6');
    expect(rat('lcm(4,6,10)')).toBe('60');
  });
  test('trigonometry: exact special angles, radians and inverses', () => {
    expect(rat('sin(30)+cos(60)')).toBe('1');
    expect(rat('sin(-30)')).toBe('-1/2');
    expect(rat('sin(210)')).toBe('-1/2');
    expect(val('tan(30)')).toMatchObject({ kind: 'surd', radicand: 3n });
    expect(val('tan(60)')).toMatchObject({ kind: 'surd', radicand: 3n });
    expect(val('sin(45)')).toMatchObject({ kind: 'surd', radicand: 2n });
    expect(rat('cos(180)')).toBe('-1');
    expect(rat('cos(pi)', { angle: 'rad' })).toBe('-1');
    expect(rat('sin(0)', { angle: 'rad' })).toBe('0');
    expect(num('sin(1)', { angle: 'rad' })).toBeCloseTo(0.8414709848, 9);
    expect(rat('asin(1/2)')).toBe('30');
    expect(rat('acos(0)')).toBe('90');
    expect(rat('atan(1)')).toBe('45');
    expect(val('atan(1)', { angle: 'rad' })).toMatchObject({ kind: 'pi' });
    expect(val('asin(sqrt(2)/2)')).toMatchObject({ kind: 'rat' });
    expect(num('sin(360000000.5)')).toBeCloseTo(Math.sin((0.5 * Math.PI) / 180), 12);
    expect(num('atan(2)')).toBeCloseTo(63.4349488229, 9);
  });
});

describe('calculator: errors and abuse', () => {
  test.each([
    ['1/0', 'divByZero'], ['5 mod 0', 'divByZero'], ['0^-1', 'divByZero'], ['tan(90)', 'domain'], ['asin(2)', 'domain'], ['acos(-3)', 'domain'], ['(-1)!', 'domain'], ['0.5!', 'domain'],
    ['ln(-1)', 'domain'], ['(-8)^(1/2)', 'domain'], ['sqrt(-4)', 'domain'], ['√-4', 'domain'], ['gcd(1/2,3)', 'domain'],
    ['1001!', 'overflow'], ['2^10001', 'overflow'], ['1e10001', 'overflow'], ['9^9999^9999', 'overflow'], ['(9^9999)^9999', 'overflow'], ['1000!!', 'overflow'],
    ['1+', 'syntax'], ['3 4', 'syntax'], ['()', 'syntax'], ['*2', 'syntax'], ['2$', 'syntax'], ['sqrt', 'syntax'], ['abs()', 'syntax'], ['mod(1)', 'syntax'], ['foo', 'syntax'],
    ['1)', 'unbalanced'], ['((1)', 'unbalanced'], ['sqrt(4', 'unbalanced'], ['(1+', 'unbalanced'],
    ['bar(1)', 'unknownFunction'], ['   ', 'empty'], [' ', 'empty'],
  ])('%s → %s', (src, want) => expect(code(src)).toBe(want));

  test('syntax errors win over earlier arithmetic errors, and carry a position', () => {
    expect(code('1/0+')).toBe('syntax');
    expect(code('1/0')).toBe('divByZero');
    const r = calculate('2 + $');
    expect(r).toEqual({ ok: false, code: 'syntax', pos: 4 });
  });
  test('nested input never crashes', () => {
    expect(rat('('.repeat(150) + '1' + ')'.repeat(150))).toBe('1');
    expect(code('('.repeat(300) + '1' + ')'.repeat(300))).toBe('syntax');
    expect(code('-'.repeat(1000) + '1')).toBe('syntax');
    expect(code('2^'.repeat(1000) + '2')).toBe('syntax');
    expect(code('sqrt('.repeat(500) + '4' + ')'.repeat(500))).toBe('syntax');
    expect(code('!'.repeat(50))).toBe('syntax');
  });
  test('huge inputs', () => {
    expect(rat('1+'.repeat(4999) + '1')).toBe('5000');
    expect(code('1'.repeat(20000))).toBe('overflow');
    const big = calculate('9'.repeat(3000) + '+1');
    expect(big.ok).toBe(true);
    expect(rat('99999999999999999999*99999999999999999999')).toBe('9999999999999999999800000000000000000001');
    expect(val('sqrt(100000000000000000000000000000000000001)').kind).toBe('approx'); // unfactorable → approx, but returns
    expect(val('sqrt(2^100)').kind).toBe('rat');
    expect(val('99999^10000').kind).toBe('rat'); // integers up to 200k bits stay exact
    expect(code('(99999/99998)^10000')).toBe('overflow'); // true fractions are capped lower (quadratic gcd)
    expect(rat('(7/3)^100*(3/7)^100')).toBe('1');
    expect(code('sqrt(' + '9'.repeat(9000) + ')')).toBe('overflow'); // result beyond the double range
  });
  test('never throws', () => {
    for (const s of ['', '(', ')', '..', ',', ';', '1,,2', '²', '√', '%', '!', 'e^', '1e', 'x', '2^^2', '\u0000', '1 / ( 2 ', 'sin(', 'min(,)']) expect(() => calculate(s)).not.toThrow();
  });
});

describe('number syntax: localized calculation', () => {
  const de = resolveNumberSyntax('de', 'DE'), fr = resolveNumberSyntax('fr', 'FR'), pt = resolveNumberSyntax('pt', 'BR'), inn = resolveNumberSyntax('en', 'IN');
  test('de', () => {
    expect(rat('1.234,5+0,5', { syntax: de })).toBe('1235');
    expect(rat('1.5+1', { syntax: de })).toBe('5/2'); // foreign mark with 1 digit → decimal
    expect(rat('1.234*2', { syntax: de })).toBe('2468');
    expect(rat('0.123*1000', { syntax: de })).toBe('123'); // leading zero: never a group
    expect(rat('gcd(12;18)', { syntax: de })).toBe('6');
    expect(rat('gcd(12; 18)', { syntax: de })).toBe('6');
    expect(rat('3,5×2', { syntax: de })).toBe('7');
    expect(rat('2,5%', { syntax: de })).toBe('1/40');
  });
  test('fr', () => {
    expect(rat('1 234,5*2', { syntax: fr })).toBe('2469');
    expect(rat('1 234,5*2', { syntax: fr })).toBe('2469');
    expect(rat('1 1/2', { syntax: fr })).toBe('3/2');
    expect(rat('1 000/3', { syntax: fr })).toBe('1000/3');
    expect(rat('0,1+0,2', { syntax: fr })).toBe('3/10');
  });
  test('pt-BR', () => {
    expect(rat('1.234.567,25*4', { syntax: pt })).toBe('4938269');
    expect(rat('10,5/0,5', { syntax: pt })).toBe('21');
    expect(rat('sqrt(2,25)', { syntax: pt })).toBe('3/2');
  });
  test('en-IN grouping and en comma rules', () => {
    expect(rat('12,34,567+1', { syntax: inn })).toBe('1234568');
    expect(rat('1,234+1')).toBe('1235');
    expect(rat('1,234,567')).toBe('1234567');
    expect(rat('max(1,100)')).toBe('100'); // commas inside call parens separate
    expect(rat('gcd(12,18)')).toBe('6');
    expect(rat('1,5+1')).toBe('5/2'); // outside a call a comma that is not a 3-digit group is a decimal mark
    expect(rat('mod(10,300)')).toBe('10');
    expect(rat('7 mod(3)')).toBe('1');
    expect(rat('min((1,5),3)')).toBe('3/2');
    expect(rat('max(1;100)')).toBe('100');
    expect(rat('2 000+1')).toBe('2001');
    expect(rat('1 000')).toBe('1000');
    expect(rat("1'000")).toBe('1000');
  });
  test('native digits', () => {
    expect(rat('١٢+٣')).toBe('15');
    expect(rat('१२,३४,५६७', { syntax: resolveNumberSyntax('hi', 'IN', { nativeDigits: true }) })).toBe('1234567');
    expect(rat('٣٫٥*٢')).toBe('7');
    expect(rat('٣٫٥*٢', { syntax: resolveNumberSyntax('ar', 'EG', { nativeDigits: true }) })).toBe('7');
  });
  test('results round-trip through plain text', () => {
    for (const src of ['7/12', '-5/4', 'sqrt(8)', '1/sqrt(2)', '3pi/4', '-pi', '1234567', '-3sqrt(2)/2']) {
      const v = val(src);
      const back = val(formatValue(v, EN).plain);
      expect(formatValue(back, EN, { maxDecimals: 20 })).toEqual(formatValue(v, EN, { maxDecimals: 20 }));
    }
    expect(Rat.of('1/2').toString()).toBe('1/2');
  });
});
