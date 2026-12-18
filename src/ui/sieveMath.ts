/**
 * The sieve of Eratosthenes as data: which numbers are crossed out, and in what order, so the grid can cross them out
 * multiple by multiple. Pure, so it can be tested. The grid is capped so the animation stays short and the cells big.
 */

/** The largest grid drawn. 100 numbers in ten rows of ten is the classic picture and fits a phone. */
export const SIEVE_MAX = 100;
/** The smallest grid drawn, so a small number still sits in a grid worth looking at. */
export const SIEVE_MIN = 30;

/**
 * How far the grid goes for the number typed: that number rounded up to a whole row of ten when it is in range
 * (never fewer than SIEVE_MIN), otherwise the cap. `n` may be anything the user typed; garbage gives the cap.
 */
export function sieveLimit(n: bigint | number | null | undefined): number {
  if (n === null || n === undefined) return SIEVE_MAX;
  const v = typeof n === 'bigint' ? (n > BigInt(SIEVE_MAX) || n < 0n ? NaN : Number(n)) : n;
  if (!Number.isFinite(v) || v < 2 || v > SIEVE_MAX) return SIEVE_MAX;
  return Math.min(SIEVE_MAX, Math.max(SIEVE_MIN, Math.ceil(v / 10) * 10));
}

export interface SieveRun {
  limit: number;
  /** For each crossed-out number: its position in the order they are crossed out (0 first). */
  order: Map<number, number>;
  /** For each crossed-out number: the prime whose multiple crossed it out first. */
  by: Map<number, number>;
  /** How many numbers get crossed out (the length of `order`). */
  total: number;
  /** The numbers left standing from 2 up, which are the primes. */
  primes: number[];
  /** The primes whose multiples are crossed out, in order (those up to the square root of the limit). */
  crossers: number[];
}

/**
 * Runs the sieve to `limit`: for each prime p still standing with p squared within the limit, cross out p squared,
 * p squared plus p, and so on. A number that is already crossed out is not crossed out twice.
 */
export function sieveRun(limit: number): SieveRun {
  const lim = Math.max(2, Math.min(SIEVE_MAX, Math.floor(limit)));
  const order = new Map<number, number>();
  const by = new Map<number, number>();
  const crossers: number[] = [];
  let k = 0;
  for (let p = 2; p * p <= lim; p++) {
    if (order.has(p)) continue; // crossed out, so not a prime
    crossers.push(p);
    for (let m = p * p; m <= lim; m += p) {
      if (order.has(m)) continue;
      order.set(m, k++);
      by.set(m, p);
    }
  }
  const primes: number[] = [];
  for (let n = 2; n <= lim; n++) if (!order.has(n)) primes.push(n);
  return { limit: lim, order, by, total: k, primes, crossers };
}

/** How long the whole crossing out takes (ms), at `stepMs` per number, capped so a tap is never needed to move on. */
export function sieveDurationMs(total: number, stepMs = 35, capMs = 3000): number {
  return Math.min(capMs, Math.max(0, total) * stepMs + stepMs);
}
