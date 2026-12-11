/**
 * Screenshot fixtures. Only active when the WEB bundle is built with EXPO_PUBLIC_SHOT=1
 * (scripts/make-store-shots.mjs). In every other build (store, dev, jest) each helper
 * returns its default, so behaviour is unchanged.
 *
 * Usage: `useState(shotStr('expr', '1/3 + 1/6'))` reads `?expr=` from the page URL.
 */
const ON = process.env.EXPO_PUBLIC_SHOT === '1';

function query(): URLSearchParams | null {
  if (!ON || typeof window === 'undefined') return null;
  const loc = (window as { location?: { search?: string } }).location;
  if (!loc || typeof loc.search !== 'string') return null; // native: window exists, location does not
  return new URLSearchParams(loc.search);
}

/** Raw string param. A param that is present but empty returns '' (so a fixture can blank a field). */
export function shotStr(name: string, fallback: string): string {
  const v = query()?.get(name);
  return v === null || v === undefined ? fallback : v;
}

export function shotNum(name: string, fallback: number): number {
  const v = query()?.get(name);
  if (v === null || v === undefined || v.trim() === '') return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

/** One of a closed set of values; anything else returns the fallback. */
export function shotEnum<T extends string>(name: string, allowed: readonly T[], fallback: T): T {
  const v = query()?.get(name);
  return v !== null && v !== undefined && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;
}

/** "a/b" -> ['a', 'b'] (used for the stacked fraction boxes on the School screen). */
export function shotFraction(name: string, fallback: [string, string]): [string, string] {
  const v = query()?.get(name);
  if (!v) return fallback;
  const [n, d] = v.split('/');
  return [(n ?? '').trim(), (d ?? '1').trim()];
}
