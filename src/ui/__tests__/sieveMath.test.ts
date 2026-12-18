import { SIEVE_MAX, SIEVE_MIN, sieveDurationMs, sieveLimit, sieveRun } from '../sieveMath';

describe('sieve', () => {
  it('finds the 25 primes up to 100', () => {
    const r = sieveRun(100);
    expect(r.primes).toHaveLength(25);
    expect(r.primes.slice(0, 10)).toEqual([2, 3, 5, 7, 11, 13, 17, 19, 23, 29]);
    expect(r.primes[24]).toBe(97);
  });

  it('crosses out every composite exactly once and no prime', () => {
    const r = sieveRun(100);
    expect(r.total).toBe(100 - 1 - 25); // 2..100 is 99 numbers, 25 are prime
    expect(r.order.size).toBe(r.total);
    const orders = [...r.order.values()].sort((a, b) => a - b);
    expect(orders).toEqual(Array.from({ length: r.total }, (_, i) => i));
    for (const p of r.primes) expect(r.order.has(p)).toBe(false);
    expect(r.order.has(1)).toBe(false); // 1 is neither: it is dimmed by the grid, not crossed
  });

  it('starts at the square of each prime and goes multiple by multiple', () => {
    const r = sieveRun(100);
    expect(r.crossers).toEqual([2, 3, 5, 7]);
    expect(r.order.get(4)).toBe(0);
    expect(r.order.get(6)).toBe(1);
    expect(r.order.get(8)).toBe(2);
    expect(r.by.get(4)).toBe(2);
    expect(r.by.get(9)).toBe(3); // 6 was already crossed by 2, so 3 starts at 9
    expect(r.by.get(15)).toBe(3);
    expect(r.by.get(25)).toBe(5);
    expect(r.by.get(49)).toBe(7);
    expect(r.order.get(2)).toBeUndefined();
  });

  it('crosses out in order of the multiples, before moving to the next prime', () => {
    const r = sieveRun(100);
    const last2 = Math.max(...[...r.by].filter(([, p]) => p === 2).map(([n]) => r.order.get(n)!));
    const first3 = Math.min(...[...r.by].filter(([, p]) => p === 3).map(([n]) => r.order.get(n)!));
    expect(last2).toBeLessThan(first3);
  });

  it('works for a small grid', () => {
    const r = sieveRun(30);
    expect(r.primes).toEqual([2, 3, 5, 7, 11, 13, 17, 19, 23, 29]);
    expect(r.crossers).toEqual([2, 3, 5]);
  });

  it('caps the grid', () => {
    expect(sieveRun(10_000).limit).toBe(SIEVE_MAX);
    expect(sieveRun(1).limit).toBe(2);
  });

  it('chooses the grid size from the number typed', () => {
    expect(sieveLimit(7n)).toBe(SIEVE_MIN);
    expect(sieveLimit(47n)).toBe(50);
    expect(sieveLimit(97n)).toBe(100);
    expect(sieveLimit(100n)).toBe(100);
    expect(sieveLimit(360360n)).toBe(SIEVE_MAX);
    expect(sieveLimit(-5n)).toBe(SIEVE_MAX);
    expect(sieveLimit(null)).toBe(SIEVE_MAX);
    expect(sieveLimit(undefined)).toBe(SIEVE_MAX);
    expect(sieveLimit(NaN)).toBe(SIEVE_MAX);
    expect(sieveLimit(1)).toBe(SIEVE_MAX);
    expect(sieveLimit(12345678901234567890n)).toBe(SIEVE_MAX);
  });

  it('keeps the whole crossing out short', () => {
    expect(sieveDurationMs(0)).toBe(35);
    expect(sieveDurationMs(74)).toBe(74 * 35 + 35);
    expect(sieveDurationMs(10_000)).toBe(3000);
  });
});
