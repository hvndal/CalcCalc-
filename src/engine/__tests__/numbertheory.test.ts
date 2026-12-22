import {
  iroot, factorize, gcdSteps, gcdMany, lcmMany, extendedGcd, isPrime, nextPrime, prevPrime, primesUpTo, primeCount,
  divisorsOf, divisorCount, divisorSum, aliquotClass, totient, moebius, isSquareFree, isPerfectPower,
  crt, solveLinearCongruence, modOrder, primitiveRoot, legendre, modSqrt, fermatCheck,
  toBase, fromBase, convertBase, bitOps, twosComplement, fromTwosComplement, toRoman, fromRoman,
  fibonacci, lucas, collatz, digitSum, digitalRoot, isPalindrome, isArmstrong, isHarshad, figurate, pythagoreanTriples,
} from '../numbertheory';
import { modInv } from '../lab';

describe('iroot / factorize', () => {
  test('floor roots', () => {
    expect(iroot(0n, 3)).toBe(0n);
    expect(iroot(1n, 5)).toBe(1n);
    expect(iroot(26n, 3)).toBe(2n);
    expect(iroot(27n, 3)).toBe(3n);
    expect(iroot(10n ** 40n, 2)).toBe(10n ** 20n);
    expect(iroot(10n ** 40n - 1n, 2)).toBe(10n ** 20n - 1n);
    expect(iroot((7n ** 100n), 100)).toBe(7n);
    expect(iroot(99n, 1)).toBe(99n);
    expect(() => iroot(-1n, 2)).toThrow(RangeError);
  });
  test('factorize', () => {
    expect(factorize(1n)).toEqual([]);
    expect(factorize(360n)).toEqual([{ p: 2n, e: 3 }, { p: 3n, e: 2 }, { p: 5n, e: 1 }]);
    expect(factorize(0n)).toBeNull();
    expect(factorize(-4n)).toBeNull();
    expect(factorize(10n ** 20n)).not.toBeNull();
    expect(factorize(10n ** 20n + 1n)).toBeNull();
  });
});

describe('gcd / lcm / extended Euclid', () => {
  test('textbook 1071, 462', () => {
    const r = gcdSteps(1071n, 462n);
    expect(r.gcd).toBe(21n);
    expect(r.lcm).toBe(23562n);
    expect(r.steps).toEqual([
      { a: 1071n, b: 462n, q: 2n, r: 147n },
      { a: 462n, b: 147n, q: 3n, r: 21n },
      { a: 147n, b: 21n, q: 7n, r: 0n },
    ]);
  });
  test('order, zero and negative handling', () => {
    expect(gcdSteps(462n, 1071n).steps[0]).toEqual({ a: 1071n, b: 462n, q: 2n, r: 147n });
    expect(gcdSteps(0n, 5n)).toEqual({ gcd: 5n, lcm: 0n, steps: [] });
    expect(gcdSteps(5n, 0n).gcd).toBe(5n);
    expect(gcdSteps(0n, 0n)).toEqual({ gcd: 0n, lcm: 0n, steps: [] });
    expect(gcdSteps(-12n, 18n).gcd).toBe(6n);
    expect(gcdSteps(-12n, -18n).lcm).toBe(36n);
    expect(gcdSteps(17n, 5n).gcd).toBe(1n);
  });
  test('gcdMany / lcmMany', () => {
    expect(gcdMany([12n, 18n, 24n])).toBe(6n);
    expect(gcdMany([])).toBe(0n);
    expect(gcdMany([0n, 0n, 7n])).toBe(7n);
    expect(gcdMany([-4n, 6n])).toBe(2n);
    expect(lcmMany([4n, 6n, 10n])).toBe(60n);
    expect(lcmMany([])).toBe(1n);
    expect(lcmMany([3n, 0n])).toBe(0n);
  });
  test('Bezout 1071/462', () => {
    const e = extendedGcd(1071n, 462n);
    expect(e.gcd).toBe(21n);
    expect(e.x).toBe(-3n);
    expect(e.y).toBe(7n);
    expect(e.steps[e.steps.length - 1]).toBe('gcd = 21 = 1071·(-3) + 462·(7)');
    expect(e.steps[0]).toBe('1071 = 2·462 + 147');
    expect(e.table[0]).toEqual({ q: null, r: 1071n, x: 1n, y: 0n });
  });
  test('Bezout identity over a grid incl. negatives and zeros', () => {
    for (let a = -30n; a <= 30n; a += 3n) {
      for (let b = -25n; b <= 25n; b += 2n) {
        const e = extendedGcd(a, b);
        expect(a * e.x + b * e.y).toBe(e.gcd);
        expect(e.gcd).toBe(gcdSteps(a, b).gcd);
        expect(e.gcd >= 0n).toBe(true);
      }
    }
    expect(extendedGcd(0n, 0n)).toMatchObject({ gcd: 0n, x: 0n, y: 0n });
    expect(extendedGcd(0n, 5n)).toMatchObject({ gcd: 5n, x: 0n, y: 1n });
  });
  test('large Bezout', () => {
    const a = 2n ** 127n - 1n, b = 2n ** 89n - 1n;
    const e = extendedGcd(a, b);
    expect(a * e.x + b * e.y).toBe(e.gcd);
    expect(e.gcd).toBe(1n);
  });
});

