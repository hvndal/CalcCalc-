import { Rat } from '../rat';
import {
  factorial, nCr, nPr, nCrRep, nPrRep, multinomial, pascalRow, catalan, derangements, stirling2, bell, partitions,
  starsAndBars, explainCount, binomialExpand, binomialPmf, binomialCdfAtMost, binomialCdfAtLeast, hypergeometric,
  atLeastOne, birthday, birthdayThreshold, validateDistribution, expectedValue, conditional, bayes, geometricWait,
  diceSumDistribution, probabilityOfSum, arithmetic, geometric, geometricInfinite, sumFormulas, detectSequence,
  nthTermFromTwo,
} from '../counting';

const R = (s: string) => Rat.of(s);
const S = (xs: Rat[]) => xs.map(String);

describe('factorial, binomials, permutations', () => {
  test('factorial', () => {
    expect(factorial(0)).toBe(1n);
    expect(factorial(1)).toBe(1n);
    expect(factorial(5)).toBe(120n);
    expect(factorial(20)).toBe(2432902008176640000n);
    expect(factorial(2000)!.toString()).toHaveLength(5736);
    expect(factorial(2001)).toBeNull();
    expect(factorial(-1)).toBeNull();
    expect(factorial(2.5)).toBeNull();
    expect(factorial(NaN)).toBeNull();
  });
  test('nCr', () => {
    expect(nCr(52, 5)).toBe(2598960n);
    expect(nCr(5, 0)).toBe(1n);
    expect(nCr(5, 5)).toBe(1n);
    expect(nCr(10, 3)).toBe(120n);
    expect(nCr(100, 50)).toBe(100891344545564193334812497256n);
    expect(nCr(5, 7)).toBe(0n);
    expect(nCr(0, 0)).toBe(1n);
    expect(nCr(-1, 0)).toBeNull();
    expect(nCr(5, -1)).toBeNull();
    expect(nCr(5, 1.5)).toBeNull();
    expect(nCr(5001, 1)).toBeNull();
    expect(nCr(5000, 2500)!.toString(2).length).toBeGreaterThan(4900);
  });
  test('nCr identities', () => {
    for (let n = 0; n <= 30; n++) {
      let sum = 0n;
      for (let r = 0; r <= n; r++) {
        expect(nCr(n, r)).toBe(nCr(n, n - r));
        if (n > 0 && r > 0 && r < n) expect(nCr(n, r)).toBe(nCr(n - 1, r - 1)! + nCr(n - 1, r)!);
        sum += nCr(n, r)!;
      }
      expect(sum).toBe(2n ** BigInt(n));
    }
  });
  test('nPr', () => {
    expect(nPr(10, 3)).toBe(720n);
    expect(nPr(5, 5)).toBe(120n);
    expect(nPr(5, 0)).toBe(1n);
    expect(nPr(3, 5)).toBe(0n);
    expect(nPr(52, 5)).toBe(311875200n);
    expect(nPr(-1, 2)).toBeNull();
    expect(nPr(5, 2.5)).toBeNull();
    expect(nPr(6000, 1)).toBeNull();
  });
  test('with repetition', () => {
    expect(nCrRep(3, 2)).toBe(6n);
    expect(nCrRep(5, 3)).toBe(35n);
    expect(nCrRep(1, 7)).toBe(1n);
    expect(nCrRep(0, 0)).toBe(1n);
    expect(nCrRep(0, 2)).toBe(0n);
    expect(nCrRep(-1, 2)).toBeNull();
    expect(nCrRep(5001, 1)).toBeNull();
    expect(nPrRep(10, 3)).toBe(1000n);
    expect(nPrRep(2, 100)).toBe(2n ** 100n);
    expect(nPrRep(0, 0)).toBe(1n);
    expect(nPrRep(0, 3)).toBe(0n);
    expect(nPrRep(1, 100000)).toBe(1n);
    expect(nPrRep(2, 100001)).toBeNull();
    expect(nPrRep(1_000_000, 100_000)).toBeNull();
    expect(nPrRep(-2, 3)).toBeNull();
  });
  test('multinomial', () => {
    expect(multinomial([2, 2, 1])).toBe(30n);
    expect(multinomial([1, 4, 4, 2])).toBe(34650n); // MISSISSIPPI
    expect(multinomial([3])).toBe(1n);
    expect(multinomial([])).toBe(1n);
    expect(multinomial([0, 0])).toBe(1n);
    expect(multinomial([3, 2])).toBe(nCr(5, 2));
    expect(multinomial([-1, 2])).toBeNull();
    expect(multinomial([0.5])).toBeNull();
    expect(multinomial([3000, 3000])).toBeNull();
  });
  test('pascal row', () => {
    expect(pascalRow(0)).toEqual([1n]);
    expect(pascalRow(5)).toEqual([1n, 5n, 10n, 10n, 5n, 1n]);
    expect(pascalRow(1000)).toHaveLength(1001);
    expect(pascalRow(1000)![500]).toBe(nCr(1000, 500));
    expect(pascalRow(1001)).toBeNull();
    expect(pascalRow(-1)).toBeNull();
  });
  test('stars and bars', () => {
    expect(starsAndBars(10, 3)).toBe(66n);
    expect(starsAndBars(10, 3, true)).toBe(36n);
    expect(starsAndBars(0, 0)).toBe(1n);
    expect(starsAndBars(3, 0)).toBe(0n);
    expect(starsAndBars(2, 3, true)).toBe(0n);
    expect(starsAndBars(5, 1)).toBe(1n);
    expect(starsAndBars(-1, 2)).toBeNull();
  });
});

