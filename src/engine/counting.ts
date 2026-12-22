/**
 * Counting, exact probability, and sequences & series.
 * Counts are bigint, probabilities are exact Rat. Conventions: a count with r > n is 0n; negative, non-integer or
 * over-cap arguments give null (never a hang). Probability functions return 0 outside their support.
 * Worked answers carry `steps`.
 */
import { Rat } from './rat';
import { powerExact } from './exponents';

const abs = (n: bigint): bigint => (n < 0n ? -n : n);
const bitLen = (n: bigint): number => (n <= 0n ? 0 : n.toString(2).length);

/** Largest n/r accepted by the binomial-family counts. */
export const COUNT_CAP = 5000;
/** Largest n for factorial and catalan. */
export const FACTORIAL_CAP = 2000;
/** Largest n for Stirling numbers and Bell numbers. */
export const STIRLING_CAP = 400;
/** Largest n for partitions. */
export const PARTITION_CAP = 200;
/** Largest n for pascalRow. */
export const PASCAL_CAP = 1000;
const PROB_BITS = 20_000;

const intIn = (n: number, max: number): boolean => Number.isInteger(n) && n >= 0 && n <= max;
const isProb = (p: Rat): boolean => p.sign() >= 0 && p.lte(Rat.ONE);
const short = (s: string): string => (s.length > 40 ? `${s.slice(0, 15)}…${s.slice(-10)} (${s.length} digits)` : s);

// ---------------------------------------------------------------------------
// Counting
// ---------------------------------------------------------------------------

/** n! for integer 0 ≤ n ≤ 2000, else null. */
export function factorial(n: number): bigint | null {
  if (!intIn(n, FACTORIAL_CAP)) return null;
  let f = 1n;
  for (let i = 2; i <= n; i++) f *= BigInt(i);
  return f;
}

/** C(n, r) = n!/(r!(n−r)!) for 0 ≤ n, r ≤ 5000 (0n when r > n). */
export function nCr(n: number, r: number): bigint | null {
  if (!intIn(n, COUNT_CAP) || !intIn(r, COUNT_CAP)) return null;
  if (r > n) return 0n;
  const k = Math.min(r, n - r);
  let c = 1n;
  for (let i = 1; i <= k; i++) c = (c * BigInt(n - k + i)) / BigInt(i);
  return c;
}

/** P(n, r) = n!/(n−r)! ordered selections, 0 ≤ n, r ≤ 5000 (0n when r > n). */
export function nPr(n: number, r: number): bigint | null {
  if (!intIn(n, COUNT_CAP) || !intIn(r, COUNT_CAP)) return null;
  if (r > n) return 0n;
  let p = 1n;
  for (let i = 0; i < r; i++) p *= BigInt(n - i);
  return p;
}

/** Combinations with repetition C(n+r−1, r): choose r from n kinds, order ignored (n = r = 0 gives 1). */
export function nCrRep(n: number, r: number): bigint | null {
  if (!intIn(n, COUNT_CAP) || !intIn(r, COUNT_CAP)) return null;
  if (n === 0) return r === 0 ? 1n : 0n;
  return nCr(n + r - 1, r);
}

/** Permutations with repetition n^r (0^0 = 1); r ≤ 100 000 and n^r below ~200 000 bits, else null. */
export function nPrRep(n: number, r: number): bigint | null {
  if (!intIn(n, 1_000_000) || !intIn(r, 100_000)) return null;
  if (n > 1 && r * Math.log2(n) > 200_000) return null;
  return BigInt(n) ** BigInt(r);
}

/** Multinomial (Σk)!/(k1!·k2!·…) for non-negative integer parts with total ≤ 5000 ([] gives 1). */
export function multinomial(parts: number[]): bigint | null {
  if (parts.some((k) => !intIn(k, COUNT_CAP))) return null;
  const total = parts.reduce((a, b) => a + b, 0);
  if (total > COUNT_CAP) return null;
  let result = 1n;
  let acc = 0;
  for (const k of parts) {
    acc += k;
    result *= nCr(acc, k)!;
  }
  return result;
}

/** Row n of Pascal's triangle, C(n,0)…C(n,n), for 0 ≤ n ≤ 1000. */
export function pascalRow(n: number): bigint[] | null {
  if (!intIn(n, PASCAL_CAP)) return null;
  const row: bigint[] = [1n];
  for (let k = 0; k < n; k++) row.push((row[k] * BigInt(n - k)) / BigInt(k + 1));
  return row;
}

/** Catalan number C(2n, n)/(n+1) for 0 ≤ n ≤ 2000. */
export function catalan(n: number): bigint | null {
  if (!intIn(n, FACTORIAL_CAP)) return null;
  return nCr(2 * n, n)! / BigInt(n + 1);
}