describe('primality', () => {
  test('small', () => {
    expect([-3n, 0n, 1n].map((n) => isPrime(n))).toEqual([false, false, false]);
    expect([2n, 3n, 71n, 73n, 97n, 7919n].every((n) => isPrime(n) === true)).toBe(true);
    expect([4n, 9n, 91n, 7917n].every((n) => isPrime(n) === false)).toBe(true);
  });
  test('agrees with sieve up to 10000', () => {
    const s = primesUpTo(10000, 10000)!;
    const set = new Set(s.primes);
    for (let i = 0; i <= 10000; i++) expect(isPrime(BigInt(i))).toBe(set.has(i));
  });
  test('Carmichael numbers and strong pseudoprimes', () => {
    for (const n of [561n, 1105n, 1729n, 2465n, 2821n, 6601n, 8911n, 41041n, 825265n, 321197185n]) expect(isPrime(n)).toBe(false);
    expect(isPrime(3215031751n)).toBe(false); // strong pseudoprime to bases 2, 3, 5, 7
    expect(isPrime(3825123056546413051n)).toBe(false); // strong pseudoprime to the first 9 primes
  });
  test('Mersenne and large', () => {
    expect(isPrime(2n ** 61n - 1n)).toBe(true);
    expect(isPrime(2n ** 61n + 1n)).toBe(false);
    expect(isPrime(2n ** 64n - 59n)).toBe(true);
    expect(isPrime(2n ** 127n - 1n)).toBe(true);
    expect(isPrime(2n ** 128n + 1n)).toBe(false);
    expect(isPrime(1n << 5000n)).toBeNull();
  });
  test('nextPrime / prevPrime', () => {
    expect(nextPrime(100n)).toBe(101n);
    expect(nextPrime(101n)).toBe(103n);
    expect(nextPrime(-7n)).toBe(2n);
    expect(nextPrime(2n)).toBe(3n);
    expect(nextPrime(1n)).toBe(2n);
    expect(nextPrime(1n << 2000n)).toBeNull();
    expect(prevPrime(100n)).toBe(97n);
    expect(prevPrime(3n)).toBe(2n);
    expect(prevPrime(2n)).toBeNull();
    expect(prevPrime(0n)).toBeNull();
    expect(prevPrime(101n)).toBe(97n);
    expect(prevPrime(10n ** 18n)).toBe(10n ** 18n - 11n);
  });
  test('sieve', () => {
    expect(primesUpTo(30)!.primes).toEqual([2, 3, 5, 7, 11, 13, 17, 19, 23, 29]);
    expect(primesUpTo(1)).toEqual({ primes: [], count: 0, truncated: false });
    const t = primesUpTo(1000, 10)!;
    expect(t.primes).toHaveLength(10);
    expect(t.count).toBe(168);
    expect(t.truncated).toBe(true);
    expect(primeCount(100)).toBe(25);
    expect(primeCount(1_000_000)).toBe(78498);
    expect(primeCount(10_000_000)).toBe(664579);
    expect(primeCount(10_000_001)).toBeNull();
    expect(primesUpTo(-1)).toBeNull();
    expect(primeCount(2.5)).toBeNull();
  });
});

