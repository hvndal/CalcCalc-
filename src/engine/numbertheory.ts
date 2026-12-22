/**
 * Number theory, modular arithmetic, bases/bits and number curiosities on bigint.
 * Pure and exact: no floats for integer maths. Anything that could run for a long time is capped and
 * answers null (or a flagged partial result) instead of hanging. Worked answers carry `steps`.
 */
import { gcd, lcm } from './rat';
import { modPow, modInv, primeFactors } from './lab';

export interface PrimePower { p: bigint; e: number }

const abs = (n: bigint): bigint => (n < 0n ? -n : n);
const bitLen = (n: bigint): number => (n <= 0n ? 0 : n.toString(2).length);
const mod = (a: bigint, m: bigint): bigint => ((a % m) + m) % m;

/** Largest n that `factorize` & friends accept (Pollard rho stays fast below this). */
export const FACTOR_CAP = 10n ** 20n;
/** Largest n for `divisorsOf` (it lists every divisor). */
export const DIVISOR_CAP = 10n ** 12n;
/** Sieve limit for `primesUpTo` / `primeCount`. */
export const SIEVE_CAP = 10_000_000;

// ---------------------------------------------------------------------------
// Integer roots, factoring
// ---------------------------------------------------------------------------

/** floor(n^(1/k)) for n ≥ 0, k ≥ 1 (Newton on bigint, never via floats). Throws RangeError otherwise. */
export function iroot(n: bigint, k: number): bigint {
  if (n < 0n || !Number.isInteger(k) || k < 1) throw new RangeError('iroot needs n ≥ 0 and k ≥ 1');
  if (n < 2n || k === 1) return n;
  const K = BigInt(k);
  let x = 1n << BigInt(Math.ceil(bitLen(n) / k));
  for (;;) {
    const y = ((K - 1n) * x + n / x ** (K - 1n)) / K;
    if (y >= x) return x;
    x = y;
  }
}

/** Prime factorisation in ascending order ([] for 1); null for n < 1 or n > FACTOR_CAP (10^20). */
export function factorize(n: bigint): PrimePower[] | null {
  if (n < 1n || n > FACTOR_CAP) return null;
  return n === 1n ? [] : primeFactors(n);
}

// ---------------------------------------------------------------------------
// gcd / lcm / extended Euclid
// ---------------------------------------------------------------------------

/** One Euclid line: a = q·b + r. */
export interface EuclidStep { a: bigint; b: bigint; q: bigint; r: bigint }

/**
 * Euclid's algorithm on |a|, |b| (larger first, so every row has a ≥ b). gcd(0, 0) = 0; lcm is 0 when either is 0.
 * `steps` is empty when one side is 0.
 */
export function gcdSteps(a: bigint, b: bigint): { gcd: bigint; lcm: bigint; steps: EuclidStep[] } {
  let x = abs(a), y = abs(b);
  if (x < y) [x, y] = [y, x];
  const steps: EuclidStep[] = [];
  while (y !== 0n) {
    const q = x / y, r = x % y;
    steps.push({ a: x, b: y, q, r });
    x = y;
    y = r;
  }
  return { gcd: x, lcm: lcm(a, b), steps };
}

/** gcd of a list; 0 for an empty list. */
export function gcdMany(list: bigint[]): bigint {
  return list.reduce((g, v) => gcd(g, v), 0n);
}

/** lcm of a list; 1 for an empty list, 0 if any entry is 0. */
export function lcmMany(list: bigint[]): bigint {
  return list.reduce((l, v) => lcm(l, v), 1n);
}

/** One row of the extended-Euclid table: r = a·x + b·y (q is null for the two seed rows). */
export interface ExtGcdRow { q: bigint | null; r: bigint; x: bigint; y: bigint }

/**
 * Extended Euclid: a·x + b·y = gcd(a, b) (gcd ≥ 0, works for negative / zero inputs; gcd(0,0) → x = y = 0).
 * `table` is the iterative remainder table, `steps` the human working (divisions, then back-substitution).
 */