describe('special counting sequences', () => {
  test('catalan', () => {
    expect([0, 1, 2, 3, 4, 5].map((n) => catalan(n))).toEqual([1n, 1n, 2n, 5n, 14n, 42n]);
    expect(catalan(10)).toBe(16796n);
    expect(catalan(30)).toBe(3814986502092304n);
    expect(catalan(2000)).not.toBeNull();
    expect(catalan(2001)).toBeNull();
  });
  test('derangements', () => {
    expect([0, 1, 2, 3, 4, 5].map((n) => derangements(n))).toEqual([1n, 0n, 1n, 2n, 9n, 44n]);
    expect(derangements(10)).toBe(1334961n);
    expect(derangements(20)).toBe(895014631192902121n);
    expect(derangements(-1)).toBeNull();
    expect(derangements(2001)).toBeNull();
    for (let n = 2; n < 15; n++) expect(derangements(n)).toBe(BigInt(n - 1) * (derangements(n - 1)! + derangements(n - 2)!));
  });
  test('stirling numbers of the second kind', () => {
    expect(stirling2(4, 2)).toBe(7n);
    expect(stirling2(5, 3)).toBe(25n);
    expect(stirling2(10, 5)).toBe(42525n);
    expect(stirling2(0, 0)).toBe(1n);
    expect(stirling2(5, 0)).toBe(0n);
    expect(stirling2(3, 5)).toBe(0n);
    expect(stirling2(7, 1)).toBe(1n);
    expect(stirling2(7, 7)).toBe(1n);
    expect(stirling2(401, 3)).toBeNull();
    expect(stirling2(5, -1)).toBeNull();
    expect(stirling2(100, 50)!.toString().length).toBeGreaterThan(100);
  });
  test('bell numbers', () => {
    expect([0, 1, 2, 3, 4, 5].map((n) => bell(n))).toEqual([1n, 1n, 2n, 5n, 15n, 52n]);
    expect(bell(10)).toBe(115975n);
    expect(bell(15)).toBe(1382958545n);
    expect(bell(401)).toBeNull();
    for (let n = 0; n <= 12; n++) {
      let sum = 0n;
      for (let k = 0; k <= n; k++) sum += stirling2(n, k)!;
      expect(bell(n)).toBe(sum);
    }
  });
  test('partitions', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7].map((n) => partitions(n))).toEqual([1n, 1n, 2n, 3n, 5n, 7n, 11n, 15n]);
    expect(partitions(10)).toBe(42n);
    expect(partitions(50)).toBe(204226n);
    expect(partitions(100)).toBe(190569292n);
    expect(partitions(200)).toBe(3972999029388n);
    expect(partitions(201)).toBeNull();
    expect(partitions(-1)).toBeNull();
  });
  test('explainCount', () => {
    expect(explainCount('nCr', 52, 5)).toBe('C(52,5) = 52! / (5!·47!) = 2598960');
    expect(explainCount('factorial', 5)).toBe('5! = 5·4·3·2·1 = 120');
    expect(explainCount('factorial', 0)).toBe('0! = 1');
    expect(explainCount('factorial', 12)).toBe('12! = 12·11·…·1 = 479001600');
    expect(explainCount('nPr', 10, 3)).toBe('P(10,3) = 10! / 7! = 720');
    expect(explainCount('nCr', 3, 5)).toBe('C(3,5) = 0 because 5 > 3');
    expect(explainCount('multinomial', 2, 2, 1)).toBe('5! / (2!·2!·1!) = 30');
    expect(explainCount('catalan', 10)).toBe('C_10 = C(20,10) / 11 = 16796');
    expect(explainCount('derangements', 10)).toContain('1334961');
    expect(explainCount('derangements', 0)).toBe('D(0) = 1');
    expect(explainCount('partitions', 100)).toContain('190569292');
    expect(explainCount('bell', 10)).toContain('115975');
    expect(explainCount('stirling2', 5, 3)).toContain('= 25');
    expect(explainCount('nCrRep', 3, 2)).toContain('= 6');
    expect(explainCount('nPrRep', 2, 10)).toContain('= 1024');
    expect(explainCount('starsAndBars', 10, 3)).toContain('= 66');
    expect(explainCount('factorial', 2000)).toContain('digits');
    expect(explainCount('factorial', -1)).toBeNull();
  });
});

