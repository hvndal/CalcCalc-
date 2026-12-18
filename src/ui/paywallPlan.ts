/**
 * The paywall's decisions as plain functions (no React), so they can be tested.
 * Brief sections 7.8 and 7.9.
 */
import { colorways, palette, type ColorwayId } from '../design/tokens';
import type { PlanOffer } from '../entitlements/types';

/** The colourways that need Pro, in the order the tokens list them (five today). */
export function proColorways(): ColorwayId[] {
  return (Object.keys(colorways) as ColorwayId[]).filter((id) => colorways[id].pro);
}

/** A route parameter may arrive as a string, a list of strings or nothing. Anything that is not a colourway id is ignored. */
export function parseColorway(v: unknown, fallback: ColorwayId): ColorwayId {
  const s = Array.isArray(v) ? v[0] : v;
  return typeof s === 'string' && Object.prototype.hasOwnProperty.call(colorways, s) ? (s as ColorwayId) : fallback;
}

/** Which colourway the paywall first previews: the one the person tapped, else the one they use if it is Pro, else the first Pro one. */
export function initialPreview(param: unknown, saved: ColorwayId): ColorwayId {
  const pro = proColorways();
  const asked = parseColorway(param, saved);
  if (pro.includes(asked)) return asked;
  return pro.includes(saved) ? saved : pro[0];
}

function channel(v: number): number {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/** WCAG relative luminance of a #rrggbb colour. */
export function luminance(hex: string): number {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** WCAG contrast ratio between two #rrggbb colours (1 to 21). */
export function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Of two candidate text colours, the one that reads better on `bg`. A retinted button must not trust one fixed text colour. */
export function readableOn(bg: string, a: string = palette.paper, b: string = palette.ink): string {
  return contrast(a, bg) >= contrast(b, bg) ? a : b;
}

/** The words for the buy button: which copy, and which period string, for an offer id. All the text still comes from t(). */
export function buyCopy(id: PlanOffer['id']): { key: 'paywall.buy' | 'paywall.buyOnce'; planKey: string; periodKey: string | null } {
  if (id === 'lifetime') return { key: 'paywall.buyOnce', planKey: 'paywall.lifetime', periodKey: null };
  return { key: 'paywall.buy', planKey: `paywall.${id}`, periodKey: id === 'yearly' ? 'paywall.perYear' : 'paywall.perMonth' };
}

/** Points of a scalloped seal: `n` teeth alternating between two radii, as an SVG polygon string. */
export function sealPoints(n: number, outer: number, inner: number, cx: number, cy: number): string {
  const pts: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (Math.PI * i) / n - Math.PI / 2;
    pts.push(`${+(cx + r * Math.cos(a)).toFixed(2)},${+(cy + r * Math.sin(a)).toFixed(2)}`);
  }
  return pts.join(' ');
}

/** A pixel "P" on a 4 by 5 grid; the Pro mark is drawn from it so it stays hard-edged. */
export const PIXEL_P = ['XXX.', 'X..X', 'XXX.', 'X...', 'X...'] as const;

export interface PixelRect { x: number; y: number; w: number; h: number }

/** One rectangle per filled cell of a pattern, `cell` points wide, starting at (x0, y0). */
export function pixelRects(pattern: readonly string[], cell: number, x0: number, y0: number): PixelRect[] {
  const out: PixelRect[] = [];
  pattern.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) if (row[c] === 'X') out.push({ x: x0 + c * cell, y: y0 + r * cell, w: cell, h: cell });
  });
  return out;
}