export function extendedGcd(a: bigint, b: bigint): { gcd: bigint; x: bigint; y: bigint; table: ExtGcdRow[]; steps: string[] } {
  let [r0, r1] = [a, b];
  let [x0, x1] = [1n, 0n];
  let [y0, y1] = [0n, 1n];
  const table: ExtGcdRow[] = [{ q: null, r: r0, x: x0, y: y0 }, { q: null, r: r1, x: x1, y: y1 }];
  const steps: string[] = [];
  while (r1 !== 0n) {
    const q = r0 / r1;
    const r2 = r0 - q * r1;
    steps.push(`${r0} = ${q}·${r1} + ${r2}`);
    [r0, r1] = [r1, r2];
    [x0, x1] = [x1, x0 - q * x1];
    [y0, y1] = [y1, y0 - q * y1];
    table.push({ q, r: r1, x: x1, y: y1 });
  }
  let g = r0, x = x0, y = y0;
  if (g < 0n) { g = -g; x = -x; y = -y; }
  if (g === 0n) { x = 0n; y = 0n; }
  for (let i = 2; i < table.length - 1; i++) {
    const t = table[i];
    steps.push(`${t.r} = ${a}·(${t.x}) + ${b}·(${t.y})`);
  }
  steps.push(`gcd = ${g} = ${a}·(${x}) + ${b}·(${y})`);
  return { gcd: g, x, y, table, steps };
}

// ---------------------------------------------------------------------------
// Primes and arithmetic functions
// ---------------------------------------------------------------------------

const MR_BASES = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n, 41n, 43n, 47n, 53n, 59n, 61n, 67n, 71n];
const MAX_PRIME_BITS = 4096;

function isPrimeBig(n: bigint): boolean {
  if (n < 2n) return false;
  for (const p of MR_BASES) {
    if (n === p) return true;
    if (n % p === 0n) return false;
  }
  let d = n - 1n;
  let s = 0;
  while ((d & 1n) === 0n) { d >>= 1n; s++; }
  witness: for (const a of MR_BASES) {
    let x = modPow(a, d, n);
    if (x === 1n || x === n - 1n) continue;
    for (let i = 1; i < s; i++) {
      x = (x * x) % n;
      if (x === n - 1n) continue witness;
    }
    return false;
  }
  return true;
}

/**
 * Miller–Rabin with the first 20 prime bases: deterministic (a proof) for every n < 3.3·10^24, so all 64-bit
 * integers; above that it is probabilistic with no known counterexample (error < 4^-20). null above 4096 bits.
 */
export function isPrime(n: bigint): boolean | null {
  return bitLen(n) > MAX_PRIME_BITS ? null : isPrimeBig(n);
}

/** Smallest prime > n (2 for n < 2); null above 1024 bits. */
export function nextPrime(n: bigint): bigint | null {
  if (bitLen(n) > 1024) return null;
  if (n < 2n) return 2n;
  let c = n + 1n;
  if ((c & 1n) === 0n) c += 1n;
  while (!isPrimeBig(c)) c += 2n;
  return c;
}

/** Largest prime < n; null when there is none (n ≤ 2) or above 1024 bits. */
export function prevPrime(n: bigint): bigint | null {
  if (n <= 2n || bitLen(n) > 1024) return null;
  if (n === 3n) return 2n;
  let c = n - 1n;
  if ((c & 1n) === 0n) c -= 1n;
  while (c > 2n && !isPrimeBig(c)) c -= 2n;
  return c;
}

function sieve(limit: number): Uint8Array {
  const comp = new Uint8Array(limit + 1);
  for (let i = 2; i * i <= limit; i++) {
    if (comp[i]) continue;
    for (let j = i * i; j <= limit; j += i) comp[j] = 1;
  }
  return comp;
}

/**
 * Primes ≤ n by sieve (n ≤ 10^7, else null). `primes` holds at most `cap` of them (default 1000),
 * `count` is the true total and `truncated` says whether the list was cut.
 */
export function primesUpTo(n: number, cap = 1000): { primes: number[]; count: number; truncated: boolean } | null {
  if (!Number.isInteger(n) || n < 0 || n > SIEVE_CAP) return null;
  const comp = sieve(n);
  const primes: number[] = [];
  let count = 0;
  for (let i = 2; i <= n; i++) {
    if (comp[i]) continue;
    count++;
    if (primes.length < cap) primes.push(i);
  }
  return { primes, count, truncated: count > primes.length };
}

/** π(n): number of primes ≤ n, for integer 0 ≤ n ≤ 10^7 (else null). */
export function primeCount(n: number): number | null {
  if (!Number.isInteger(n) || n < 0 || n > SIEVE_CAP) return null;
  const comp = sieve(n);
  let count = 0;
  for (let i = 2; i <= n; i++) if (!comp[i]) count++;
  return count;
}