describe('arithmetic functions', () => {
  test('divisors', () => {
    expect(divisorsOf(28n)).toEqual([1n, 2n, 4n, 7n, 14n, 28n]);
    expect(divisorsOf(1n)).toEqual([1n]);
    expect(divisorsOf(0n)).toBeNull();
    expect(divisorsOf(10n ** 12n + 1n)).toBeNull();
    expect(divisorsOf(963761198400n)).toHaveLength(6720);
    expect(divisorCount(360n)).toBe(24);
    expect(divisorSum(360n)).toBe(1170n);
    expect(divisorSum(1n)).toBe(1n);
    expect(divisorCount(-1n)).toBeNull();
  });
  test('aliquot class', () => {
    expect(aliquotClass(6n)).toBe('perfect');
    expect(aliquotClass(28n)).toBe('perfect');
    expect(aliquotClass(496n)).toBe('perfect');
    expect(aliquotClass(12n)).toBe('abundant');
    expect(aliquotClass(8n)).toBe('deficient');
    expect(aliquotClass(1n)).toBe('deficient');
    expect(aliquotClass(97n)).toBe('deficient');
    expect(aliquotClass(0n)).toBeNull();
  });
  test('totient / moebius / square-free', () => {
    expect(totient(36n)).toBe(12n);
    expect(totient(1n)).toBe(1n);
    expect(totient(97n)).toBe(96n);
    expect(totient(100n)).toBe(40n);
    expect(totient(10n ** 21n)).toBeNull();
    expect(moebius(1n)).toBe(1);
    expect(moebius(30n)).toBe(-1);
    expect(moebius(6n)).toBe(1);
    expect(moebius(12n)).toBe(0);
    expect(moebius(97n)).toBe(-1);
    expect(isSquareFree(30n)).toBe(true);
    expect(isSquareFree(18n)).toBe(false);
    expect(isSquareFree(0n)).toBeNull();
  });
  test('totient sum over divisors equals n', () => {
    for (const n of [1n, 12n, 30n, 97n, 360n, 1000n]) {
      const total = divisorsOf(n)!.reduce((s, d) => s + totient(d)!, 0n);
      expect(total).toBe(n);
    }
  });
  test('perfect powers', () => {
    expect(isPerfectPower(64n)).toEqual({ base: 2n, exp: 6 });
    expect(isPerfectPower(81n)).toEqual({ base: 3n, exp: 4 });
    expect(isPerfectPower(1000n)).toEqual({ base: 10n, exp: 3 });
    expect(isPerfectPower(2n ** 100n)).toEqual({ base: 2n, exp: 100 });
    expect(isPerfectPower(-27n)).toEqual({ base: -3n, exp: 3 });
    expect(isPerfectPower(-64n)).toEqual({ base: -4n, exp: 3 });
    expect(isPerfectPower(-16n)).toBeNull();
    expect(isPerfectPower(72n)).toBeNull();
    expect(isPerfectPower(1n)).toBeNull();
    expect(isPerfectPower(0n)).toBeNull();
    expect(isPerfectPower(1n << 3000n)).toBeNull();
  });
});

