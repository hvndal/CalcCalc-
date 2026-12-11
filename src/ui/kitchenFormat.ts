import type { KitchenFraction } from '../engine/cooking';

const VULGAR: Record<string, string> = { '1/2': '½', '1/3': '⅓', '2/3': '⅔', '1/4': '¼', '3/4': '¾', '1/8': '⅛', '3/8': '⅜', '5/8': '⅝', '7/8': '⅞' };

/** "1 ½", "⅓", "2", "2/5" (falls back to ascii when no vulgar glyph exists). */
export function formatKitchen(k: KitchenFraction): string {
  const neg = k.value.sign() < 0 ? '-' : '';
  const w = k.whole < 0n ? -k.whole : k.whole;
  const n = k.num < 0n ? -k.num : k.num;
  const frac = n === 0n ? '' : (VULGAR[`${n}/${k.den}`] ?? `${n}/${k.den}`);
  if (!frac) return `${neg}${w}`;
  return w === 0n ? `${neg}${frac}` : `${neg}${w} ${frac}`;
}