/** All positive divisors, ascending. null unless 1 ≤ n ≤ 10^12. */
export function divisorsOf(n: bigint): bigint[] | null {
  if (n < 1n || n > DIVISOR_CAP) return null;
  const f = factorize(n);
  if (!f) return null;
  let divs: bigint[] = [1n];
  for (const { p, e } of f) {
    const next: bigint[] = [];
    let pk = 1n;
    for (let k = 0; k <= e; k++) {
      for (const d of divs) next.push(d * pk);
      pk *= p;
    }
    divs = next;
  }
  return divs.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

/** Number of divisors τ(n); null unless 1 ≤ n ≤ 10^20. */
export function divisorCount(n: bigint): number | null {
  const f = factorize(n);
  return f ? f.reduce((c, { e }) => c * (e + 1), 1) : null;
}

/** Sum of divisors σ(n); null unless 1 ≤ n ≤ 10^20. */
export function divisorSum(n: bigint): bigint | null {
  const f = factorize(n);
  if (!f) return null;
  return f.reduce((s, { p, e }) => s * ((p ** BigInt(e + 1) - 1n) / (p - 1n)), 1n);
}

/** perfect: σ(n) − n = n; abundant: > n; deficient: < n. null unless 1 ≤ n ≤ 10^20. */
export function aliquotClass(n: bigint): 'perfect' | 'abundant' | 'deficient' | null {
  const s = divisorSum(n);
  if (s === null) return null;
  const aliquot = s - n;
  return aliquot === n ? 'perfect' : aliquot > n ? 'abundant' : 'deficient';
}

/** Euler φ(n); null unless 1 ≤ n ≤ 10^20. */
export function totient(n: bigint): bigint | null {
  const f = factorize(n);
  return f ? f.reduce((t, { p, e }) => t * (p - 1n) * p ** BigInt(e - 1), 1n) : null;
}

/** Möbius μ(n) ∈ {−1, 0, 1}; null unless 1 ≤ n ≤ 10^20. */
export function moebius(n: bigint): -1 | 0 | 1 | null {
  const f = factorize(n);
  if (!f) return null;
  if (f.some(({ e }) => e > 1)) return 0;
  return f.length % 2 === 0 ? 1 : -1;
}

/** True when no prime square divides n; null unless 1 ≤ n ≤ 10^20. */
export function isSquareFree(n: bigint): boolean | null {
  const f = factorize(n);
  return f ? f.every(({ e }) => e === 1) : null;
}

/**
 * Writes n = base^exp with the largest possible exp ≥ 2 (64 → 2^6). Negative n only allows odd exponents
 * (−64 → (−4)^3). null for 0, ±1, non-powers and anything above 2048 bits.
 */
export function isPerfectPower(n: bigint): { base: bigint; exp: number } | null {
  const neg = n < 0n;
  const m = neg ? -n : n;
  if (m < 2n) return null;
  const bits = bitLen(m);
  if (bits > 2048) return null;
  for (let k = bits - 1; k >= 2; k--) {
    if (neg && k % 2 === 0) continue;
    const r = iroot(m, k);
    if (r >= 2n && r ** BigInt(k) === m) return { base: neg ? -r : r, exp: k };
  }
  return null;
}

// ---------------------------------------------------------------------------
// Modular arithmetic
// ---------------------------------------------------------------------------

const MAX_CRT = 50;

/**
 * Chinese remainder theorem, generalised to non-coprime moduli: x ≡ a_i (mod m_i) for all i.
 * x ∈ [0, modulus) with modulus = lcm of the moduli. null when inconsistent, the list is empty or longer than 50,
 * or any modulus ≤ 0.
 */
export function crt(congruences: { a: bigint; m: bigint }[]): { x: bigint; modulus: bigint; steps: string[] } | null {
  if (congruences.length === 0 || congruences.length > MAX_CRT || congruences.some((c) => c.m <= 0n)) return null;
  const steps: string[] = [];
  let x = mod(congruences[0].a, congruences[0].m);
  let m = congruences[0].m;
  steps.push(`x ≡ ${x} (mod ${m})`);
  for (let i = 1; i < congruences.length; i++) {
    const a2 = mod(congruences[i].a, congruences[i].m);
    const m2 = congruences[i].m;
    const g = gcd(m, m2);
    if ((a2 - x) % g !== 0n) {
      steps.push(`x ≡ ${x} (mod ${m}) and x ≡ ${a2} (mod ${m2}) disagree modulo gcd = ${g}: no solution`);
      return null;
    }
    const m2g = m2 / g;
    const inv = modInv(mod(m / g, m2g), m2g) ?? 0n;
    const k = mod(((a2 - x) / g) * inv, m2g);
    const newX = x + m * k;
    const newM = m * m2g;
    steps.push(`x = ${x} + ${m}·k; need ${x} + ${m}k ≡ ${a2} (mod ${m2}) ⇒ k ≡ ${k} (mod ${m2g}) ⇒ x ≡ ${newX} (mod ${newM})`);
    x = newX;
    m = newM;
  }
  return { x, modulus: m, steps };
}

const MAX_CONGRUENCE_SOLUTIONS = 100;

/**
 * Solves a·x ≡ b (mod m) for m > 0 (else null). There are gcd(a, m) solutions modulo m, i.e. one class modulo
 * `modulus` = m / gcd. `solutions` lists at most 100 of them in [0, m); `count` is the true number and
 * `truncated` flags a cut list. No solution: solutions = [], count = 0n (steps say why).
 */
export function solveLinearCongruence(a: bigint, b: bigint, m: bigint): {
  solutions: bigint[]; count: bigint; modulus: bigint; truncated: boolean; steps: string[];
} | null {
  if (m <= 0n) return null;
  const A = mod(a, m), B = mod(b, m);
  const g = gcd(A, m);
  const steps = [`gcd(${A}, ${m}) = ${g}`];
  if (B % g !== 0n) {
    steps.push(`${g} does not divide ${B}, so ${A}x ≡ ${B} (mod ${m}) has no solution`);
    return { solutions: [], count: 0n, modulus: m, truncated: false, steps };
  }
  const m2 = m / g;
  const a2 = mod(A / g, m2), b2 = mod(B / g, m2);
  steps.push(`divide by ${g}: ${a2}x ≡ ${b2} (mod ${m2})`);
  const inv = modInv(a2, m2) ?? 0n;
  const x0 = mod(b2 * inv, m2);
  steps.push(m2 === 1n ? 'every residue works' : `${a2}⁻¹ ≡ ${inv} (mod ${m2}), so x ≡ ${b2}·${inv} ≡ ${x0} (mod ${m2})`);
  const shown = g < BigInt(MAX_CONGRUENCE_SOLUTIONS) ? Number(g) : MAX_CONGRUENCE_SOLUTIONS;
  const solutions: bigint[] = [];
  for (let k = 0; k < shown; k++) solutions.push(x0 + BigInt(k) * m2);
  if (g > 1n) steps.push(`${g} solutions modulo ${m}: x ≡ ${x0} + ${m2}k`);
  return { solutions, count: g, modulus: m2, truncated: g > BigInt(shown), steps };
}

/** Multiplicative order of a modulo m (smallest k ≥ 1 with a^k ≡ 1). null if gcd(a, m) ≠ 1, m < 1 or m > 10^20. */
export function modOrder(a: bigint, m: bigint): bigint | null {
  if (m < 1n || m > FACTOR_CAP) return null;
  if (m === 1n) return 1n;
  const base = mod(a, m);
  if (gcd(base, m) !== 1n) return null;
  const phi = totient(m);
  if (phi === null) return null;
  const f = factorize(phi);
  if (!f) return null;
  let order = phi;
  for (const { p } of f) {
    while (order % p === 0n && modPow(base, order / p, m) === 1n) order /= p;
  }
  return order;
}

/** Smallest primitive root of a prime p (1 for p = 2); null if p is not prime or p − 1 exceeds 10^20. */
export function primitiveRoot(p: bigint): bigint | null {
  if (p < 2n || p > FACTOR_CAP || !isPrimeBig(p)) return null;
  if (p === 2n) return 1n;
  const f = factorize(p - 1n);
  if (!f) return null;
  for (let g = 2n; g < p; g++) {
    if (f.every(({ p: q }) => modPow(g, (p - 1n) / q, p) !== 1n)) return g;
  }
  return null;
}

/** Legendre symbol (a/p) ∈ {−1, 0, 1} for an odd prime p; null otherwise (or above 4096 bits). */
export function legendre(a: bigint, p: bigint): -1 | 0 | 1 | null {
  if (p < 3n || bitLen(p) > MAX_PRIME_BITS || !isPrimeBig(p)) return null;
  const r = modPow(mod(a, p), (p - 1n) / 2n, p);
  return r === 0n ? 0 : r === 1n ? 1 : -1;
}

/** Square roots of a modulo a prime p (Tonelli–Shanks), ascending: [r, p − r] or [0]. null if a is a non-residue or p is not prime. */
export function modSqrt(a: bigint, p: bigint): bigint[] | null {
  if (p < 2n || bitLen(p) > MAX_PRIME_BITS || !isPrimeBig(p)) return null;
  const n = mod(a, p);
  if (p === 2n) return [n];
  if (n === 0n) return [0n];
  if (legendre(n, p) !== 1) return null;
  let r: bigint;
  if (p % 4n === 3n) {
    r = modPow(n, (p + 1n) / 4n, p);
  } else {
    let q = p - 1n, s = 0;
    while ((q & 1n) === 0n) { q >>= 1n; s++; }
    let z = 2n;
    while (modPow(z, (p - 1n) / 2n, p) !== p - 1n) z++;
    let m = s, c = modPow(z, q, p), t = modPow(n, q, p);
    r = modPow(n, (q + 1n) / 2n, p);
    while (t !== 1n) {
      let i = 0, tt = t;
      while (tt !== 1n) { tt = (tt * tt) % p; i++; }
      const b = modPow(c, 1n << BigInt(m - i - 1), p);
      m = i;
      c = (b * b) % p;
      t = (t * c) % p;
      r = (r * b) % p;
    }
  }
  const other = p - r;
  return r < other ? [r, other] : [other, r];
}

/**
 * Fermat test of n with base a: does a^(n−1) ≡ 1 (mod n)? A failure proves n composite; a pass only says
 * "probably prime" (Carmichael numbers pass for every coprime base). null unless 3 ≤ n ≤ 2^4096.
 */
export function fermatCheck(a: bigint, n: bigint): {
  base: bigint; n: bigint; residue: bigint; passes: boolean; verdict: 'probably-prime' | 'composite'; steps: string[];
} | null {
  if (n < 3n || bitLen(n) > MAX_PRIME_BITS) return null;
  const base = mod(a, n);
  const g = gcd(base, n);
  if (base === 0n || g !== 1n) {
    return {
      base, n, residue: 0n, passes: false, verdict: 'composite',
      steps: [`gcd(${base}, ${n}) = ${g} is not 1, so the test is not applicable; ${base === 0n ? `${n} divides ${a}` : `${g} divides ${n}`}`],
    };
  }
  const residue = modPow(base, n - 1n, n);
  const passes = residue === 1n;
  return {
    base, n, residue, passes, verdict: passes ? 'probably-prime' : 'composite',
    steps: [
      `${base}^${n - 1n} mod ${n} = ${residue}`,
      passes ? 'result is 1: passes (n is prime or a Fermat pseudoprime to this base)' : 'result is not 1: n is composite',
    ],
  };
}

// ---------------------------------------------------------------------------
// Bases and bits
// ---------------------------------------------------------------------------

const MAX_DIGITS = 10_000;
const DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** n in base 2..36 with uppercase digits and a leading '-' for negatives; null for a bad base. */
export function toBase(n: bigint, base: number): string | null {
  if (!Number.isInteger(base) || base < 2 || base > 36) return null;
  return n.toString(base).toUpperCase();
}

/**
 * Parses digits in base 2..36 (case-insensitive, optional sign, spaces/underscores ignored, matching 0x/0b/0o prefix
 * allowed). null on any invalid digit, empty input or more than 10 000 digits.
 */
export function fromBase(text: string, base: number): bigint | null {
  if (!Number.isInteger(base) || base < 2 || base > 36) return null;
  let s = text.replace(/[\s_]/g, '').toUpperCase();
  let neg = false;
  if (s[0] === '-' || s[0] === '+') { neg = s[0] === '-'; s = s.slice(1); }
  const prefix = base === 16 ? '0X' : base === 2 ? '0B' : base === 8 ? '0O' : '';
  if (prefix && s.startsWith(prefix)) s = s.slice(prefix.length);
  if (s.length === 0 || s.length > MAX_DIGITS) return null;
  const B = BigInt(base);
  let v = 0n;
  for (const ch of s) {
    const d = DIGITS.indexOf(ch);
    if (d < 0 || d >= base) return null;
    v = v * B + BigInt(d);
  }
  return neg ? -v : v;
}

/** One repeated-division line: dividend = quotient·base + remainder, remainder written as `digit`. */
export interface DivisionStep { dividend: bigint; quotient: bigint; remainder: bigint; digit: string }

const MAX_DIVISION_ROWS = 200;

/**
 * Converts text between bases with the working: how the source digits add up to `value`, then repeated division by
 * the target base (`divisions`, at most 200 rows; `steps` says when cut). Negative numbers keep their sign.
 * null for a bad base or unparsable text.
 */
export function convertBase(text: string, from: number, to: number): {
  value: bigint; result: string; divisions: DivisionStep[]; steps: string[];
} | null {
  const value = fromBase(text, from);
  const result = value === null ? null : toBase(value, to);
  if (value === null || result === null) return null;
  const steps: string[] = [];
  const src = text.replace(/[\s_]/g, '').replace(/^[+-]/, '');
  if (from !== 10) steps.push(`${src.toUpperCase()} in base ${from} = ${value}`);
  const divisions: DivisionStep[] = [];
  const B = BigInt(to);
  let n = abs(value);
  if (n === 0n) {
    divisions.push({ dividend: 0n, quotient: 0n, remainder: 0n, digit: '0' });
  }
  while (n > 0n && divisions.length < MAX_DIVISION_ROWS) {
    const q = n / B, r = n % B;
    divisions.push({ dividend: n, quotient: q, remainder: r, digit: DIGITS[Number(r)] });
    n = q;
  }
  for (const d of divisions) steps.push(`${d.dividend} ÷ ${to} = ${d.quotient} remainder ${d.remainder}${d.digit !== String(d.remainder) ? ` (${d.digit})` : ''}`);
  if (n > 0n) steps.push('… (more than 200 divisions; read the result above)');
  else steps.push(`read the remainders from last to first: ${result}`);
  return { value, result, divisions, steps };
}

export type BitOp = 'and' | 'or' | 'xor' | 'shl' | 'shr' | 'not';
export interface BitRow { label: string; value: bigint; bits: string }

/**
 * Bitwise operation on `width`-bit two's-complement words (width 1..256; default: smallest multiple of 8 that holds
 * both operands, at least 8). For shl/shr `b` is the shift count (0..1024): shl drops bits past the width
 * (`overflow` says so) and shr is a logical shift; `not` ignores b. `result` is the unsigned word, `signed` its
 * two's-complement reading. null if width is invalid, an operand does not fit the width, or the shift is out of range.
 */
export function bitOps(a: bigint, b: bigint, op: BitOp, width?: number): {
  op: BitOp; width: number; rows: BitRow[]; result: bigint; signed: bigint; bits: string; overflow: boolean; steps: string[];
} | null {
  const need = (v: bigint) => (v >= 0n ? Math.max(1, bitLen(v)) : bitLen(-v - 1n) + 1);
  const usesB = op !== 'not';
  const isShift = op === 'shl' || op === 'shr';
  let w = width;
  if (w === undefined) {
    const n = Math.max(need(a), usesB && !isShift ? need(b) : 1);
    w = Math.max(8, Math.ceil(n / 8) * 8);
  }
  if (!Number.isInteger(w) || w < 1 || w > 256) return null;
  const W = BigInt(w);
  const mask = (1n << W) - 1n;
  const fits = (v: bigint) => v >= -(1n << (W - 1n)) && v <= mask;
  if (!fits(a) || (usesB && !isShift && !fits(b))) return null;
  if (isShift && (b < 0n || b > 1024n)) return null;
  const ua = a & mask;
  const ub = usesB && !isShift ? b & mask : 0n;
  const bits = (v: bigint) => v.toString(2).padStart(w, '0');
  const sym = { and: '&', or: '|', xor: '^', shl: '<<', shr: '>>', not: '~' }[op];
  let ur: bigint;
  let overflow = false;
  switch (op) {
    case 'and': ur = ua & ub; break;
    case 'or': ur = ua | ub; break;
    case 'xor': ur = ua ^ ub; break;
    case 'not': ur = ~ua & mask; break;
    case 'shl': { const full = ua << b; overflow = full > mask; ur = full & mask; break; }
    default: ur = ua >> b;
  }
  const rows: BitRow[] = [{ label: 'a', value: ua, bits: bits(ua) }];
  if (usesB && !isShift) rows.push({ label: 'b', value: ub, bits: bits(ub) });
  rows.push({ label: op === 'not' ? '~a' : isShift ? `a ${sym} ${b}` : `a ${sym} b`, value: ur, bits: bits(ur) });
  const signed = ur >= 1n << (W - 1n) ? ur - (1n << W) : ur;
  const steps = [`${w}-bit words`, ...rows.map((r) => `${r.label.padEnd(6)} ${r.bits}  (${r.value})`)];
  if (overflow) steps.push('bits shifted past the width were dropped');
  return { op, width: w, rows, result: ur, signed, bits: bits(ur), overflow, steps };
}

/**
 * Two's-complement encoding of n in `bits` bits (1..128). n must lie in [−2^(bits−1), 2^(bits−1) − 1], else null.
 * `steps` shows invert-and-add-one for negatives.
 */
export function twosComplement(n: bigint, bits: number): { binary: string; hex: string; unsigned: bigint; steps: string[] } | null {
  if (!Number.isInteger(bits) || bits < 1 || bits > 128) return null;
  const half = 1n << BigInt(bits - 1);
  if (n < -half || n >= half) return null;
  const unsigned = n & ((1n << BigInt(bits)) - 1n);
  const binary = unsigned.toString(2).padStart(bits, '0');
  const hex = unsigned.toString(16).toUpperCase().padStart(Math.ceil(bits / 4), '0');
  const steps: string[] = [];
  if (n >= 0n) {
    steps.push(`${n} is non-negative: plain binary ${binary}`);
  } else {
    const mag = (-n).toString(2).padStart(bits, '0');
    const inv = mag.split('').map((c) => (c === '0' ? '1' : '0')).join('');
    steps.push(`|${n}| = ${mag}`, `invert the bits: ${inv}`, `add 1: ${binary}`);
  }
  return { binary, hex, unsigned, steps };
}

/** Reads a binary string as a two's-complement number of that many bits; null for non-binary or empty input (max 128 bits). */
export function fromTwosComplement(binary: string): bigint | null {
  const s = binary.replace(/\s/g, '');
  if (!/^[01]{1,128}$/.test(s)) return null;
  const v = BigInt('0b' + s);
  return s[0] === '1' ? v - (1n << BigInt(s.length)) : v;
}

const ROMAN: [number, string][] = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];