/** Derangements D(n): permutations with no fixed point (D(0) = 1, D(1) = 0), n ≤ 2000. */
export function derangements(n: number): bigint | null {
  if (!intIn(n, FACTORIAL_CAP)) return null;
  let d = 1n; // D(0)
  for (let i = 1; i <= n; i++) d = BigInt(i) * d + (i % 2 === 0 ? 1n : -1n);
  return d;
}

/** Stirling number of the second kind S(n, k): ways to split n items into k non-empty groups; n ≤ 400 (0n when k > n). */
export function stirling2(n: number, k: number): bigint | null {
  if (!intIn(n, STIRLING_CAP) || !intIn(k, STIRLING_CAP)) return null;
  if (k > n) return 0n;
  let row: bigint[] = [1n]; // S(0, j)
  for (let i = 1; i <= n; i++) {
    const next: bigint[] = [0n];
    for (let j = 1; j <= Math.min(i, k); j++) next.push(BigInt(j) * (row[j] ?? 0n) + row[j - 1]);
    row = next;
  }
  return row[k] ?? 0n;
}

/** Bell number B(n): ways to partition an n-set, 0 ≤ n ≤ 400. */
export function bell(n: number): bigint | null {
  if (!intIn(n, STIRLING_CAP)) return null;
  let row: bigint[] = [1n];
  for (let i = 1; i <= n; i++) {
    const next: bigint[] = [row[row.length - 1]];
    for (let j = 0; j < row.length; j++) next.push(next[j] + row[j]);
    row = next;
  }
  return row[0];
}

/** Integer partitions p(n) (Euler's pentagonal recurrence), 0 ≤ n ≤ 200. */
export function partitions(n: number): bigint | null {
  if (!intIn(n, PARTITION_CAP)) return null;
  const p: bigint[] = [1n];
  for (let m = 1; m <= n; m++) {
    let s = 0n;
    for (let k = 1; ; k++) {
      const g1 = (k * (3 * k - 1)) / 2;
      if (g1 > m) break;
      const sign = k % 2 === 1 ? 1n : -1n;
      s += sign * p[m - g1];
      const g2 = (k * (3 * k + 1)) / 2;
      if (g2 <= m) s += sign * p[m - g2];
    }
    p.push(s);
  }
  return p[n];
}

/**
 * Stars and bars: ways to give n identical items to k bins, C(n+k−1, k−1); with positive = true every bin gets at
 * least one, C(n−1, k−1). k = 0 gives 1 only for n = 0. Arguments ≤ 5000.
 */
export function starsAndBars(n: number, k: number, positive = false): bigint | null {
  if (!intIn(n, COUNT_CAP) || !intIn(k, COUNT_CAP)) return null;
  if (k === 0) return n === 0 ? 1n : 0n;
  if (positive) return n < k ? 0n : nCr(n - 1, k - 1);
  return nCr(n + k - 1, k - 1);
}

export type CountKind = 'factorial' | 'nCr' | 'nPr' | 'nCrRep' | 'nPrRep' | 'multinomial' | 'catalan' | 'derangements' | 'stirling2' | 'bell' | 'partitions' | 'starsAndBars';

/**
 * One-line explanation with the value, e.g. explainCount('nCr', 52, 5) → 'C(52,5) = 52! / (5!·47!) = 2598960'.
 * args are the function's arguments (multinomial: the parts). null if the arguments are invalid for that count.
 */
