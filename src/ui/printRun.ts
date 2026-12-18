/**
 * The colourway print run (brief 7.8): the new accent ink spreads from the tapped swatch across the screen,
 * then the colourway is committed and the ink lifts. Plain functions, so the geometry and the gate can be tested.
 */
import type { MotionMode } from './motionPlan';

export const PRINT_SPREAD_MS = 350;
export const PRINT_LIFT_MS = 150;

export interface PrintRunPlan { run: boolean; spreadMs: number; liftMs: number }

/** Only full motion runs it. Reduce Motion, calm and screenshot builds change the colourway at once, with no animation. */
export function printRunPlan(mode: MotionMode): PrintRunPlan {
  return mode === 'full'
    ? { run: true, spreadMs: PRINT_SPREAD_MS, liftMs: PRINT_LIFT_MS }
    : { run: false, spreadMs: 0, liftMs: 0 };
}

/**
 * Side of the smallest square centred on (px, py) that covers a w by h area. The ink is a hard-edged square
 * (the house style has no circles), so its reach is the farthest corner measured along the longer axis.
 */
export function coverSide(px: number, py: number, w: number, h: number): number {
  const dx = Math.max(px, w - px);
  const dy = Math.max(py, h - py);
  return 2 * Math.max(dx, dy, 1);
}
