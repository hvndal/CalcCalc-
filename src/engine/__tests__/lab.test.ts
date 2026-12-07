import { Rat } from '../rat';
import {
  parsePoly, derivative, antiderivative, evalPoly, definiteIntegral, tangentLine, formatPoly,
  piDigits, eDigits, sqrtDigits, continuedFraction, primeFactors, modPow, modInv,
  matMul, matAdd, transpose, det, inverse, rank,
} from '../lab';

const R = (s: string) => Rat.of(s);
const M = (rows: string[][]) => rows.map((r) => r.map(R));
const show = (m: Rat[][]) => m.map((r) => r.map(String));

describe('polynomials', () => {
  test('parsing forms', () => {
    const co = (s: string) => parsePoly(s)!.coeffs.map(String);
    expect(co('3x^2 - x/2 + 5')).toEqual(['5', '-1/2', '3']);
    expect(co('x^3')).toEqual(['0', '0', '0', '1']);
    expect(co('-x')).toEqual(['0', '-1']);
    expect(co('(1/2)x^2')).toEqual(['0', '0', '1/2']);
    expect(co('2x² + 1')).toEqual(['1', '0', '2']);
    expect(co('x³ − 2x² + x')).toEqual(['0', '1', '-2', '1']);
    expect(co('0.5x + 1.25')).toEqual(['5/4', '1/2']);
    expect(co('3/4x')).toEqual(['0', '3/4']);
    expect(co('2x/3')).toEqual(['0', '2/3']);
    expect(co('(-1/2)x')).toEqual(['0', '-1/2']);
    expect(co('x + x + 3x')).toEqual(['0', '5']);
    expect(co('2*x^2')).toEqual(['0', '0', '2']);
    expect(co('  7  ')).toEqual(['7']);
    expect(co('x - x')).toEqual([]);
    expect(co('--x')).toEqual(['0', '1']);
    expect(co('x^(2)')).toEqual(['0', '0', '1']);
  });
  test('rejections', () => {
    for (const bad of ['', '   ', '2y', 'x^y', '3x^', 'x^-1', '1/0', 'x/0', '+', '2x +', 'sin(x)', '2x 3x', '(x+1)', '2^x', 'x^²⁻', 'x*']) {
      expect([bad, parsePoly(bad)]).toEqual([bad, null]);
    }
  });
  test('calculus is exact', () => {
    const p = parsePoly('3x^2 - x/2 + 5')!;
    expect(formatPoly(derivative(p))).toBe('6x − 1/2');
    expect(formatPoly(antiderivative(parsePoly('3x^2 + 2x')!))).toBe('x³ + x²');
    expect(formatPoly(antiderivative(p))).toBe('x³ − x²/4 + 5x');
    expect(derivative(parsePoly('7')!).coeffs).toEqual([]);
    expect(antiderivative({ coeffs: [] }).coeffs).toEqual([]);
    expect(definiteIntegral(parsePoly('x^2')!, R('0'), R('3')).toString()).toBe('9');
    expect(definiteIntegral(parsePoly('2x')!, R('1'), R('3')).toString()).toBe('8');
    expect(definiteIntegral(parsePoly('x')!, R('3'), R('1')).toString()).toBe('-4');
    expect(evalPoly(p, R('2')).toString()).toBe('16'); // 12 - 1 + 5
    expect(evalPoly({ coeffs: [] }, R('9')).toString()).toBe('0');
    const t = tangentLine(parsePoly('x^2')!, R('3'));
    expect([t.slope.toString(), t.intercept.toString()]).toEqual(['6', '-9']);
    const t2 = tangentLine(parsePoly('x^3 - x')!, R('1/2'));
    expect([t2.slope.toString(), t2.intercept.toString()]).toEqual(['-1/4', '-1/4']);
  });
  test('formatPoly', () => {
    expect(formatPoly(parsePoly('3x^2 - x/2 + 5')!)).toBe('3x² − x/2 + 5');
    expect(formatPoly(parsePoly('-x^2 + x')!)).toBe('−x² + x');
    expect(formatPoly(parsePoly('0')!)).toBe('0');
    expect(formatPoly(parsePoly('x^12')!)).toBe('x¹²');
    expect(formatPoly(parsePoly('x^3 - 3x/2')!, { superscripts: false })).toBe('x^3 − 3x/2');
    expect(formatPoly(parsePoly('(3/2)x^2')!)).toBe('3x²/2');
    expect(formatPoly(parsePoly('-1/2')!)).toBe('−1/2');
  });
});