export function explainCount(kind: CountKind, ...args: number[]): string | null {
  const [a, b] = args;
  const v = (x: bigint | null): string | null => (x === null ? null : short(x.toString()));
  switch (kind) {
    case 'factorial': { const r = v(factorial(a)); return r && (a <= 1 ? `${a}! = 1` : `${a}! = ${a <= 8 ? Array.from({ length: a }, (_, i) => a - i).join('·') : `${a}·${a - 1}·…·1`} = ${r}`); }
    case 'nCr': { const r = v(nCr(a, b)); return r && (b > a ? `C(${a},${b}) = 0 because ${b} > ${a}` : `C(${a},${b}) = ${a}! / (${b}!·${a - b}!) = ${r}`); }
    case 'nPr': { const r = v(nPr(a, b)); return r && (b > a ? `P(${a},${b}) = 0 because ${b} > ${a}` : `P(${a},${b}) = ${a}! / ${a - b}! = ${r}`); }
    case 'nCrRep': { const r = v(nCrRep(a, b)); return r && `C(${a}+${b}−1, ${b}) = ${r} (${b} picks from ${a} kinds, repeats allowed, order ignored)`; }
    case 'nPrRep': { const r = v(nPrRep(a, b)); return r && `${a}^${b} = ${r} (${b} ordered picks from ${a} kinds, repeats allowed)`; }
    case 'multinomial': { const r = v(multinomial(args)); return r && `${args.reduce((x, y) => x + y, 0)}! / (${args.map((k) => `${k}!`).join('·')}) = ${r}`; }
    case 'catalan': { const r = v(catalan(a)); return r && `C_${a} = C(${2 * a},${a}) / ${a + 1} = ${r}`; }
    case 'derangements': { const r = v(derangements(a)); return r && (a === 0 ? 'D(0) = 1' : `D(${a}) = ${a}·D(${a - 1}) ${a % 2 === 0 ? '+' : '−'} 1 = ${r} (no item stays in place)`); }
    case 'stirling2': { const r = v(stirling2(a, b)); return r && `S(${a},${b}) = ${b}·S(${a - 1},${b}) + S(${a - 1},${b - 1}) = ${r} (${a} items into ${b} non-empty groups)`; }
    case 'bell': { const r = v(bell(a)); return r && `B(${a}) = Σ S(${a},k) = ${r} (set partitions)`; }
    case 'partitions': { const r = v(partitions(a)); return r && `p(${a}) = ${r} (ways to write ${a} as a sum of positive integers, order ignored)`; }
    case 'starsAndBars': { const r = v(starsAndBars(a, b)); return r && `C(${a}+${b}−1, ${b}−1) = ${r} (${a} identical items into ${b} bins)`; }
    default: return null;
  }
}

/** One term k of (a·x + b)^n: coef·x^xPow (the b factor has power yPow = n − k); coef = C(n,k)·a^k·b^(n−k). */
export interface BinomialTerm { coef: Rat; binomial: bigint; xPow: number; yPow: number }

const coefText = (c: Rat): string => (c.isInt() ? `${c.n}` : `(${c.n}/${c.d})`);

/**
 * Expands (a·x + b)^n for 0 ≤ n ≤ 200 by the binomial theorem. `terms` runs from x^n down to x^0 and includes zero
 * coefficients (when a or b is 0); `text` is the formatted polynomial without them, e.g. '8x^3 + 36x^2 + 54x + 27'.
 */
export function binomialExpand(a: Rat, b: Rat, n: number): { terms: BinomialTerm[]; text: string; steps: string[] } | null {
  if (!intIn(n, 200)) return null;
  const row = pascalRow(n)!;
  const terms: BinomialTerm[] = [];
  for (let k = n; k >= 0; k--) {
    const coef = Rat.of(row[k]).mul(a.pow(k)).mul(b.pow(n - k));
    terms.push({ coef, binomial: row[k], xPow: k, yPow: n - k });
  }
  let text = '';
  for (const t of terms) {
    if (t.coef.n === 0n) continue;
    const mag = t.coef.abs();
    const x = t.xPow === 0 ? '' : t.xPow === 1 ? 'x' : `x^${t.xPow}`;
    const body = t.xPow > 0 && mag.eq(Rat.ONE) ? x : `${coefText(mag)}${x}`;
    text += text === '' ? `${t.coef.n < 0n ? '-' : ''}${body}` : ` ${t.coef.n < 0n ? '-' : '+'} ${body}`;
  }
  if (text === '') text = '0';
  const steps = [
    `(${coefText(a)}x ${b.n < 0n ? '−' : '+'} ${coefText(b.abs())})^${n} = Σ C(${n},k)·(${coefText(a)}x)^k·(${coefText(b)})^(${n}−k)`,
    `binomial coefficients: ${row.map(String).join(', ')}`,
    `= ${text}`,
  ];
  return { terms, text, steps };
}

// ---------------------------------------------------------------------------
// Probability (exact)
// ---------------------------------------------------------------------------

/** P(X = k) for X ~ Binomial(n, p): C(n,k)·p^k·(1−p)^(n−k); 0 outside 0..k..n. p ∈ [0,1], n ≤ 2000, else null. */
export function binomialPmf(n: number, k: number, p: Rat): Rat | null {
  if (!intIn(n, 2000) || !Number.isInteger(k) || !isProb(p) || n * bitLen(p.d) > PROB_BITS) return null;
  if (k < 0 || k > n) return Rat.ZERO;
  const a = p.n, b = p.d, q = b - a;
  return Rat.of(nCr(n, k)! * a ** BigInt(k) * q ** BigInt(n - k), b ** BigInt(n));
}