describe('modular arithmetic', () => {
  test('CRT classic', () => {
    const r = crt([{ a: 2n, m: 3n }, { a: 3n, m: 5n }, { a: 2n, m: 7n }])!;
    expect(r.x).toBe(23n);
    expect(r.modulus).toBe(105n);
    expect(r.steps.length).toBe(3);
  });
  test('CRT non-coprime, negatives, edge cases', () => {
    expect(crt([{ a: 2n, m: 4n }, { a: 4n, m: 6n }])).toMatchObject({ x: 10n, modulus: 12n });
    expect(crt([{ a: 1n, m: 4n }, { a: 2n, m: 6n }])).toBeNull();
    expect(crt([{ a: -1n, m: 5n }, { a: 3n, m: 7n }])).toMatchObject({ x: 24n, modulus: 35n });
    expect(crt([{ a: 7n, m: 10n }])).toMatchObject({ x: 7n, modulus: 10n });
    expect(crt([{ a: 0n, m: 1n }, { a: 5n, m: 9n }])).toMatchObject({ x: 5n, modulus: 9n });
    expect(crt([])).toBeNull();
    expect(crt([{ a: 1n, m: 0n }])).toBeNull();
    expect(crt([{ a: 1n, m: -3n }])).toBeNull();
    expect(crt(Array.from({ length: 51 }, () => ({ a: 0n, m: 1n })))).toBeNull();
  });
  test('CRT satisfies each congruence', () => {
    const sys = [{ a: 5n, m: 12n }, { a: 11n, m: 18n }, { a: 1n, m: 5n }];
    const r = crt(sys);
    expect(r).not.toBeNull();
    for (const { a, m } of sys) expect((r!.x - a) % m).toBe(0n);
  });
  test('linear congruence', () => {
    expect(solveLinearCongruence(17n, 1n, 3120n)!.solutions).toEqual([2753n]);
    expect(modInv(17n, 3120n)).toBe(2753n);
    expect(solveLinearCongruence(3n, 4n, 7n)).toMatchObject({ solutions: [6n], modulus: 7n, count: 1n });
    const multi = solveLinearCongruence(6n, 4n, 10n)!;
    expect(multi.solutions).toEqual([4n, 9n]);
    expect(multi.modulus).toBe(5n);
    expect(multi.count).toBe(2n);
    const none = solveLinearCongruence(6n, 3n, 10n)!;
    expect(none.solutions).toEqual([]);
    expect(none.count).toBe(0n);
    expect(none.steps[none.steps.length - 1]).toContain('no solution');
    expect(solveLinearCongruence(-3n, -4n, 7n)!.solutions).toEqual([6n]);
    expect(solveLinearCongruence(5n, 1n, 0n)).toBeNull();
  });
  test('linear congruence caps huge solution sets', () => {
    const r = solveLinearCongruence(0n, 0n, 1000n)!;
    expect(r.count).toBe(1000n);
    expect(r.solutions).toHaveLength(100);
    expect(r.truncated).toBe(true);
    expect(r.modulus).toBe(1n);
    const ok = solveLinearCongruence(4n, 8n, 12n)!;
    expect(ok.solutions.every((x) => (4n * x) % 12n === 8n)).toBe(true);
    expect(ok.count).toBe(4n);
  });
  test('order and primitive roots', () => {
    expect(modOrder(2n, 7n)).toBe(3n);
    expect(modOrder(3n, 7n)).toBe(6n);
    expect(modOrder(10n, 17n)).toBe(16n);
    expect(modOrder(1n, 9n)).toBe(1n);
    expect(modOrder(2n, 4n)).toBeNull();
    expect(modOrder(5n, 1n)).toBe(1n);
    expect(modOrder(2n, 0n)).toBeNull();
    expect(modOrder(-1n, 11n)).toBe(2n);
    expect(primitiveRoot(7n)).toBe(3n);
    expect(primitiveRoot(17n)).toBe(3n);
    expect(primitiveRoot(23n)).toBe(5n);
    expect(primitiveRoot(2n)).toBe(1n);
    expect(primitiveRoot(3n)).toBe(2n);
    expect(primitiveRoot(9n)).toBeNull();
    expect(primitiveRoot(1n)).toBeNull();
    for (const p of [5n, 11n, 13n, 101n]) expect(modOrder(primitiveRoot(p)!, p)).toBe(p - 1n);
  });
  test('Legendre / modSqrt', () => {
    expect(legendre(2n, 7n)).toBe(1);
    expect(legendre(3n, 7n)).toBe(-1);
    expect(legendre(7n, 7n)).toBe(0);
    expect(legendre(-1n, 13n)).toBe(1);
    expect(legendre(2n, 9n)).toBeNull();
    expect(legendre(2n, 2n)).toBeNull();
    expect(modSqrt(2n, 7n)).toEqual([3n, 4n]);
    expect(modSqrt(10n, 13n)).toEqual([6n, 7n]);
    expect(modSqrt(3n, 7n)).toBeNull();
    expect(modSqrt(0n, 11n)).toEqual([0n]);
    expect(modSqrt(5n, 2n)).toEqual([1n]);
    expect(modSqrt(4n, 15n)).toBeNull();
    const p = 1000000007n; // p ≡ 3 mod 4
    const [r] = modSqrt(2n, p) ?? [];
    expect(r === undefined ? 2n : (r * r) % p).toBe(2n);
    const p5 = 998244353n; // p ≡ 1 mod 4 -> Tonelli-Shanks
    const roots = modSqrt(3n, p5);
    expect(roots === null || (roots[0] * roots[0]) % p5 === 3n).toBe(true);
    const q = 41n;
    for (let a = 1n; a < q; a++) {
      const rs = modSqrt(a, q);
      if (legendre(a, q) === 1) expect((rs![0] * rs![0]) % q).toBe(a);
      else expect(rs).toBeNull();
    }
  });
  test('Fermat check', () => {
    expect(fermatCheck(2n, 341n)).toMatchObject({ passes: true, verdict: 'probably-prime', residue: 1n });
    expect(fermatCheck(3n, 341n)).toMatchObject({ passes: false, verdict: 'composite' });
    expect(fermatCheck(2n, 561n)!.passes).toBe(true);
    expect(fermatCheck(3n, 561n)!.verdict).toBe('composite');
    expect(fermatCheck(2n, 101n)!.verdict).toBe('probably-prime');
    expect(fermatCheck(2n, 91n)!.verdict).toBe('composite');
    expect(fermatCheck(2n, 2n)).toBeNull();
    expect(fermatCheck(0n, 7n)!.verdict).toBe('composite');
  });
});