describe('digits', () => {
  const PI100 = '3.1415926535897932384626433832795028841971693993751058209749445923078164062862089986280348253421170679';
  test('pi', () => {
    expect(piDigits(30)).toBe('3.141592653589793238462643383279');
    expect(piDigits(100)).toBe(PI100);
    expect(piDigits(0)).toBe('3');
    expect(piDigits(1)).toBe('3.1'); // truncated, not rounded (3.14...)
    expect(piDigits(3)).toBe('3.141'); // 3.1415... would round to 3.142
    expect(piDigits(5000).length).toBe(5002);
    expect(piDigits(5000).startsWith(PI100)).toBe(true);
    expect(() => piDigits(5001)).toThrow(RangeError);
    expect(() => piDigits(-1)).toThrow(RangeError);
  });
  test('e and sqrt', () => {
    expect(eDigits(50)).toBe('2.71828182845904523536028747135266249775724709369995');
    expect(eDigits(0)).toBe('2');
    expect(sqrtDigits(2n, 30)).toBe('1.414213562373095048801688724209');
    expect(sqrtDigits(R('1/4'), 3)).toBe('0.500');
    expect(sqrtDigits(144n, 0)).toBe('12');
    expect(sqrtDigits(0n, 2)).toBe('0.00');
    expect(sqrtDigits(R('1/100'), 4)).toBe('0.1000');
    expect(() => sqrtDigits(-1n, 2)).toThrow(RangeError);
  });
  test('continued fractions', () => {
    expect(continuedFraction(R('355/113')).map(String)).toEqual(['3', '7', '16']);
    expect(continuedFraction(R('-7/3')).map(String)).toEqual(['-3', '1', '2']);
    expect(continuedFraction(R('5')).map(String)).toEqual(['5']);
    expect(continuedFraction(R('1393/985'), 2).map(String)).toEqual(['1', '2']);
  });
});

describe('number theory', () => {
  test('primeFactors', () => {
    expect(primeFactors(360n)).toEqual([{ p: 2n, e: 3 }, { p: 3n, e: 2 }, { p: 5n, e: 1 }]);
    expect(primeFactors(2n)).toEqual([{ p: 2n, e: 1 }]);
    expect(primeFactors(97n)).toEqual([{ p: 97n, e: 1 }]);
    expect(primeFactors(600851475143n).map((f) => f.p)).toEqual([71n, 839n, 1471n, 6857n]);
    expect(() => primeFactors(1n)).toThrow(RangeError);
    expect(primeFactors(2n ** 61n - 1n)).toEqual([{ p: 2n ** 61n - 1n, e: 1 }]);
    expect(primeFactors(10n ** 18n)).toEqual([{ p: 2n, e: 18 }, { p: 5n, e: 18 }]);
    expect(primeFactors(1000003n ** 2n)).toEqual([{ p: 1000003n, e: 2 }]);
  });
  test('semiprimes of two ~30-bit primes are fast', () => {
    const p = 1073741789n, q = 1073741827n; // both just under/over 2^30
    const t = Date.now();
    expect(primeFactors(p * q)).toEqual([{ p, e: 1 }, { p: q, e: 1 }]);
    const p2 = 999999937n, q2 = 1000000007n;
    expect(primeFactors(p2 * q2)).toEqual([{ p: p2, e: 1 }, { p: q2, e: 1 }]);
    expect(Date.now() - t).toBeLessThan(2000);
  });
  test('product of the factors rebuilds n (random-ish)', () => {
    for (const n of [123456789012345n, 9999999967n * 3n, 2n ** 64n + 1n, 600851475143n * 6857n]) {
      const rebuilt = primeFactors(n).reduce((a, f) => a * f.p ** BigInt(f.e), 1n);
      expect(rebuilt).toBe(n);
    }
  });
  test('modPow / modInv', () => {
    expect(modPow(4n, 13n, 497n)).toBe(445n);
    expect(modPow(2n, 0n, 7n)).toBe(1n);
    expect(modPow(5n, 3n, 1n)).toBe(0n);
    expect(modPow(-2n, 3n, 7n)).toBe(6n); // -8 mod 7
    expect(modPow(3n, -1n, 11n)).toBe(4n);
    expect(modPow(2n, 10n ** 30n, 1000000007n)).toBe(modPow(2n, 10n ** 30n % 1000000006n, 1000000007n));
    expect(() => modPow(2n, 3n, 0n)).toThrow(RangeError);
    expect(() => modPow(2n, -1n, 4n)).toThrow(RangeError);
    expect(modInv(3n, 11n)).toBe(4n);
    expect(modInv(2n, 4n)).toBeNull();
    expect(modInv(-3n, 11n)).toBe(7n);
    expect(modInv(5n, 1n)).toBe(0n);
    expect(modInv(5n, 0n)).toBeNull();
  });
});