function binomialSum(n: number, lo: number, hi: number, p: Rat): Rat {
  const a = p.n, b = p.d, q = b - a;
  let num = 0n;
  let c = 1n; // C(n, i)
  for (let i = 0; i <= hi; i++) {
    if (i >= lo) num += c * a ** BigInt(i) * q ** BigInt(n - i);
    c = (c * BigInt(n - i)) / BigInt(i + 1);
  }
  return Rat.of(num, b ** BigInt(n));
}

/** P(X ≤ k) for X ~ Binomial(n, p) (0 for k < 0, 1 for k ≥ n). Same limits as binomialPmf. */
export function binomialCdfAtMost(n: number, k: number, p: Rat): Rat | null {
  if (!intIn(n, 2000) || !Number.isInteger(k) || !isProb(p) || n * bitLen(p.d) > PROB_BITS) return null;
  if (k < 0) return Rat.ZERO;
  if (k >= n) return Rat.ONE;
  return binomialSum(n, 0, k, p);
}

/** P(X ≥ k) for X ~ Binomial(n, p). Same limits as binomialPmf. */
export function binomialCdfAtLeast(n: number, k: number, p: Rat): Rat | null {
  if (!intIn(n, 2000) || !Number.isInteger(k) || !isProb(p) || n * bitLen(p.d) > PROB_BITS) return null;
  if (k <= 0) return Rat.ONE;
  if (k > n) return Rat.ZERO;
  return binomialSum(n, k, n, p);
}

/** Hypergeometric P(k successes in n draws without replacement from N with K successes). N ≤ 5000; 0 outside the support. */
export function hypergeometric(N: number, K: number, n: number, k: number): Rat | null {
  if (!intIn(N, COUNT_CAP) || !intIn(K, N) || !intIn(n, N) || !Number.isInteger(k)) return null;
  if (k < 0 || k > K || n - k < 0 || n - k > N - K) return Rat.ZERO;
  return Rat.of(nCr(K, k)! * nCr(N - K, n - k)!, nCr(N, n)!);
}

/** P(at least one success in `trials` independent tries) = 1 − (1−p)^trials. p ∈ [0,1]; trials ≤ 100 000 and a result below ~20 000 bits. */
export function atLeastOne(p: Rat, trials: number): Rat | null {
  if (!intIn(trials, 100_000) || !isProb(p) || trials * bitLen(p.d) > PROB_BITS) return null;
  return Rat.ONE.sub(Rat.ONE.sub(p).pow(trials));
}

/**
 * Birthday problem: probability that among n people at least two share a birthday (days equally likely), exact.
 * 0 for n ≤ 1, exactly 1 for n > days. Limits: n ≤ 1000, 1 ≤ days ≤ 1 000 000, else null. birthday(23) ≈ 0.5073.
 */
export function birthday(n: number, days = 365): Rat | null {
  if (!intIn(n, 1000) || !Number.isInteger(days) || days < 1 || days > 1_000_000) return null;
  if (n <= 1) return Rat.ZERO;
  if (n > days) return Rat.ONE;
  let num = 1n;
  for (let i = 0; i < n; i++) num *= BigInt(days - i);
  const den = BigInt(days) ** BigInt(n);
  return Rat.of(den - num, den);
}

/** Smallest group size whose birthday-match probability reaches `target` (0..1), exact. days ≤ 10 000, else null. */
export function birthdayThreshold(target: Rat, days = 365): number | null {
  if (!isProb(target) || !Number.isInteger(days) || days < 1 || days > 10_000) return null;
  if (target.eq(Rat.ONE)) return days + 1;
  let num = 1n, den = 1n; // P(no match) = num/den
  for (let n = 0; n <= days; n++) {
    if ((den - num) * target.d >= target.n * den) return n;
    num *= BigInt(days - n);
    den *= BigInt(days);
  }
  return days + 1;
}

export interface DistributionCheck { valid: boolean; totalP: Rat; problem?: string }

/** Checks that every p is in [0,1] and the probabilities sum to exactly 1; `totalP` is the actual sum. */
export function validateDistribution(outcomes: { value: Rat; p: Rat }[]): DistributionCheck {
  const totalP = outcomes.reduce((s, o) => s.add(o.p), Rat.ZERO);
  if (outcomes.some((o) => !isProb(o.p))) return { valid: false, totalP, problem: 'every probability must be between 0 and 1' };
  if (!totalP.eq(Rat.ONE)) return { valid: false, totalP, problem: `probabilities add up to ${totalP}, not 1` };
  return { valid: true, totalP };
}

/**
 * Mean, variance and standard deviation of a discrete distribution. When the probabilities are not a valid
 * distribution (see validateDistribution) `valid` is false, `totalP` is the actual sum and mean/variance/stdDev are
 * null. null for an empty list or more than 1000 outcomes.
 */
