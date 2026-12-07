import { Rat, gcd } from './rat';

// ---------------------------------------------------------------------------
// Polynomials in x with rational coefficients
// ---------------------------------------------------------------------------

export interface Poly { coeffs: Rat[] } // index = power, trailing zeros trimmed

const MAX_DEGREE = 10000;

const trim = (c: Rat[]): Rat[] => {
  let n = c.length;
  while (n > 0 && c[n - 1].sign() === 0) n--;
  return c.slice(0, n);
};

const SUPERSCRIPT_DIGITS: Record<string, string> = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9' };
const TO_SUPERSCRIPT = '⁰¹²³⁴⁵⁶⁷⁸⁹';

const isDigit = (c: string | undefined) => c !== undefined && c >= '0' && c <= '9';

/** "3x^2 - x/2 + 5", "(1/2)x^2", "2x² + 1", "-x", "0.5x". Variable x only; returns null on anything else. */
export function parsePoly(text: string): Poly | null {
  const s = text
    .replace(/[−–—]/g, '-')
    .replace(/[·×]/g, '*')
    .replace(/\s+/g, '')
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (m) => '^' + Array.from(m, (c) => SUPERSCRIPT_DIGITS[c]).join(''));
  if (!s) return null;
  let i = 0;

  const readNumber = (): Rat | null => {
    const start = i;
    while (isDigit(s[i])) i++;
    if (s[i] === '.') {
      i++;
      const f = i;
      while (isDigit(s[i])) i++;
      if (i === f) return null;
    }
    if (i === start) return null;
    const t = s.slice(start, i);
    return Rat.of(t.startsWith('.') ? '0' + t : t);
  };
  /** "(" [sign] number ["/" number] ")" */
  const readParenRational = (): Rat | null => {
    i++; // (
    let neg = false;
    if (s[i] === '-' || s[i] === '+') { neg = s[i] === '-'; i++; }
    let v = readNumber();
    if (!v) return null;
    if (s[i] === '/') {
      i++;
      const d = readNumber();
      if (!d || d.sign() === 0) return null;
      v = v.div(d);
    }
    if (s[i] !== ')') return null;
    i++;
    return neg ? v.neg() : v;
  };

  const readTerm = (): { c: Rat; p: number } | null => {
    let c = Rat.ONE;
    let p = 0;
    let factors = 0;
    let pendingStar = false;
    let sawX = false;
    for (;;) {
      const ch = s[i];
      // after an x, another number/paren/x needs an explicit '*' ("2x3x" and "x2" are rejected, not guessed)
      if (sawX && !pendingStar && (isDigit(ch) || ch === '.' || ch === '(' || ch === 'x' || ch === 'X')) return null;
      if (isDigit(ch) || ch === '.') {
        const v = readNumber();
        if (!v) return null;
        c = c.mul(v);
      } else if (ch === '(') {
        const v = readParenRational();
        if (!v) return null;
        c = c.mul(v);
      } else if (ch === 'x' || ch === 'X') {
        i++;
        sawX = true;
        let e = 1;
        if (s[i] === '^') {
          i++;
          const paren = s[i] === '(';
          if (paren) i++;
          const st = i;
          while (isDigit(s[i])) i++;
          if (i === st) return null;
          e = Number(s.slice(st, i));
          if (paren) { if (s[i] !== ')') return null; i++; }
        }
        p += e;
        if (p > MAX_DEGREE) return null;
      } else if (ch === '*' && factors > 0 && !pendingStar) {
        i++;
        pendingStar = true;
        continue;
      } else if (ch === '/' && factors > 0 && !pendingStar) {
        i++;
        const d = s[i] === '(' ? readParenRational() : readNumber();
        if (!d || d.sign() === 0) return null;
        c = c.div(d);
        continue;
      } else {
        break;
      }
      pendingStar = false;
      factors++;
    }
    if (factors === 0 || pendingStar) return null;
    return { c, p };
  };

  const coeffs: Rat[] = [];
  let first = true;
  while (i < s.length) {
    let sign = 1;
    let sawSign = false;
    while (s[i] === '+' || s[i] === '-') { if (s[i] === '-') sign = -sign; sawSign = true; i++; }
    if (!first && !sawSign) return null;
    const t = readTerm();
    if (!t) return null;
    while (coeffs.length <= t.p) coeffs.push(Rat.ZERO);
    coeffs[t.p] = coeffs[t.p].add(sign < 0 ? t.c.neg() : t.c);
    first = false;
  }
  return { coeffs: trim(coeffs) };
}