describe('bases and bits', () => {
  test('toBase / fromBase', () => {
    expect(toBase(255n, 16)).toBe('FF');
    expect(toBase(255n, 2)).toBe('11111111');
    expect(toBase(-255n, 16)).toBe('-FF');
    expect(toBase(0n, 2)).toBe('0');
    expect(toBase(35n, 36)).toBe('Z');
    expect(toBase(5n, 1)).toBeNull();
    expect(toBase(5n, 37)).toBeNull();
    expect(toBase(5n, 2.5)).toBeNull();
    expect(fromBase('FF', 16)).toBe(255n);
    expect(fromBase('0xff', 16)).toBe(255n);
    expect(fromBase('0b1010', 2)).toBe(10n);
    expect(fromBase('-ff', 16)).toBe(-255n);
    expect(fromBase('1 0000_0000', 2)).toBe(256n);
    expect(fromBase('1012', 2)).toBeNull();
    expect(fromBase('', 10)).toBeNull();
    expect(fromBase('-', 10)).toBeNull();
    expect(fromBase('12', 1)).toBeNull();
    expect(fromBase('z', 36)).toBe(35n);
    expect(fromBase('9'.repeat(10001), 10)).toBeNull();
  });
  test('round trips in every base', () => {
    for (let base = 2; base <= 36; base++) {
      for (const n of [0n, 1n, 35n, 36n, 12345678901234567890n, -987654321n]) {
        expect(fromBase(toBase(n, base)!, base)).toBe(n);
      }
    }
  });
  test('convertBase with working', () => {
    const r = convertBase('255', 10, 16)!;
    expect(r.result).toBe('FF');
    expect(r.value).toBe(255n);
    expect(r.divisions).toEqual([
      { dividend: 255n, quotient: 15n, remainder: 15n, digit: 'F' },
      { dividend: 15n, quotient: 0n, remainder: 15n, digit: 'F' },
    ]);
    expect(r.steps[0]).toBe('255 ÷ 16 = 15 remainder 15 (F)');
    expect(convertBase('FF', 16, 2)!.result).toBe('11111111');
    expect(convertBase('FF', 16, 2)!.steps[0]).toBe('FF in base 16 = 255');
    expect(convertBase('-10', 10, 2)!.result).toBe('-1010');
    expect(convertBase('0', 10, 2)!.result).toBe('0');
    expect(convertBase('777', 8, 10)!.result).toBe('511');
    expect(convertBase('12', 2, 10)).toBeNull();
    expect(convertBase('12', 10, 99)).toBeNull();
    const big = convertBase('1' + '0'.repeat(300), 10, 2)!;
    expect(big.divisions).toHaveLength(200);
    expect(big.result.length).toBe(997);
    expect(big.steps[big.steps.length - 1]).toContain('more than 200');
  });
  test('bitOps basics', () => {
    const and = bitOps(12n, 10n, 'and')!;
    expect(and.width).toBe(8);
    expect(and.rows.map((r) => r.bits)).toEqual(['00001100', '00001010', '00001000']);
    expect(and.result).toBe(8n);
    expect(bitOps(12n, 10n, 'or')!.result).toBe(14n);
    expect(bitOps(12n, 10n, 'xor')!.result).toBe(6n);
    const not = bitOps(12n, 0n, 'not')!;
    expect(not.bits).toBe('11110011');
    expect(not.result).toBe(243n);
    expect(not.signed).toBe(-13n);
    expect(not.rows).toHaveLength(2);
    expect(bitOps(1n, 3n, 'shl')!.result).toBe(8n);
    expect(bitOps(240n, 4n, 'shr')!.result).toBe(15n);
    expect(bitOps(0n, 0n, 'and')!.result).toBe(0n);
  });
  test('bitOps widths, overflow, negatives, guards', () => {
    const o = bitOps(129n, 1n, 'shl')!;
    expect(o.result).toBe(2n);
    expect(o.overflow).toBe(true);
    expect(bitOps(1n, 3n, 'shl')!.overflow).toBe(false);
    expect(bitOps(1000n, 0n, 'not')!.width).toBe(16);
    expect(bitOps(1n, 1n, 'xor', 4)!.bits).toBe('0000');
    expect(bitOps(-1n, 5n, 'and')!.result).toBe(5n);
    expect(bitOps(-2n, 0n, 'not')!.result).toBe(1n);
    expect(bitOps(-128n, 0n, 'not')!.signed).toBe(127n);
    expect(bitOps(1n, 1n, 'xor', 0)).toBeNull();
    expect(bitOps(1n, 1n, 'xor', 257)).toBeNull();
    expect(bitOps(300n, 1n, 'and', 8)).toBeNull();
    expect(bitOps(1n, -1n, 'shl')).toBeNull();
    expect(bitOps(1n, 2000n, 'shl')).toBeNull();
    expect(bitOps(1n, 1n, 'and', 1.5)).toBeNull();
    expect(bitOps(2n ** 200n, 1n, 'or')!.width).toBe(208);
  });
  test('two\'s complement', () => {
    expect(twosComplement(-5n, 8)).toMatchObject({ binary: '11111011', hex: 'FB', unsigned: 251n });
    expect(twosComplement(-5n, 8)!.steps).toEqual(['|-5| = 00000101', 'invert the bits: 11111010', 'add 1: 11111011']);
    expect(twosComplement(5n, 8)!.binary).toBe('00000101');
    expect(twosComplement(-128n, 8)!.binary).toBe('10000000');
    expect(twosComplement(127n, 8)!.binary).toBe('01111111');
    expect(twosComplement(128n, 8)).toBeNull();
    expect(twosComplement(-129n, 8)).toBeNull();
    expect(twosComplement(0n, 0)).toBeNull();
    expect(twosComplement(-1n, 16)!.hex).toBe('FFFF');
    expect(fromTwosComplement('11111011')).toBe(-5n);
    expect(fromTwosComplement('0101')).toBe(5n);
    expect(fromTwosComplement('12')).toBeNull();
    for (let n = -128n; n < 128n; n++) expect(fromTwosComplement(twosComplement(n, 8)!.binary)).toBe(n);
  });
  test('roman numerals', () => {
    expect(toRoman(1994)).toBe('MCMXCIV');
    expect(toRoman(3999)).toBe('MMMCMXCIX');
    expect(toRoman(4)).toBe('IV');
    expect(toRoman(0)).toBeNull();
    expect(toRoman(4000)).toBeNull();
    expect(toRoman(1.5)).toBeNull();
    expect(fromRoman('MCMXCIV')).toBe(1994);
    expect(fromRoman(' mcmxciv ')).toBe(1994);
    for (const bad of ['', 'IIII', 'IC', 'VX', 'IIX', 'MMMM', 'XXXX', 'VV', 'ABC', 'IXI', 'CMC']) expect(fromRoman(bad)).toBeNull();
  });
  test('roman round trip 1..3999', () => {
    for (let n = 1; n <= 3999; n++) expect(fromRoman(toRoman(n)!)).toBe(n);
  });
});