export function expectedValue(outcomes: { value: Rat; p: Rat }[]): {
  valid: boolean; totalP: Rat; problem?: string; mean: Rat | null; variance: Rat | null; stdDev: number | null; steps: string[];
} | null {
  if (outcomes.length === 0 || outcomes.length > 1000) return null;
  const chk = validateDistribution(outcomes);
  if (!chk.valid) return { ...chk, mean: null, variance: null, stdDev: null, steps: [chk.problem ?? 'invalid distribution'] };
  const mean = outcomes.reduce((s, o) => s.add(o.value.mul(o.p)), Rat.ZERO);
  const ex2 = outcomes.reduce((s, o) => s.add(o.value.mul(o.value).mul(o.p)), Rat.ZERO);
  const variance = ex2.sub(mean.mul(mean));
  const shown = outcomes.slice(0, 8).map((o) => `${o.value}·${o.p}`).join(' + ') + (outcomes.length > 8 ? ' + …' : '');
  return {
    valid: true, totalP: chk.totalP, mean, variance, stdDev: Math.sqrt(variance.toNumber()),
    steps: [`E[X] = Σ x·p = ${shown} = ${mean}`, `E[X²] = ${ex2}`, `Var(X) = E[X²] − E[X]² = ${ex2} − (${mean})² = ${variance}`],
  };
}

/** P(A|B) = P(A∧B)/P(B). null when P(B) = 0 or the numbers are not probabilities with P(A∧B) ≤ P(B). */
export function conditional(pAandB: Rat, pB: Rat): Rat | null {
  if (pB.n === 0n || !isProb(pB) || !isProb(pAandB) || pAandB.gt(pB)) return null;
  return pAandB.div(pB);
}

/**
 * Bayes' rule for a test: prior P(D), likelihood = sensitivity P(+|D), falsePositive = P(+|¬D).
 * posterior = P(D|+) = prior·sens / (prior·sens + (1−prior)·fp). null for non-probabilities or when P(+) = 0.
 */
export function bayes(prior: Rat, likelihood: Rat, falsePositive: Rat): {
  posterior: Rat; evidence: Rat; truePositive: Rat; falsePositiveJoint: Rat; percent: number; steps: string[];
} | null {
  if (!isProb(prior) || !isProb(likelihood) || !isProb(falsePositive)) return null;
  const tp = prior.mul(likelihood);
  const fp = Rat.ONE.sub(prior).mul(falsePositive);
  const evidence = tp.add(fp);
  if (evidence.n === 0n) return null;
  const posterior = tp.div(evidence);
  return {
    posterior, evidence, truePositive: tp, falsePositiveJoint: fp, percent: Math.round(posterior.toNumber() * 1e6) / 1e4,
    steps: [
      `P(D) = ${prior}, P(+|D) = ${likelihood}, P(+|¬D) = ${falsePositive}`,
      `P(D∧+) = ${prior}·${likelihood} = ${tp}`,
      `P(¬D∧+) = ${Rat.ONE.sub(prior)}·${falsePositive} = ${fp}`,
      `P(+) = ${tp} + ${fp} = ${evidence}`,
      `P(D|+) = ${tp} / ${evidence} = ${posterior} ≈ ${Math.round(posterior.toNumber() * 1e6) / 1e4} %`,
    ],
  };
}

/**
 * Waiting time until the first success with success probability p (0 < p ≤ 1): mean 1/p, variance (1−p)/p².
 * With k ≥ 1 also P(first success on try k) and P(success within k tries). k ≤ 100 000, else those two are null.
 */
export function geometricWait(p: Rat, k = 0): {
  mean: Rat; variance: Rat; pExactly: Rat | null; pWithin: Rat | null; steps: string[];
} | null {
  if (p.sign() <= 0 || p.gt(Rat.ONE)) return null;
  const q = Rat.ONE.sub(p);
  const mean = p.inv();
  const variance = q.div(p.mul(p));
  let pExactly: Rat | null = null, pWithin: Rat | null = null;
  const steps = [`mean = 1/p = ${mean}`, `variance = (1−p)/p² = ${variance}`];
  if (intIn(k, 100_000) && k >= 1 && k * (bitLen(p.n) + bitLen(p.d)) <= PROB_BITS) {
    pExactly = q.pow(k - 1).mul(p);
    pWithin = Rat.ONE.sub(q.pow(k));
    steps.push(`P(first success on try ${k}) = (1−p)^${k - 1}·p = ${pExactly}`, `P(within ${k} tries) = 1 − (1−p)^${k} = ${pWithin}`);
  }
  return { mean, variance, pExactly, pWithin, steps };
}

