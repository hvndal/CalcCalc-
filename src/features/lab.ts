import { Rat } from '../engine/rat';
import { parseNumber } from '../engine/format';
import type { NumberSyntax } from '../engine/numberSyntax';

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const sup = (n: number) => Array.from(String(n), (d) => SUP[+d]).join('');

/** [{p:2n,e:3},{p:3n,e:1}] → "2³ × 3". */
export function formatFactors(f: { p: bigint; e: number }[]): string {
  return f.map(({ p, e }) => (e > 1 ? `${p}${sup(e)}` : `${p}`)).join(' × ');
}

/** Whole number n with 2 <= n < 2^63 (the engine factors that range quickly); null otherwise. */
export function parseFactorable(text: string): { n: bigint } | { error: 'syntax' | 'range' } {
  const s = text.replace(/[\s,_]/g, '');
  if (!/^\d+$/.test(s)) return { error: 'syntax' };
  if (s.length > 19) return { error: 'range' };
  const n = BigInt(s);
  return n < 2n || n >= 1n << 63n ? { error: 'range' } : { n };
}

/** Grid of cell texts → rational matrix; null when any cell is blank or unreadable. */
export function parseMatrix(cells: string[][], syntax?: NumberSyntax): Rat[][] | null {
  const out: Rat[][] = [];
  for (const row of cells) {
    const r: Rat[] = [];
    for (const c of row) {
      const v = c.trim() === '' ? null : parseNumber(c, syntax);
      if (!v) return null;
      r.push(v);
    }
    out.push(r);
  }
  return out;
}

/** Non-negative decimal/fraction for √ (blank → null). */
export function parseRadicand(text: string, syntax?: NumberSyntax): Rat | null {
  if (!text.trim()) return null;
  const r = parseNumber(text, syntax);
  return r && r.sign() >= 0 ? r : null;
}