describe('matrices', () => {
  const A = M([['1', '2'], ['3', '4']]);
  test('det / inverse / rank', () => {
    expect(det(A).toString()).toBe('-2');
    expect(show(inverse(A)!)).toEqual([['-2', '1'], ['3/2', '-1/2']]);
    expect(inverse(M([['1', '2'], ['2', '4']]))).toBeNull();
    expect(det(M([['1', '2'], ['2', '4']])).toString()).toBe('0');
    expect(det(M([['0', '1'], ['1', '0']])).toString()).toBe('-1'); // needs a row swap
    expect(det(M([['5']])).toString()).toBe('5');
    expect(det(M([['2', '0', '1'], ['1', '3', '2'], ['1', '1', '2']])).toString()).toBe('6');
    expect(rank(M([['1', '2', '3'], ['2', '4', '6'], ['1', '0', '1']]))).toBe(2);
    expect(rank(M([['0', '0'], ['0', '0']]))).toBe(0);
    expect(rank(M([['1', '2', '3'], ['4', '5', '6']]))).toBe(2);
  });
  test('6x6 works (Hilbert matrix is invertible, A·A⁻¹ = I)', () => {
    const H = Array.from({ length: 6 }, (_, i) => Array.from({ length: 6 }, (_, j) => Rat.of(1, i + j + 1)));
    expect(det(H).toString()).toBe('1/186313420339200000');
    const inv = inverse(H)!;
    const I = matMul(H, inv);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) expect(I[i][j].toString()).toBe(i === j ? '1' : '0');
  });
  test('mul / add / transpose', () => {
    expect(show(matMul(A, A))).toEqual([['7', '10'], ['15', '22']]);
    expect(show(matMul(M([['1', '2', '3']]), M([['1'], ['1'], ['1']])))).toEqual([['6']]);
    expect(show(matAdd(A, A))).toEqual([['2', '4'], ['6', '8']]);
    expect(show(transpose(M([['1', '2', '3'], ['4', '5', '6']])))).toEqual([['1', '4'], ['2', '5'], ['3', '6']]);
  });
  test('dimension checks throw RangeError', () => {
    expect(() => matMul(M([['1', '2']]), M([['1', '2']]))).toThrow(RangeError);
    expect(() => matAdd(A, M([['1']]))).toThrow(RangeError);
    expect(() => det(M([['1', '2']]))).toThrow(RangeError);
    expect(() => inverse(M([['1', '2', '3']]))).toThrow(RangeError);
    expect(() => det([])).toThrow(RangeError);
    expect(() => det([[R('1')], [R('1'), R('2')]])).toThrow(RangeError);
    const big = Array.from({ length: 7 }, () => Array.from({ length: 7 }, () => R('1')));
    expect(() => det(big)).toThrow(RangeError);
    expect(() => transpose(big)).toThrow(RangeError);
  });
});