/**
 * Exact distribution of the sum of `dice` fair dice with `sides` faces: counts[i] = ways to roll sum i + dice.
 * Limits: dice ≤ 100, sides ≤ 1000, dice·sides ≤ 10 000, else null.
 */
export function diceSumDistribution(dice: number, sides: number): {
  min: number; max: number; total: bigint; counts: { sum: number; ways: bigint }[];
} | null {
  if (!Number.isInteger(dice) || !Number.isInteger(sides) || dice < 1 || sides < 1 || dice > 100 || sides > 1000 || dice * sides > 10_000) return null;
  const size = dice * sides;
  let dist: bigint[] = [1n];
  for (let d = 1; d <= dice; d++) {
    const len = d * sides + 1;
    const next: bigint[] = new Array<bigint>(len).fill(0n);
    let win = 0n;
    for (let s = 1; s < len; s++) {
      if (s - 1 < dist.length) win += dist[s - 1];
      if (s - 1 - sides >= 0 && s - 1 - sides < dist.length) win -= dist[s - 1 - sides];
      next[s] = win;
    }
    dist = next;
  }
  const counts: { sum: number; ways: bigint }[] = [];
  for (let s = dice; s <= size; s++) counts.push({ sum: s, ways: dist[s] });
  return { min: dice, max: size, total: BigInt(sides) ** BigInt(dice), counts };
}

/** P(sum = / ≤ / ≥ `sum`) for `dice` fair `sides`-sided dice, exact (same limits as diceSumDistribution). */
export function probabilityOfSum(dice: number, sides: number, sum: number, mode: 'exactly' | 'atMost' | 'atLeast' = 'exactly'): Rat | null {
  const d = diceSumDistribution(dice, sides);
  if (!d || !Number.isInteger(sum)) return null;
  let ways = 0n;
  for (const c of d.counts) {
    if (mode === 'exactly' ? c.sum === sum : mode === 'atMost' ? c.sum <= sum : c.sum >= sum) ways += c.ways;
  }
  return Rat.of(ways, d.total);
}

// ---------------------------------------------------------------------------
// Sequences and series
// ---------------------------------------------------------------------------

const MAX_TERMS = 1_000_000;

const ratText = (r: Rat): string => (r.isInt() && r.n >= 0n ? `${r}` : `(${r})`);

/** 'A·n^2 + B·n + C' style text for coefficients from highest degree down, variable n. */
function polyText(coefs: Rat[]): string {
  let out = '';
  const top = coefs.length - 1;
  coefs.forEach((c, i) => {
    if (c.n === 0n) return;
    const deg = top - i;
    const mag = c.abs();
    const v = deg === 0 ? '' : deg === 1 ? 'n' : `n^${deg}`;
    const body = deg > 0 && mag.eq(Rat.ONE) ? v : `${mag.isInt() ? mag : `(${mag})`}${v}`;
    out += out === '' ? `${c.n < 0n ? '-' : ''}${body}` : ` ${c.n < 0n ? '-' : '+'} ${body}`;
  });
  return out || '0';
}

/** Arithmetic sequence: nth = a1 + (n−1)d, sum of the first n = n(a1 + nth)/2. 1 ≤ n ≤ 1 000 000, else null. */
export function arithmetic(o: { a1: Rat; d: Rat; n: number }): { nth: Rat; sum: Rat; formula: string; steps: string[] } | null {
  const { a1, d, n } = o;
  if (!Number.isInteger(n) || n < 1 || n > MAX_TERMS) return null;
  const nth = a1.add(d.mul(Rat.of(n - 1)));
  const sum = Rat.of(n).mul(a1.add(nth)).div(Rat.of(2));
  return {
    nth, sum, formula: `a_n = ${polyText([d, a1.sub(d)])}`,
    steps: [
      `a_n = a_1 + (n−1)d = ${a1} + ${n - 1}·${ratText(d)} = ${nth}`,
      `S_n = n(a_1 + a_n)/2 = ${n}·(${a1} + ${nth})/2 = ${sum}`,
    ],
  };
}

/**
 * Geometric sequence: nth = a1·r^(n−1), sum of the first n = a1(1−r^n)/(1−r) (n·a1 when r = 1).
 * 1 ≤ n ≤ 5000 and r^n below ~20 000 bits, else null.
 */