export function derivative(p: Poly): Poly {
  return { coeffs: trim(p.coeffs.slice(1).map((c, i) => c.mul(Rat.of(i + 1)))) };
}

/** No constant of integration. */
export function antiderivative(p: Poly): Poly {
  return { coeffs: trim(p.coeffs.length === 0 ? [] : [Rat.ZERO, ...p.coeffs.map((c, i) => c.div(Rat.of(i + 1)))]) };
}

export function evalPoly(p: Poly, x: Rat): Rat {
  let acc = Rat.ZERO;
  for (let i = p.coeffs.length - 1; i >= 0; i--) acc = acc.mul(x).add(p.coeffs[i]);
  return acc;
}

export function definiteIntegral(p: Poly, a: Rat, b: Rat): Rat {
  const f = antiderivative(p);
  return evalPoly(f, b).sub(evalPoly(f, a));
}

/** Tangent y = slope·x + intercept at x0. */
export function tangentLine(p: Poly, x0: Rat): { slope: Rat; intercept: Rat } {
  const slope = evalPoly(derivative(p), x0);
  return { slope, intercept: evalPoly(p, x0).sub(slope.mul(x0)) };
}

/** "3x² − x/2 + 5" (U+2212 minus); "0" for the zero polynomial. */
export function formatPoly(p: Poly, opts: { superscripts?: boolean } = {}): string {
  const sup = opts.superscripts ?? true;
  const power = (e: number) => (e === 0 ? '' : e === 1 ? 'x' : sup ? 'x' + Array.from(String(e), (d) => TO_SUPERSCRIPT[Number(d)]).join('') : `x^${e}`);
  let out = '';
  for (let e = p.coeffs.length - 1; e >= 0; e--) {
    const c = p.coeffs[e];
    if (c.sign() === 0) continue;
    const a = c.abs();
    let body: string;
    if (e === 0) body = a.toString();
    else if (a.isInt()) body = (a.n === 1n ? '' : a.n.toString()) + power(e);
    else body = (a.n === 1n ? '' : a.n.toString()) + power(e) + '/' + a.d.toString();
    if (out === '') out = (c.sign() < 0 ? '−' : '') + body;
    else out += (c.sign() < 0 ? ' − ' : ' + ') + body;
  }
  return out === '' ? '0' : out;
}

// ---------------------------------------------------------------------------
// Digits of constants (bigint fixed point, truncated, never rounded)
// ---------------------------------------------------------------------------

const GUARD = 20; // extra digits so accumulated truncation error never reaches the printed digits
const MAX_DIGITS = 5000;

function checkDigits(n: number) {
  if (!Number.isInteger(n) || n < 0 || n > MAX_DIGITS) throw new RangeError(`digits must be an integer in 0..${MAX_DIGITS}`);
}

/** arctan(1/x) · scale by the Gregory series in integers. */
function arctanInv(x: bigint, scale: bigint): bigint {
  const x2 = x * x;
  let term = scale / x;
  let sum = term;
  let k = 1n;
  let negative = true;
  while (term !== 0n) {
    term /= x2;
    k += 2n;
    sum += (negative ? -1n : 1n) * (term / k);
    negative = !negative;
  }
  return sum;
}

/** "3." followed by n correct decimals (Machin: π = 16·atan(1/5) − 4·atan(1/239)). */
export function piDigits(n: number): string {
  checkDigits(n);
  const scale = 10n ** BigInt(n + GUARD);
  const pi = 16n * arctanInv(5n, scale) - 4n * arctanInv(239n, scale);
  const digits = (pi / 10n ** BigInt(GUARD)).toString();
  return n === 0 ? digits.slice(0, 1) : digits.slice(0, 1) + '.' + digits.slice(1);
}

/** "2." followed by n correct decimals (series Σ 1/k!). */
export function eDigits(n: number): string {
  checkDigits(n);
  const scale = 10n ** BigInt(n + GUARD);
  let term = scale;
  let sum = scale;
  for (let k = 1n; term !== 0n; k++) {
    term /= k;
    sum += term;
  }
  const digits = (sum / 10n ** BigInt(GUARD)).toString();
  return n === 0 ? digits.slice(0, 1) : digits.slice(0, 1) + '.' + digits.slice(1);
}

function isqrt(n: bigint): bigint {
  if (n < 2n) return n;
  let x = 1n << BigInt(Math.ceil(n.toString(2).length / 2));
  for (;;) {
    const y = (x + n / x) >> 1n;
    if (y >= x) return x;
    x = y;
  }
}