describe('binomial expansion', () => {
  test('(2x+3)^3', () => {
    const r = binomialExpand(R('2'), R('3'), 3)!;
    expect(r.text).toBe('8x^3 + 36x^2 + 54x + 27');
    expect(r.terms.map((t) => String(t.coef))).toEqual(['8', '36', '54', '27']);
    expect(r.terms[0]).toMatchObject({ binomial: 1n, xPow: 3, yPow: 0 });
    expect(r.terms[1]).toMatchObject({ binomial: 3n, xPow: 2, yPow: 1 });
    expect(r.steps).toHaveLength(3);
  });
  test('signs, fractions and zero terms', () => {
    expect(binomialExpand(R('1'), R('-1'), 4)!.text).toBe('x^4 - 4x^3 + 6x^2 - 4x + 1');
    expect(binomialExpand(R('-1'), R('2'), 2)!.text).toBe('x^2 - 4x + 4');
    expect(binomialExpand(R('1/2'), R('1'), 2)!.text).toBe('(1/4)x^2 + x + 1');
    expect(binomialExpand(R('1'), R('1/2'), 2)!.text).toBe('x^2 + x + (1/4)');
    expect(binomialExpand(R('3'), R('-2/3'), 1)!.text).toBe('3x - (2/3)');
    expect(binomialExpand(R('1'), R('1'), 0)!.text).toBe('1');
    expect(binomialExpand(R('0'), R('3'), 2)!.text).toBe('9');
    expect(binomialExpand(R('2'), R('0'), 3)!.text).toBe('8x^3');
    expect(binomialExpand(R('0'), R('0'), 2)!.text).toBe('0');
    expect(binomialExpand(R('-1'), R('0'), 3)!.text).toBe('-x^3');
    expect(binomialExpand(R('1'), R('1'), 201)).toBeNull();
    expect(binomialExpand(R('1'), R('1'), -1)).toBeNull();
  });
  test('coefficients sum to (a+b)^n', () => {
    const a = R('3/2'), b = R('-5/7');
    const r = binomialExpand(a, b, 9)!;
    const total = r.terms.reduce((s, t) => s.add(t.coef), Rat.ZERO);
    expect(total.eq(a.add(b).pow(9))).toBe(true);
  });
});

