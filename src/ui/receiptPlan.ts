/**
 * The decisions behind the receipt and the coins, as plain functions (no React, no Reanimated), so they can be tested.
 * Motion tiers are described in docs/design/calcCalc-design-brief.md section 5; the receipt is section 7.6.
 */
import { motion } from '../design/tokens';

/** At most this many coins are drawn; more people than that show the first coins and a count. */
export const COIN_CAP = 8;

/** How many coins to draw for this many people (never fewer than 0, never more than the cap). */
export function coinCount(people: number): number {
  if (!Number.isFinite(people) || people < 1) return 0;
  return Math.min(Math.floor(people), COIN_CAP);
}

/** How many people the "+n" count stands for when there are more people than coins. */
export function coinOverflow(people: number): number {
  if (!Number.isFinite(people)) return 0;
  return Math.max(0, Math.floor(people) - COIN_CAP);
}

/** Delay before line `i` of the receipt prints: the enter token's stagger, capped like the token's maxStagger. */
export function printDelayMs(i: number): number {
  return Math.min(Math.max(0, i), motion.enter.maxStagger) * motion.enter.staggerMs;
}

/** Delay before coin `i` drops: one every 45 ms, capped at the coin cap. */
export function coinDelayMs(i: number): number {
  return Math.min(Math.max(0, i), COIN_CAP - 1) * motion.enter.staggerMs;
}

/**
 * The zigzag bottom edge of a receipt (a torn, perforated look), as an SVG path: it runs left to right along the
 * top, then back along `tooth`-wide teeth that are `depth` deep. Width is rounded down to a whole number of teeth so
 * the edge ends on a point at both sides.
 */
export function zigzagPath(width: number, tooth: number, depth: number): { d: string; teeth: number; width: number } {
  const teeth = Math.max(1, Math.floor(width / Math.max(1, tooth)));
  const step = width / teeth;
  let d = `M0 0 L${width} 0`;
  for (let i = teeth; i > 0; i--) {
    const xRight = i * step;
    const xMid = xRight - step / 2;
    d += ` L${round(xMid)} ${depth} L${round(xRight - step)} 0`;
  }
  return { d: `${d} Z`, teeth, width };
}

/** The same edge as a polyline only (no top edge, no close), for the ink stroke along the teeth. */
export function zigzagLine(width: number, tooth: number, depth: number): string {
  const teeth = Math.max(1, Math.floor(width / Math.max(1, tooth)));
  const step = width / teeth;
  let d = 'M0 0';
  for (let i = 0; i < teeth; i++) d += ` L${round(i * step + step / 2)} ${depth} L${round((i + 1) * step)} 0`;
  return d;
}

const round = (n: number) => Math.round(n * 100) / 100;