/** Roman numeral for an integer 1..3999 (subtractive form); null otherwise. */
export function toRoman(n: number): string | null {
  if (!Number.isInteger(n) || n < 1 || n > 3999) return null;
  let out = '';
  for (const [v, s] of ROMAN) while (n >= v) { out += s; n -= v; }
  return out;
}

/** Value of a strictly valid Roman numeral (canonical form only: IIII, IC, VX, '' are rejected), else null. Case-insensitive. */
export function fromRoman(s: string): number | null {
  const t = s.trim().toUpperCase();
  if (!/^M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/.test(t) || t === '') return null;
  let total = 0, rest = t;
  for (const [v, sym] of ROMAN) while (rest.startsWith(sym)) { total += v; rest = rest.slice(sym.length); }
  return total;
}

// ---------------------------------------------------------------------------
// Sequences and curiosities
// ---------------------------------------------------------------------------

function lucasPair(n: number, a0: bigint, a1: bigint): bigint | null {
  if (!Number.isInteger(n) || n < 0 || n > 5000) return null;
  let a = a0, b = a1;
  for (let i = 0; i < n; i++) [a, b] = [b, a + b];
  return a;
}

/** F(n) with F(0) = 0, F(1) = 1, for integer 0 ≤ n ≤ 5000 (else null). */
export function fibonacci(n: number): bigint | null {
  return lucasPair(n, 0n, 1n);
}