describe('probability', () => {
  test('binomial', () => {
    expect(String(binomialPmf(10, 3, R('1/2')))).toBe('15/128');
    expect(String(binomialPmf(2, 1, R('1/2')))).toBe('1/2');
    expect(String(binomialPmf(5, 0, R('0')))).toBe('1');
    expect(String(binomialPmf(5, 1, R('0')))).toBe('0');
    expect(String(binomialPmf(5, 5, R('1')))).toBe('1');
    expect(String(binomialPmf(5, 6, R('1/2')))).toBe('0');
    expect(String(binomialPmf(5, -1, R('1/2')))).toBe('0');
    expect(binomialPmf(5, 1, R('3/2'))).toBeNull();
    expect(binomialPmf(5, 1, R('-1/2'))).toBeNull();
    expect(binomialPmf(5, 1.5, R('1/2'))).toBeNull();
    expect(binomialPmf(2001, 1, R('1/2'))).toBeNull();
    expect(binomialPmf(-1, 1, R('1/2'))).toBeNull();
  });
  test('pmf sums to 1 and cdf agrees', () => {
    const p = R('1/3');
    let sum = Rat.ZERO;
    for (let k = 0; k <= 12; k++) {
      const term = binomialPmf(12, k, p)!;
      sum = sum.add(term);
      expect(binomialCdfAtMost(12, k, p)!.eq(sum)).toBe(true);
      expect(binomialCdfAtLeast(12, k, p)!.eq(Rat.ONE.sub(binomialCdfAtMost(12, k - 1, p)!))).toBe(true);
    }
    expect(sum.eq(Rat.ONE)).toBe(true);
    const q = R('0.3');
    let total = Rat.ZERO;
    for (let k = 0; k <= 20; k++) total = total.add(binomialPmf(20, k, q)!);
    expect(String(total)).toBe('1');
  });
  test('cdf values and edges', () => {
    expect(String(binomialCdfAtMost(10, 5, R('1/2')))).toBe('319/512');
    expect(String(binomialCdfAtLeast(10, 6, R('1/2')))).toBe('193/512');
    expect(String(binomialCdfAtMost(10, 10, R('1/2')))).toBe('1');
    expect(String(binomialCdfAtMost(10, -1, R('1/2')))).toBe('0');
    expect(String(binomialCdfAtLeast(10, 0, R('1/2')))).toBe('1');
    expect(String(binomialCdfAtLeast(10, 11, R('1/2')))).toBe('0');
    expect(binomialCdfAtMost(10, 5, R('2'))).toBeNull();
    expect(binomialCdfAtLeast(3000, 5, R('1/2'))).toBeNull();
  });
  test('large binomial stays fast', () => {
    const t0 = Date.now();
    const c = binomialCdfAtMost(1000, 500, R('1/2'))!;
    expect(c.toNumber()).toBeCloseTo(0.5126, 3);
    expect(Date.now() - t0).toBeLessThan(1500);
  });
  test('hypergeometric', () => {
    expect(String(hypergeometric(10, 4, 3, 2))).toBe('3/10');
    expect(String(hypergeometric(52, 4, 5, 2))).toBe(String(Rat.of(6n * 17296n, 2598960n)));
    let total = Rat.ZERO;
    for (let k = 0; k <= 5; k++) total = total.add(hypergeometric(52, 13, 5, k)!);
    expect(String(total)).toBe('1');
    expect(String(hypergeometric(10, 4, 3, 4))).toBe('0');
    expect(String(hypergeometric(10, 4, 8, 1))).toBe('0');
    expect(hypergeometric(10, 11, 3, 1)).toBeNull();
    expect(hypergeometric(10, 4, 11, 1)).toBeNull();
    expect(hypergeometric(5001, 4, 3, 1)).toBeNull();
  });
  test('at least one', () => {
    expect(String(atLeastOne(R('1/6'), 4))).toBe('671/1296');
    expect(String(atLeastOne(R('0'), 10))).toBe('0');
    expect(String(atLeastOne(R('1'), 10))).toBe('1');
    expect(String(atLeastOne(R('1/2'), 0))).toBe('0');
    expect(atLeastOne(R('1/2'), 3)!.toString()).toBe('7/8');
    expect(atLeastOne(R('1/2'), 100_001)).toBeNull();
    expect(atLeastOne(R('3/2'), 2)).toBeNull();
    expect(atLeastOne(R('1/3'), 20_000)).toBeNull();
  });
  test('birthday problem', () => {
    expect(birthday(23)!.toNumber()).toBeCloseTo(0.5073, 4);
    expect(birthday(22)!.toNumber()).toBeLessThan(0.5);
    expect(birthday(57)!.toNumber()).toBeGreaterThan(0.99);
    expect(String(birthday(0))).toBe('0');
    expect(String(birthday(1))).toBe('0');
    expect(String(birthday(2))).toBe('1/365');
    expect(String(birthday(366))).toBe('1');
    expect(String(birthday(2, 2))).toBe('1/2');
    expect(String(birthday(3, 2))).toBe('1');
    expect(birthday(1001)).toBeNull();
    expect(birthday(5, 0)).toBeNull();
    expect(birthday(5, 2_000_000)).toBeNull();
    expect(birthday(2.5)).toBeNull();
    expect(birthday(23)!.gt(R('1/2'))).toBe(true);
  });
  test('birthday threshold', () => {
    expect(birthdayThreshold(R('1/2'))).toBe(23);
    expect(birthdayThreshold(R('0.99'))).toBe(57);
    expect(birthdayThreshold(R('0'))).toBe(0);
    expect(birthdayThreshold(R('1'))).toBe(366);
    expect(birthdayThreshold(R('1/2'), 1)).toBe(2);
    expect(birthdayThreshold(R('3/2'))).toBeNull();
    expect(birthdayThreshold(R('1/2'), 20000)).toBeNull();
  });
  test('expected value and variance', () => {
    const die = [1, 2, 3, 4, 5, 6].map((v) => ({ value: R(String(v)), p: R('1/6') }));
    const r = expectedValue(die)!;
    expect(r.valid).toBe(true);
    expect(String(r.mean)).toBe('7/2');
    expect(String(r.variance)).toBe('35/12');
    expect(r.stdDev).toBeCloseTo(1.7078, 4);
    expect(r.steps).toHaveLength(3);
    expect(String(expectedValue([{ value: R('5'), p: R('1/2') }, { value: R('-2'), p: R('1/2') }])!.mean)).toBe('3/2');
    expect(String(expectedValue([{ value: R('7'), p: R('1') }])!.variance)).toBe('0');
  });
  test('distribution validation', () => {
    const bad = expectedValue([{ value: R('1'), p: R('1/2') }, { value: R('2'), p: R('2/5') }])!;
    expect(bad.valid).toBe(false);
    expect(String(bad.totalP)).toBe('9/10');
    expect(bad.mean).toBeNull();
    expect(bad.variance).toBeNull();
    expect(bad.stdDev).toBeNull();
    expect(bad.problem).toContain('9/10');
    expect(expectedValue([{ value: R('1'), p: R('3/2') }, { value: R('2'), p: R('-1/2') }])!.valid).toBe(false);
    expect(validateDistribution([{ value: R('1'), p: R('0.25') }, { value: R('2'), p: R('0.75') }]).valid).toBe(true);
    expect(validateDistribution([]).valid).toBe(false);
    expect(expectedValue([])).toBeNull();
  });
  test('conditional probability', () => {
    expect(String(conditional(R('1/10'), R('1/4')))).toBe('2/5');
    expect(String(conditional(R('1/4'), R('1/4')))).toBe('1');
    expect(conditional(R('1/10'), R('0'))).toBeNull();
    expect(conditional(R('1/2'), R('1/4'))).toBeNull();
    expect(conditional(R('-1/10'), R('1/4'))).toBeNull();
  });
  test('Bayes: the disease example', () => {
    const b = bayes(R('0.01'), R('0.99'), R('0.05'))!;
    expect(String(b.posterior)).toBe('1/6');
    expect(String(b.evidence)).toBe('297/5000');
    expect(String(b.truePositive)).toBe('99/10000');
    expect(b.percent).toBe(16.6667);
    expect(b.steps).toHaveLength(5);
    expect(b.steps[4]).toContain('1/6');
    expect(String(bayes(R('1/2'), R('1'), R('0'))!.posterior)).toBe('1');
    expect(String(bayes(R('1/2'), R('1/2'), R('1/2'))!.posterior)).toBe('1/2');
    expect(bayes(R('0'), R('0'), R('0'))).toBeNull();
    expect(bayes(R('2'), R('0.9'), R('0.1'))).toBeNull();
    expect(bayes(R('0.5'), R('-0.1'), R('0.1'))).toBeNull();
  });
  test('geometric waiting time', () => {
    const g = geometricWait(R('1/6'), 3)!;
    expect(String(g.mean)).toBe('6');
    expect(String(g.variance)).toBe('30');
    expect(String(g.pExactly)).toBe('25/216');
    expect(String(g.pWithin)).toBe('91/216');
    expect(geometricWait(R('1/6'))!.pExactly).toBeNull();
    expect(String(geometricWait(R('1'), 1)!.variance)).toBe('0');
    expect(geometricWait(R('0'))).toBeNull();
    expect(geometricWait(R('3/2'))).toBeNull();
    expect(geometricWait(R('1/2'), 100_001)!.pWithin).toBeNull();
  });
  test('dice sums', () => {
    const d = diceSumDistribution(2, 6)!;
    expect(d.total).toBe(36n);
    expect(d.min).toBe(2);
    expect(d.max).toBe(12);
    expect(d.counts.map((c) => Number(c.ways))).toEqual([1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1]);
    expect(d.counts[0].sum).toBe(2);
    expect(String(probabilityOfSum(2, 6, 7))).toBe('1/6');
    expect(String(probabilityOfSum(2, 6, 4, 'atMost'))).toBe('1/6');
    expect(String(probabilityOfSum(2, 6, 11, 'atLeast'))).toBe('1/12');
    expect(String(probabilityOfSum(2, 6, 13))).toBe('0');
    expect(String(probabilityOfSum(2, 6, 1))).toBe('0');
    expect(String(probabilityOfSum(2, 6, 1, 'atLeast'))).toBe('1');
    expect(String(probabilityOfSum(2, 6, 12, 'atMost'))).toBe('1');
    expect(String(probabilityOfSum(3, 6, 10))).toBe('1/8');
    expect(String(probabilityOfSum(1, 6, 3))).toBe('1/6');
    expect(probabilityOfSum(2, 6, 7.5)).toBeNull();
  });
  test('dice distribution invariants and caps', () => {
    for (const [dice, sides] of [[1, 4], [3, 6], [4, 10], [5, 2], [10, 20]]) {
      const d = diceSumDistribution(dice, sides)!;
      expect(d.counts.reduce((s, c) => s + c.ways, 0n)).toBe(BigInt(sides) ** BigInt(dice));
      expect(d.counts.map((c) => c.ways)).toEqual([...d.counts].reverse().map((c) => c.ways));
    }
    expect(diceSumDistribution(3, 6)!.counts.find((c) => c.sum === 10)!.ways).toBe(27n);
    expect(diceSumDistribution(0, 6)).toBeNull();
    expect(diceSumDistribution(101, 2)).toBeNull();
    expect(diceSumDistribution(2, 1001)).toBeNull();
    expect(diceSumDistribution(100, 101)).toBeNull();
    const t0 = Date.now();
    expect(diceSumDistribution(50, 100)).not.toBeNull();
    expect(Date.now() - t0).toBeLessThan(1500);
  });
});

