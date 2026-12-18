/**
 * Pixel confetti (brief 7.9, docs/DESIGN.md section 6): motion.confettiPixels hard-edged squares, no blur, no fade.
 * The pieces are made from a fixed seed, so a burst always looks the same and the maths can be tested.
 */
import { motion } from '../design/tokens';
import type { MotionMode } from './motionPlan';

export interface Piece {
  /** sideways reach in points over the whole burst (negative = left) */
  vx: number;
  /** upward launch in points (negative = up) */
  vy: number;
  /** whole points, so it stays a hard pixel */
  size: number;
  colorIndex: number;
  /** fraction of the burst before this piece leaves */
  delay: number;
}

export const CONFETTI_MS = 1100;
/** Gravity: how far a piece falls over the burst, in points. */
export const CONFETTI_FALL = 720;
/** Positions snap to this grid so the motion steps like a pixel, not like a float. */
export const CONFETTI_GRID = 3;

function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function makePieces(count: number = motion.confettiPixels, colors = 5, seed = 20260101): Piece[] {
  const rnd = lcg(seed);
  const out: Piece[] = [];
  for (let i = 0; i < count; i++) {
    const side = rnd() < 0.5 ? -1 : 1;
    out.push({
      vx: side * (30 + rnd() * 150),
      vy: -(300 + rnd() * 170),
      size: 6 + Math.floor(rnd() * 4) * 2, // 6, 8, 10 or 12
      colorIndex: i % Math.max(1, colors),
      delay: rnd() * 0.2,
    });
  }
  return out;
}

export interface PiecePose { x: number; y: number; visible: boolean }

/** Where a piece is at burst progress `p` (0 to 1). Hidden before it leaves and once it has landed (a hard cut, no fade). */
export function piecePose(piece: Piece, p: number): PiecePose {
  'worklet'; // read on the UI thread by animated styles
  const span = 1 - piece.delay;
  const t = span <= 0 ? 1 : (p - piece.delay) / span;
  if (t <= 0 || t >= 1) return { x: 0, y: 0, visible: false };
  const snap = (v: number) => Math.round(v / CONFETTI_GRID) * CONFETTI_GRID;
  return { x: snap(piece.vx * t), y: snap(piece.vy * t + CONFETTI_FALL * t * t), visible: true };
}

export interface CelebrationPlan { confetti: boolean; holdMs: number }

/** Only full motion plays the burst. Without it the success haptic and the words are the whole moment and nothing waits. */
export function celebrationPlan(mode: MotionMode): CelebrationPlan {
  return mode === 'full' ? { confetti: true, holdMs: CONFETTI_MS } : { confetti: false, holdMs: 0 };
}
