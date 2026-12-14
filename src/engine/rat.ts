/** Exact rational numbers on bigint. Always normalised: d > 0, gcd(|n|, d) = 1. */
export const gcd = (a: bigint, b: bigint): bigint => {
  a = a < 0n ? -a : a; b = b < 0n ? -b : b;
  while (b) [a, b] = [b, a % b];
  return a;
};
export const lcm = (a: bigint, b: bigint): bigint => (a === 0n || b === 0n ? 0n : ((a < 0n ? -a : a) / gcd(a, b)) * (b < 0n ? -b : b));

export class Rat {
  readonly n: bigint;
  readonly d: bigint;
  private constructor(n: bigint, d: bigint) {
    if (d === 0n) throw new RangeError('division by zero');
    if (d < 0n) { n = -n; d = -d; }
    const g = gcd(n, d);
    this.n = g > 1n ? n / g : n;
    this.d = g > 1n ? d / g : d;
  }
  static readonly ZERO = new Rat(0n, 1n);
  static readonly ONE = new Rat(1n, 1n);
  /** number must be a safe integer; string = "12", "-3/4" or decimal "1.25" / "-0.5". */
  static of(n: bigint | number | string, d: bigint | number = 1n): Rat {
    if (typeof n === 'string') {
      const s = n.trim();
      const m = /^([+-]?)(\d+)(?:\.(\d+))?(?:\/(\d+))?$/.exec(s);
      if (!m) throw new SyntaxError(`bad rational: ${n}`);
      const frac = m[3] ?? '';
      let num = BigInt(m[2] + frac) * (m[1] === '-' ? -1n : 1n);
      let den = 10n ** BigInt(frac.length);
      if (m[4] !== undefined) den *= BigInt(m[4]);
      return new Rat(num, den * BigInt(d));
    }
    if (typeof n === 'number' && !Number.isSafeInteger(n)) throw new RangeError('not a safe integer');
    if (typeof d === 'number' && !Number.isSafeInteger(d)) throw new RangeError('not a safe integer');
    return new Rat(BigInt(n), BigInt(d));
  }
  add(o: Rat): Rat { return new Rat(this.n * o.d + o.n * this.d, this.d * o.d); }
  sub(o: Rat): Rat { return new Rat(this.n * o.d - o.n * this.d, this.d * o.d); }
  mul(o: Rat): Rat { return new Rat(this.n * o.n, this.d * o.d); }
  div(o: Rat): Rat { return new Rat(this.n * o.d, this.d * o.n); }
  neg(): Rat { return new Rat(-this.n, this.d); }
  abs(): Rat { return this.n < 0n ? this.neg() : this; }
  inv(): Rat { return new Rat(this.d, this.n); }
  pow(e: number): Rat {
    if (!Number.isInteger(e)) throw new RangeError('integer exponent required');
    const k = BigInt(Math.abs(e));
    const r = new Rat(this.n ** k, this.d ** k);
    return e < 0 ? r.inv() : r;
  }
  cmp(o: Rat): -1 | 0 | 1 { const x = this.n * o.d, y = o.n * this.d; return x < y ? -1 : x > y ? 1 : 0; }
  eq(o: Rat): boolean { return this.n === o.n && this.d === o.d; }
  lt(o: Rat): boolean { return this.cmp(o) < 0; }
  gt(o: Rat): boolean { return this.cmp(o) > 0; }
  lte(o: Rat): boolean { return this.cmp(o) <= 0; }
  gte(o: Rat): boolean { return this.cmp(o) >= 0; }
  isInt(): boolean { return this.d === 1n; }
  sign(): -1 | 0 | 1 { return this.n < 0n ? -1 : this.n > 0n ? 1 : 0; }
  floor(): bigint { const q = this.n / this.d; return this.n < 0n && this.n % this.d !== 0n ? q - 1n : q; }
  ceil(): bigint { return -this.neg().floor(); }
  trunc(): bigint { return this.n / this.d; }
  /** Round to an integer. Default half away from zero ("half-up" for positive money). */
  round(mode: 'half-up' | 'half-even' | 'half-away' = 'half-away'): bigint {
    const two = new Rat(1n, 2n);
    const fl = this.floor();
    const diff = this.sub(new Rat(fl, 1n)).cmp(two); // fractional part vs 1/2
    if (diff < 0) return fl;
    if (diff > 0) return fl + 1n;
    if (mode === 'half-even') return fl % 2n === 0n ? fl : fl + 1n;
    if (mode === 'half-up') return fl + 1n;
    return this.n < 0n ? fl : fl + 1n; // half-away-from-zero
  }
  toNumber(): number {
    const neg = this.n < 0n, n = neg ? -this.n : this.n;
    const bits = (x: bigint) => x.toString(2).length;
    const shift = Math.max(0, bits(this.d) - bits(n) + 60);
    let q = Number((n << BigInt(shift)) / this.d);
    // Undo the shift in steps of at most 2^1000: Math.pow(2, shift) is Infinity from shift 1024, which made tiny values 0.
    for (let s = shift; s > 0; s -= 1000) q /= Math.pow(2, Math.min(s, 1000));
    return neg ? -q : q;
  }
  toString(): string { return this.d === 1n ? `${this.n}` : `${this.n}/${this.d}`; }
}