export function geometric(o: { a1: Rat; r: Rat; n: number }): { nth: Rat; sum: Rat; formula: string; steps: string[] } | null {
  const { a1, r, n } = o;
  if (!Number.isInteger(n) || n < 1 || n > 5000 || n * (bitLen(abs(r.n)) + bitLen(r.d)) > PROB_BITS) return null;
  const nth = a1.mul(r.pow(n - 1));
  const sum = r.eq(Rat.ONE) ? a1.mul(Rat.of(n)) : a1.mul(Rat.ONE.sub(r.pow(n))).div(Rat.ONE.sub(r));
  return {
    nth, sum, formula: `a_n = ${a1.eq(Rat.ONE) ? '' : `${ratText(a1)}·`}${ratText(r)}^(n-1)`,
    steps: [
      `a_n = a_1·r^(n−1) = ${a1}·${ratText(r)}^${n - 1} = ${nth}`,
      r.eq(Rat.ONE) ? `r = 1, so S_n = n·a_1 = ${sum}` : `S_n = a_1(1 − r^n)/(1 − r) = ${a1}·(1 − ${ratText(r)}^${n})/(1 − ${ratText(r)}) = ${sum}`,
    ],
  };
}

/** Sum of the infinite geometric series a1 + a1·r + … = a1/(1−r) when |r| < 1, else null (diverges). */
export function geometricInfinite(a1: Rat, r: Rat): Rat | null {
  return r.abs().lt(Rat.ONE) ? a1.div(Rat.ONE.sub(r)) : null;
}

/** Closed forms for 1+…+n, 1²+…+n², 1³+…+n³ and the first n odd numbers. n a non-negative integer (≤ 10^40). */
export function sumFormulas(n: number | bigint): {
  linear: bigint; squares: bigint; cubes: bigint; odds: bigint; formulas: string[]; steps: string[];
} | null {
  if (typeof n === 'number' && !Number.isSafeInteger(n)) return null;
  const N = BigInt(n);
  if (N < 0n || N > 10n ** 40n) return null;
  const linear = (N * (N + 1n)) / 2n;
  const squares = (N * (N + 1n) * (2n * N + 1n)) / 6n;
  return {
    linear, squares, cubes: linear * linear, odds: N * N,
    formulas: ['Σ i = n(n+1)/2', 'Σ i² = n(n+1)(2n+1)/6', 'Σ i³ = (n(n+1)/2)²', 'Σ (2i−1) = n²'],
    steps: [
      `1 + 2 + … + ${N} = ${N}·${N + 1n}/2 = ${linear}`,
      `1² + … + ${N}² = ${N}·${N + 1n}·${2n * N + 1n}/6 = ${squares}`,
      `1³ + … + ${N}³ = (${linear})² = ${linear * linear}`,
    ],
  };
}

export interface SequenceGuess {
  kind: 'arithmetic' | 'geometric' | 'quadratic' | 'fibonacci-like';
  /** Closed form (or recurrence) with n starting at 1. */
  formula: string;
  /** The next three terms. */
  next: Rat[];
  /** a1/d, a1/r, A/B/C (a_n = A n² + B n + C) or a1/a2. */
  params: Record<string, Rat>;
  steps: string[];
}

/**
 * Recognises a sequence (first term = index 1) as arithmetic, geometric, fibonacci-like (a_n = a_(n−1) + a_(n−2))
 * or quadratic, in that order of preference, and predicts the next three terms. Needs ≥ 3 terms (≥ 4 for
 * fibonacci-like and quadratic so one term confirms the pattern), at most 50. null when nothing fits.
 */