describe('sequences and series', () => {
  test('arithmetic', () => {
    const a = arithmetic({ a1: R('1'), d: R('1'), n: 100 })!;
    expect(String(a.sum)).toBe('5050');
    expect(String(a.nth)).toBe('100');
    expect(a.formula).toBe('a_n = n');
    expect(arithmetic({ a1: R('3'), d: R('2'), n: 10 })!.formula).toBe('a_n = 2n + 1');
    expect(arithmetic({ a1: R('10'), d: R('-2'), n: 6 })!.formula).toBe('a_n = -2n + 12');
    expect(arithmetic({ a1: R('5'), d: R('0'), n: 6 })!.formula).toBe('a_n = 5');
    const f = arithmetic({ a1: R('1/2'), d: R('1/3'), n: 7 })!;
    expect(String(f.nth)).toBe('5/2');
    expect(String(f.sum)).toBe('21/2');
    expect(String(arithmetic({ a1: R('4'), d: R('3'), n: 1 })!.sum)).toBe('4');
    expect(arithmetic({ a1: R('1'), d: R('1'), n: 0 })).toBeNull();
    expect(arithmetic({ a1: R('1'), d: R('1'), n: 2.5 })).toBeNull();
    expect(arithmetic({ a1: R('1'), d: R('1'), n: 1_000_001 })).toBeNull();
    expect(a.steps).toHaveLength(2);
  });
  test('geometric', () => {
    const g = geometric({ a1: R('1'), r: R('2'), n: 10 })!;
    expect(String(g.nth)).toBe('512');
    expect(String(g.sum)).toBe('1023');
    expect(g.formula).toBe('a_n = 2^(n-1)');
    expect(geometric({ a1: R('3'), r: R('2'), n: 4 })!.formula).toBe('a_n = 3·2^(n-1)');
    expect(String(geometric({ a1: R('5'), r: R('1'), n: 4 })!.sum)).toBe('20');
    const h = geometric({ a1: R('1'), r: R('1/2'), n: 4 })!;
    expect(String(h.nth)).toBe('1/8');
    expect(String(h.sum)).toBe('15/8');
    expect(h.formula).toBe('a_n = (1/2)^(n-1)');
    const neg = geometric({ a1: R('1'), r: R('-2'), n: 5 })!;
    expect(String(neg.nth)).toBe('16');
    expect(String(neg.sum)).toBe('11');
    expect(String(geometric({ a1: R('4'), r: R('0'), n: 3 })!.sum)).toBe('4');
    expect(String(geometric({ a1: R('4'), r: R('7'), n: 1 })!.sum)).toBe('4');
    expect(geometric({ a1: R('1'), r: R('2'), n: 0 })).toBeNull();
    expect(geometric({ a1: R('1'), r: R('2'), n: 5001 })).toBeNull();
    expect(geometric({ a1: R('1'), r: R('123456789/1000'), n: 2000 })).toBeNull();
  });
  test('infinite geometric series', () => {
    expect(String(geometricInfinite(R('1/2'), R('1/2')))).toBe('1');
    expect(String(geometricInfinite(R('1'), R('1/3')))).toBe('3/2');
    expect(String(geometricInfinite(R('9/10'), R('1/10')))).toBe('1');
    expect(String(geometricInfinite(R('3'), R('-1/2')))).toBe('2');
    expect(geometricInfinite(R('1'), R('1'))).toBeNull();
    expect(geometricInfinite(R('1'), R('-1'))).toBeNull();
    expect(geometricInfinite(R('1'), R('2'))).toBeNull();
    expect(String(geometricInfinite(R('0'), R('0')))).toBe('0');
  });
  test('sum formulas', () => {
    const s = sumFormulas(100)!;
    expect(s.linear).toBe(5050n);
    expect(s.squares).toBe(338350n);
    expect(s.cubes).toBe(25502500n);
    expect(s.odds).toBe(10000n);
    expect(s.formulas).toHaveLength(4);
    expect(sumFormulas(0)).toMatchObject({ linear: 0n, squares: 0n, cubes: 0n, odds: 0n });
    expect(sumFormulas(10n ** 30n)!.linear).toBe((10n ** 30n * (10n ** 30n + 1n)) / 2n);
    expect(sumFormulas(-1)).toBeNull();
    expect(sumFormulas(1.5)).toBeNull();
    expect(sumFormulas(10n ** 41n)).toBeNull();
    let lin = 0n, sq = 0n, cu = 0n;
    for (let i = 1n; i <= 40n; i++) {
      lin += i; sq += i * i; cu += i ** 3n;
      const f = sumFormulas(i)!;
      expect([f.linear, f.squares, f.cubes]).toEqual([lin, sq, cu]);
    }
  });
  test('detect arithmetic and geometric', () => {
    const a = detectSequence([2, 5, 8, 11].map((n) => Rat.of(n)))!;
    expect(a.kind).toBe('arithmetic');
    expect(a.formula).toBe('a_n = 3n - 1');
    expect(S(a.next)).toEqual(['14', '17', '20']);
    expect(S([a.params.a1, a.params.d])).toEqual(['2', '3']);
    const g = detectSequence([3, 6, 12, 24].map((n) => Rat.of(n)))!;
    expect(g.kind).toBe('geometric');
    expect(g.formula).toBe('a_n = 3·2^(n-1)');
    expect(S(g.next)).toEqual(['48', '96', '192']);
    const h = detectSequence([R('1'), R('-2'), R('4'), R('-8')])!;
    expect(h.kind).toBe('geometric');
    expect(S(h.next)).toEqual(['16', '-32', '64']);
    const c = detectSequence([5, 5, 5].map((n) => Rat.of(n)))!;
    expect(c.kind).toBe('arithmetic');
    expect(c.formula).toBe('a_n = 5');
    expect(detectSequence([1, 2, 3].map((n) => Rat.of(n)))!.kind).toBe('arithmetic');
    expect(detectSequence([1, 2, 4].map((n) => Rat.of(n)))!.kind).toBe('geometric');
    expect(S(detectSequence([R('1/2'), R('1/4'), R('1/8')])!.next)).toEqual(['1/16', '1/32', '1/64']);
    expect(S(detectSequence([R('0.5'), R('1'), R('1.5')])!.next)).toEqual(['2', '5/2', '3']);
  });
  test('detect fibonacci-like and quadratic', () => {
    const f = detectSequence([1, 1, 2, 3, 5, 8].map((n) => Rat.of(n)))!;
    expect(f.kind).toBe('fibonacci-like');
    expect(S(f.next)).toEqual(['13', '21', '34']);
    expect(f.formula).toContain('a_(n-1) + a_(n-2)');
    const l = detectSequence([2, 1, 3, 4, 7].map((n) => Rat.of(n)))!;
    expect(l.kind).toBe('fibonacci-like');
    expect(S(l.next)).toEqual(['11', '18', '29']);
    expect(detectSequence([0, 1, 1, 2].map((n) => Rat.of(n)))!.kind).toBe('fibonacci-like');
    const q = detectSequence([1, 4, 9, 16].map((n) => Rat.of(n)))!;
    expect(q.kind).toBe('quadratic');
    expect(q.formula).toBe('a_n = n^2');
    expect(S(q.next)).toEqual(['25', '36', '49']);
    const q2 = detectSequence([2, 6, 12, 20, 30].map((n) => Rat.of(n)))!;
    expect(q2.formula).toBe('a_n = n^2 + n');
    expect(S(q2.next)).toEqual(['42', '56', '72']);
    const q3 = detectSequence([1, 2, 4, 7].map((n) => Rat.of(n)))!;
    expect(q3.kind).toBe('quadratic');
    expect(q3.formula).toBe('a_n = (1/2)n^2 - (1/2)n + 1');
    expect(S(q3.next)).toEqual(['11', '16', '22']);
    const q4 = detectSequence([3, 2, 3, 6].map((n) => Rat.of(n)))!;
    expect(q4.kind).toBe('quadratic');
    expect(S(q4.next)).toEqual(['11', '18', '27']);
  });
  test('detect rejects what it cannot classify', () => {
    expect(detectSequence([])).toBeNull();
    expect(detectSequence([Rat.of(1), Rat.of(2)])).toBeNull();
    expect(detectSequence([1, 2, 4, 9].map((n) => Rat.of(n)))).toBeNull();
    expect(detectSequence([1, 1, 2].map((n) => Rat.of(n)))).toBeNull();
    expect(detectSequence([1, 3, 2, 7, 5].map((n) => Rat.of(n)))).toBeNull();
    expect(detectSequence(Array.from({ length: 51 }, (_, i) => Rat.of(i)))).toBeNull();
  });
  test('nth term from two terms', () => {
    const a = nthTermFromTwo('arithmetic', { n: 3, value: R('7') }, { n: 8, value: R('22') }, 10)!;
    expect(String(a.step)).toBe('3');
    expect(String(a.a1)).toBe('1');
    expect(String(a.nth)).toBe('28');
    expect(a.formula).toBe('a_n = 3n - 2');
    const g = nthTermFromTwo('geometric', { n: 2, value: R('6') }, { n: 4, value: R('24') }, 5)!;
    expect(String(g.step)).toBe('2');
    expect(String(g.a1)).toBe('3');
    expect(String(g.nth)).toBe('48');
    expect(g.steps[0]).toContain('positive root');
    expect(String(nthTermFromTwo('geometric', { n: 1, value: R('2') }, { n: 4, value: R('-54') }, 3)!.nth)).toBe('18');
    expect(String(nthTermFromTwo('geometric', { n: 4, value: R('24') }, { n: 2, value: R('6') }, 3)!.nth)).toBe('12');
    expect(nthTermFromTwo('geometric', { n: 1, value: R('1') }, { n: 3, value: R('-4') }, 5)).toBeNull();
    expect(nthTermFromTwo('geometric', { n: 1, value: R('1') }, { n: 3, value: R('2') }, 5)).toBeNull();
    expect(nthTermFromTwo('geometric', { n: 1, value: R('0') }, { n: 3, value: R('2') }, 5)).toBeNull();
    expect(nthTermFromTwo('arithmetic', { n: 3, value: R('7') }, { n: 3, value: R('8') }, 5)).toBeNull();
    expect(nthTermFromTwo('arithmetic', { n: 0, value: R('7') }, { n: 3, value: R('8') }, 5)).toBeNull();
    expect(nthTermFromTwo('arithmetic', { n: 1, value: R('7') }, { n: 3, value: R('8') }, 0)).toBeNull();
    expect(String(nthTermFromTwo('arithmetic', { n: 1, value: R('1') }, { n: 2, value: R('3/2') }, 5)!.nth)).toBe('3');
  });
});