/** √n truncated to `decimals` places, plain string with '.'. */
export function sqrtDigits(n: bigint | Rat, decimals: number): string {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > MAX_DIGITS) throw new RangeError(`decimals must be an integer in 0..${MAX_DIGITS}`);
  const r = typeof n === 'bigint' ? Rat.of(n) : n;
  if (r.sign() < 0) throw new RangeError('square root of a negative number');
  // floor(sqrt(floor(x))) = floor(sqrt(x)), so truncating before the root is exact.
  const v = isqrt((r.n * 10n ** BigInt(2 * decimals)) / r.d).toString().padStart(decimals + 1, '0');
  return decimals === 0 ? v : v.slice(0, v.length - decimals) + '.' + v.slice(v.length - decimals);
}

/** [a0; a1, a2, …] with a0 = floor(r); stops at the end of the expansion or after maxTerms. */
export function continuedFraction(r: Rat, maxTerms = 32): bigint[] {
  const out: bigint[] = [];
  let n = r.n, d = r.d;
  while (out.length < maxTerms) {
    let q = n / d;
    let rem = n % d;
    if (rem < 0n) { q -= 1n; rem += d; }
    out.push(q);
    if (rem === 0n) break;
    n = d;
    d = rem;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Number theory
// ---------------------------------------------------------------------------

export function modPow(b: bigint, e: bigint, m: bigint): bigint {
  if (m <= 0n) throw new RangeError('modulus must be positive');
  if (m === 1n) return 0n;
  b = ((b % m) + m) % m;
  if (e < 0n) {
    const inv = modInv(b, m);
    if (inv === null) throw new RangeError('base has no inverse for negative exponent');
    b = inv;
    e = -e;
  }
  let result = 1n;
  while (e > 0n) {
    if (e & 1n) result = (result * b) % m;
    b = (b * b) % m;
    e >>= 1n;
  }
  return result;
}

/** Inverse of a modulo m in [0, m), or null when gcd(a, m) ≠ 1. */
export function modInv(a: bigint, m: bigint): bigint | null {
  if (m <= 0n) return null;
  let [r0, r1] = [((a % m) + m) % m, m];
  let [s0, s1] = [1n, 0n];
  while (r1 !== 0n) {
    const q = r0 / r1;
    [r0, r1] = [r1, r0 - q * r1];
    [s0, s1] = [s1, s0 - q * s1];
  }
  if (r0 !== 1n) return null;
  return ((s0 % m) + m) % m;
}

const MR_BASES = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n, 41n, 43n, 47n, 53n, 59n, 61n, 67n, 71n]; // first 12 are deterministic below 3.3e24

function isPrime(n: bigint): boolean {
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

/** Brent's variant of Pollard's rho; returns a non-trivial factor of composite odd n. */
function rho(n: bigint): bigint {
  const diff = (a: bigint, b: bigint) => (a > b ? a - b : b - a);
  for (let c = 1n; ; c++) {
    const f = (v: bigint) => (v * v + c) % n;
    let y = 2n, x = 2n, ys = 2n, q = 1n, g = 1n;
    let r = 1;
    const m = 128;
    do {
      x = y;
      for (let i = 0; i < r; i++) y = f(y);
      let k = 0;
      do {
        ys = y;
        for (let i = 0; i < Math.min(m, r - k); i++) {
          y = f(y);
          q = (q * diff(x, y)) % n;
        }
        g = gcd(q, n);
        k += m;
      } while (k < r && g === 1n);
      r *= 2;
    } while (g === 1n);
    if (g === n) {
      do {
        ys = f(ys);
        g = gcd(diff(x, ys), n);
      } while (g === 1n);
    }
    if (g !== n) return g;
  }
}

function smallPrimes(limit: number): number[] {
  const sieve = new Uint8Array(limit + 1);
  const out: number[] = [];
  for (let i = 2; i <= limit; i++) {
    if (sieve[i]) continue;
    out.push(i);
    for (let j = i * i; j <= limit; j += i) sieve[j] = 1;
  }
  return out;
}
const TRIAL_PRIMES = smallPrimes(2000).map(BigInt);

/** Prime factorisation (ascending) by trial division, then Miller–Rabin + Pollard rho. n ≥ 2. */
export function primeFactors(n: bigint): { p: bigint; e: number }[] {
  if (n < 2n) throw new RangeError('n must be at least 2');
  const counts = new Map<bigint, number>();
  const add = (p: bigint) => counts.set(p, (counts.get(p) ?? 0) + 1);
  let rest = n;
  for (const p of TRIAL_PRIMES) {
    if (p * p > rest) break;
    while (rest % p === 0n) { add(p); rest /= p; }
  }
  const split = (m: bigint) => {
    if (m === 1n) return;
    if (isPrime(m)) { add(m); return; }
    const root = isqrt(m);
    if (root * root === m) { split(root); split(root); return; }
    const d = rho(m);
    split(d);
    split(m / d);
  };
  split(rest);
  return [...counts.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([p, e]) => ({ p, e }));
}

// ---------------------------------------------------------------------------
// Matrices over Rat (1..6 rows/columns)
// ---------------------------------------------------------------------------

export type Matrix = Rat[][];
const MAX_DIM = 6;

function dims(a: Matrix): [number, number] {
  const rows = a.length;
  const cols = rows > 0 ? a[0].length : 0;
  if (rows < 1 || cols < 1 || rows > MAX_DIM || cols > MAX_DIM) throw new RangeError(`matrix must be 1..${MAX_DIM} by 1..${MAX_DIM}`);
  if (a.some((r) => r.length !== cols)) throw new RangeError('ragged matrix');
  return [rows, cols];
}

const copy = (a: Matrix): Matrix => a.map((r) => r.slice());

export function matMul(a: Matrix, b: Matrix): Matrix {
  const [n, k] = dims(a);
  const [k2, m] = dims(b);
  if (k !== k2) throw new RangeError('inner dimensions differ');
  return Array.from({ length: n }, (_, i) =>
    Array.from({ length: m }, (_, j) => {
      let sum = Rat.ZERO;
      for (let t = 0; t < k; t++) sum = sum.add(a[i][t].mul(b[t][j]));
      return sum;
    }),
  );
}

export function matAdd(a: Matrix, b: Matrix): Matrix {
  const [n, m] = dims(a);
  const [n2, m2] = dims(b);
  if (n !== n2 || m !== m2) throw new RangeError('dimensions differ');
  return a.map((row, i) => row.map((v, j) => v.add(b[i][j])));
}

export function transpose(a: Matrix): Matrix {
  const [n, m] = dims(a);
  return Array.from({ length: m }, (_, j) => Array.from({ length: n }, (_, i) => a[i][j]));
}

export function det(a: Matrix): Rat {
  const [n, m] = dims(a);
  if (n !== m) throw new RangeError('determinant needs a square matrix');
  const w = copy(a);
  let result = Rat.ONE;
  for (let c = 0; c < n; c++) {
    let p = c;
    while (p < n && w[p][c].sign() === 0) p++;
    if (p === n) return Rat.ZERO;
    if (p !== c) { [w[p], w[c]] = [w[c], w[p]]; result = result.neg(); }
    result = result.mul(w[c][c]);
    for (let r = c + 1; r < n; r++) {
      const f = w[r][c].div(w[c][c]);
      if (f.sign() !== 0) for (let k = c; k < n; k++) w[r][k] = w[r][k].sub(f.mul(w[c][k]));
    }
  }
  return result;
}

/** Gauss–Jordan inverse; null when singular. */
export function inverse(a: Matrix): Matrix | null {
  const [n, m] = dims(a);
  if (n !== m) throw new RangeError('inverse needs a square matrix');
  const w: Matrix = a.map((row, i) => [...row, ...Array.from({ length: n }, (_, j) => (i === j ? Rat.ONE : Rat.ZERO))]);
  for (let c = 0; c < n; c++) {
    let p = c;
    while (p < n && w[p][c].sign() === 0) p++;
    if (p === n) return null;
    if (p !== c) [w[p], w[c]] = [w[c], w[p]];
    const pivot = w[c][c];
    w[c] = w[c].map((v) => v.div(pivot));
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = w[r][c];
      if (f.sign() !== 0) w[r] = w[r].map((v, k) => v.sub(f.mul(w[c][k])));
    }
  }
  return w.map((row) => row.slice(n));
}

export function rank(a: Matrix): number {
  const [n, m] = dims(a);
  const w = copy(a);
  let r = 0;
  for (let c = 0; c < m && r < n; c++) {
    let p = r;
    while (p < n && w[p][c].sign() === 0) p++;
    if (p === n) continue;
    [w[p], w[r]] = [w[r], w[p]];
    for (let i = r + 1; i < n; i++) {
      const f = w[i][c].div(w[r][c]);
      if (f.sign() !== 0) for (let k = c; k < m; k++) w[i][k] = w[i][k].sub(f.mul(w[r][k]));
    }
    r++;
  }
  return r;
}