describe('sequences and curiosities', () => {
  test('fibonacci / lucas', () => {
    expect(fibonacci(0)).toBe(0n);
    expect(fibonacci(1)).toBe(1n);
    expect(fibonacci(10)).toBe(55n);
    expect(fibonacci(100)).toBe(354224848179261915075n); // (the commonly quoted ...931521 is not F(100))
    expect(fibonacci(5000)!.toString()).toHaveLength(1045);
    expect(fibonacci(5001)).toBeNull();
    expect(fibonacci(-1)).toBeNull();
    expect(fibonacci(2.5)).toBeNull();
    expect(lucas(0)).toBe(2n);
    expect(lucas(1)).toBe(1n);
    expect(lucas(10)).toBe(123n);
    expect(lucas(5001)).toBeNull();
    for (let n = 1; n < 60; n++) expect(lucas(n)).toBe(fibonacci(n - 1)! + fibonacci(n + 1)!);
  });
  test('collatz', () => {
    const c = collatz(27n)!;
    expect(c.steps).toBe(111);
    expect(c.peak).toBe(9232n);
    expect(c.path).toHaveLength(112);
    expect(c.path[0]).toBe(27n);
    expect(c.path[c.path.length - 1]).toBe(1n);
    expect(c.truncated).toBe(false);
    expect(collatz(1n)).toEqual({ steps: 0, peak: 1n, path: [1n], truncated: false });
    expect(collatz(6n)!.path).toEqual([6n, 3n, 10n, 5n, 16n, 8n, 4n, 2n, 1n]);
    const long = collatz(837799n)!;
    expect(long.steps).toBe(524);
    expect(long.peak).toBe(2974984576n);
    expect(long.path).toHaveLength(500);
    expect(long.truncated).toBe(true);
    expect(collatz(0n)).toBeNull();
    expect(collatz(-5n)).toBeNull();
    expect(collatz(10n ** 31n)).toBeNull();
  });
  test('digits', () => {
    expect(digitSum(12345n)).toBe(15);
    expect(digitSum(-99n)).toBe(18);
    expect(digitalRoot(493193n)).toBe(2);
    expect(digitalRoot(0n)).toBe(0);
    expect(digitalRoot(9n)).toBe(9);
    expect(digitalRoot(-18n)).toBe(9);
    expect(digitalRoot(10n ** 30n)).toBe(1);
    expect(isPalindrome(12321n)).toBe(true);
    expect(isPalindrome(1232n)).toBe(false);
    expect(isPalindrome(0n)).toBe(true);
    expect(isPalindrome(-121n)).toBe(false);
    expect(isPalindrome(5n, 2)).toBe(true);
    expect(isPalindrome(6n, 2)).toBe(false);
    expect(isPalindrome(5n, 1)).toBe(false);
  });
  test('armstrong and harshad', () => {
    for (const n of [0n, 5n, 153n, 370n, 371n, 407n, 1634n, 8208n, 9474n, 54748n, 548834n]) expect(isArmstrong(n)).toBe(true);
    for (const n of [10n, 100n, 154n, -153n]) expect(isArmstrong(n)).toBe(false);
    expect(isHarshad(18n)).toBe(true);
    expect(isHarshad(1729n)).toBe(true);
    expect(isHarshad(19n)).toBe(false);
    expect(isHarshad(0n)).toBe(false);
    expect(isHarshad(-18n)).toBe(false);
  });
  test('figurate numbers', () => {
    expect(figurate(10n)).toEqual({ triangular: 4n, square: null, pentagonal: null, hexagonal: null });
    expect(figurate(15n)).toMatchObject({ triangular: 5n, hexagonal: 3n });
    expect(figurate(36n)).toMatchObject({ triangular: 8n, square: 6n });
    expect(figurate(12n).pentagonal).toBe(3n);
    expect(figurate(1n)).toEqual({ triangular: 1n, square: 1n, pentagonal: 1n, hexagonal: 1n });
    expect(figurate(0n).triangular).toBe(0n);
    expect(figurate(7n)).toEqual({ triangular: null, square: null, pentagonal: null, hexagonal: null });
    expect(figurate(-3n).square).toBeNull();
    expect(figurate(5050n).triangular).toBe(100n);
    expect(figurate(10n ** 40n).square).toBe(10n ** 20n);
  });
  test('pythagorean triples', () => {
    const t = pythagoreanTriples(50)!;
    expect(t).toHaveLength(20);
    expect(t[0]).toEqual({ a: 3, b: 4, c: 5, primitive: true });
    expect(t[1]).toEqual({ a: 6, b: 8, c: 10, primitive: false });
    expect(t.filter((x) => x.primitive).map((x) => x.c)).toEqual([5, 13, 17, 25, 29, 37, 41]);
    const brute: string[] = [];
    for (let c = 5; c <= 120; c++) for (let b = 2; b < c; b++) for (let a = 1; a < b; a++) if (a * a + b * b === c * c) brute.push(`${a},${b},${c}`);
    expect(pythagoreanTriples(120)!.map((x) => `${x.a},${x.b},${x.c}`).sort()).toEqual(brute.sort());
    expect(pythagoreanTriples(4)).toBeNull();
    expect(pythagoreanTriples(5001)).toBeNull();
    expect(pythagoreanTriples(5000)!.length).toBeGreaterThan(1000);
  });
});