/** Lucas number L(n) with L(0) = 2, L(1) = 1, for integer 0 ≤ n ≤ 5000 (else null). */
export function lucas(n: number): bigint | null {
  return lucasPair(n, 2n, 1n);
}

const COLLATZ_PATH_CAP = 500;
const COLLATZ_ITER_CAP = 100_000;

/**
 * Collatz (3n+1) trajectory of 1 ≤ n ≤ 10^30 down to 1: step count, peak value and the path (start … 1) cut to
 * the first 500 values (`truncated`). null for out-of-range n or when 100 000 iterations are not enough.
 */
export function collatz(n: bigint): { steps: number; peak: bigint; path: bigint[]; truncated: boolean } | null {
  if (n < 1n || n > 10n ** 30n) return null;
  const path: bigint[] = [n];
  let peak = n, steps = 0, v = n, truncated = false;
  while (v !== 1n) {
    v = (v & 1n) === 0n ? v >> 1n : 3n * v + 1n;
    steps++;
    if (steps > COLLATZ_ITER_CAP) return null;
    if (v > peak) peak = v;
    if (path.length < COLLATZ_PATH_CAP) path.push(v); else truncated = true;
  }
  return { steps, peak, path, truncated };
}

/** Sum of decimal digits of |n|. */
export function digitSum(n: bigint): number {
  let s = 0;
  for (const ch of abs(n).toString()) s += ch.charCodeAt(0) - 48;
  return s;
}