export function detectSequence(values: Rat[]): SequenceGuess | null {
  const m = values.length;
  if (m < 3 || m > 50) return null;
  const v = values;
  const extend = (step: (hist: Rat[]) => Rat): Rat[] => {
    const h = [...v];
    for (let i = 0; i < 3; i++) h.push(step(h));
    return h.slice(m);
  };
  const d = v[1].sub(v[0]);
  if (v.every((x, i) => i === 0 || x.sub(v[i - 1]).eq(d))) {
    return {
      kind: 'arithmetic', formula: `a_n = ${polyText([d, v[0].sub(d)])}`, params: { a1: v[0], d },
      next: extend((h) => h[h.length - 1].add(d)),
      steps: [`differences are all ${d}`, `a_n = a_1 + (n−1)d = ${v[0]} + (n−1)·${ratText(d)}`],
    };
  }
  if (v[0].n !== 0n) {
    const r = v[1].div(v[0]);
    if (v.every((x, i) => i === 0 || x.eq(v[i - 1].mul(r)))) {
      return {
        kind: 'geometric', formula: `a_n = ${v[0].eq(Rat.ONE) ? '' : `${ratText(v[0])}·`}${ratText(r)}^(n-1)`, params: { a1: v[0], r },
        next: extend((h) => h[h.length - 1].mul(r)),
        steps: [`ratios are all ${r}`, `a_n = a_1·r^(n−1) = ${v[0]}·${ratText(r)}^(n−1)`],
      };
    }
  }
  if (m >= 4 && v.every((x, i) => i < 2 || x.eq(v[i - 1].add(v[i - 2])))) {
    return {
      kind: 'fibonacci-like', formula: `a_n = a_(n-1) + a_(n-2), a_1 = ${v[0]}, a_2 = ${v[1]}`, params: { a1: v[0], a2: v[1] },
      next: extend((h) => h[h.length - 1].add(h[h.length - 2])),
      steps: [`each term is the sum of the previous two (${v[2]} = ${v[1]} + ${v[0]}, …)`],
    };
  }
  if (m >= 4) {
    const d1 = v.slice(1).map((x, i) => x.sub(v[i]));
    const d2 = d1.slice(1).map((x, i) => x.sub(d1[i]));
    if (d2.every((x) => x.eq(d2[0])) && d2[0].n !== 0n) {
      const A = d2[0].div(Rat.of(2));
      const B = d1[0].sub(A.mul(Rat.of(3)));
      const C = v[0].sub(A).sub(B);
      const at = (n: number) => A.mul(Rat.of(n * n)).add(B.mul(Rat.of(n))).add(C);
      return {
        kind: 'quadratic', formula: `a_n = ${polyText([A, B, C])}`, params: { A, B, C },
        next: [at(m + 1), at(m + 2), at(m + 3)],
        steps: [`first differences: ${d1.join(', ')}`, `second differences are all ${d2[0]}, so A = ${A}`, `B = ${B}, C = ${C}`],
      };
    }
  }
  return null;
}

/**
 * Finds the formula of an arithmetic or geometric sequence from two known terms p1, p2 (distinct indices ≥ 1, ≤ 1 000 000)
 * and evaluates term `target`. Geometric: a_j/a_i = r^(j−i) must have an exact rational root (an even gap gives ±r;
 * the positive one is used and the steps mention it); terms must be non-zero; target ≤ 5000. null otherwise.
 */
export function nthTermFromTwo(
  kind: 'arithmetic' | 'geometric',
  p1: { n: number; value: Rat },
  p2: { n: number; value: Rat },
  target: number,
): { a1: Rat; step: Rat; nth: Rat; formula: string; steps: string[] } | null {
  const ok = (x: number) => Number.isInteger(x) && x >= 1 && x <= MAX_TERMS;
  if (!ok(p1.n) || !ok(p2.n) || !ok(target) || p1.n === p2.n) return null;
  const gap = p2.n - p1.n;
  const steps: string[] = [];
  if (kind === 'arithmetic') {
    const d = p2.value.sub(p1.value).div(Rat.of(gap));
    const a1 = p1.value.sub(d.mul(Rat.of(p1.n - 1)));
    const nth = a1.add(d.mul(Rat.of(target - 1)));
    steps.push(`d = (a_${p2.n} − a_${p1.n})/(${p2.n} − ${p1.n}) = ${d}`, `a_1 = a_${p1.n} − ${p1.n - 1}d = ${a1}`, `a_${target} = ${a1} + ${target - 1}·${ratText(d)} = ${nth}`);
    return { a1, step: d, nth, formula: `a_n = ${polyText([d, a1.sub(d)])}`, steps };
  }
  if (p1.value.n === 0n || p2.value.n === 0n || target > 5000) return null;
  const ratio = p2.value.div(p1.value);
  const g = Math.abs(gap);
  const root = powerExact(ratio.sign() < 0 ? ratio.neg() : ratio, Rat.of(1, g));
  if (root.kind !== 'rat' || !root.exact) return null;
  let r = root.exact;
  if (ratio.sign() < 0) {
    if (g % 2 === 0) return null;
    r = r.neg();
  }
  if (gap < 0) r = r.inv();
  if (r.n === 0n) return null;
  const a1 = p1.value.div(r.pow(p1.n - 1));
  const nth = a1.mul(r.pow(target - 1));
  steps.push(`r^${g} = ${gap > 0 ? ratio : ratio.inv()}, so r = ${r}${g % 2 === 0 ? ` (or −${r}; the positive root is used)` : ''}`, `a_1 = a_${p1.n}/r^${p1.n - 1} = ${a1}`, `a_${target} = ${a1}·${ratText(r)}^${target - 1} = ${nth}`);
  return { a1, step: r, nth, formula: `a_n = ${a1.eq(Rat.ONE) ? '' : `${ratText(a1)}·`}${ratText(r)}^(n-1)`, steps };
}