/** Repeated digit sum of |n| until one digit remains (0 for 0). */
export function digitalRoot(n: bigint): number {
  const m = abs(n);
  return m === 0n ? 0 : Number(((m - 1n) % 9n) + 1n);
}

/** True when n (≥ 0) reads the same backwards in the given base (2..36, default 10). */
export function isPalindrome(n: bigint, base = 10): boolean {
  const s = n < 0n ? null : toBase(n, base);
  return s !== null && s === s.split('').reverse().join('');
}

/** Narcissistic number: the sum of its digits each raised to the digit count equals n (0..9 count). */
export function isArmstrong(n: bigint): boolean {
  if (n < 0n) return false;
  const s = n.toString();
  if (s.length > 1000) return false;
  const k = BigInt(s.length);
  let sum = 0n;
  for (const ch of s) sum += BigInt(ch.charCodeAt(0) - 48) ** k;
  return sum === n;
}

/** Harshad (Niven) number: n > 0 divisible by its digit sum. */
export function isHarshad(n: bigint): boolean {
  return n > 0n && n % BigInt(digitSum(n)) === 0n;
}

/** For each figurate family the index k with shape(k) = n, or null when n is not of that shape (n ≥ 0). */
export function figurate(n: bigint): { triangular: bigint | null; square: bigint | null; pentagonal: bigint | null; hexagonal: bigint | null } {
  const none = { triangular: null, square: null, pentagonal: null, hexagonal: null };
  if (n < 0n) return none;
  const sq = (v: bigint): bigint | null => { const r = iroot(v, 2); return r * r === v ? r : null; };
  const div = (v: bigint | null, d: bigint, add: bigint): bigint | null => {
    if (v === null) return null;
    const t = v + add;
    return t >= 0n && t % d === 0n ? t / d : null;
  };
  return {
    triangular: div(sq(8n * n + 1n), 2n, -1n),
    square: sq(n),
    pentagonal: div(sq(24n * n + 1n), 6n, 1n),
    hexagonal: div(sq(8n * n + 1n), 4n, 1n),
  };
}

/**
 * All Pythagorean triples a < b < c with c ≤ maxHypotenuse (integer 5..5000, else null), sorted by c then a;
 * `primitive` marks coprime triples.
 */
export function pythagoreanTriples(maxHypotenuse: number): { a: number; b: number; c: number; primitive: boolean }[] | null {
  if (!Number.isInteger(maxHypotenuse) || maxHypotenuse < 5 || maxHypotenuse > 5000) return null;
  const out: { a: number; b: number; c: number; primitive: boolean }[] = [];
  const g = (x: number, y: number): number => (y === 0 ? x : g(y, x % y));
  for (let m = 2; m * m + 1 <= maxHypotenuse; m++) {
    for (let n = 1 + (m % 2); n < m; n += 2) {
      if (g(m, n) !== 1) continue;
      const c0 = m * m + n * n;
      if (c0 > maxHypotenuse) continue;
      const a0 = m * m - n * n, b0 = 2 * m * n;
      for (let k = 1; k * c0 <= maxHypotenuse; k++) {
        out.push({ a: k * Math.min(a0, b0), b: k * Math.max(a0, b0), c: k * c0, primitive: k === 1 });
      }
    }
  }
  return out.sort((x, y) => x.c - y.c || x.a - y.a);
}
