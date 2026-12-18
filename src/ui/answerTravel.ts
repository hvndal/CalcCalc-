/**
 * The answer-travel numbers and frames as plain functions (no React), so they can be tested.
 * Storyboard: Figma "Storyboard / Answer travel" (12:1028). After "=" the typed value leaves the expression line at
 * scale 0.5, flies down to the result box, lands at 1.08 and settles to 1 on the tell spring (tier 3); the card's hard
 * shadow grows 0 -> 5 as the card is picked up. Reduce Motion: a 120 ms fade, no scale, no travel.
 *
 * One progress value `v` runs 0 -> 2. 0..1 is the flight (a short timing), 1..2 is the settle (a spring that starts at
 * 1 and overshoots a little past 2, which is why the settle leg is a spring and not a timing).
 */
import type { MotionMode } from './motionPlan';

export const TRAVEL = {
  fromScale: 0.5,
  fromOpacity: 0.6,
  /** Scale at the end of the flight, before it settles back to 1. */
  overshoot: 1.08,
  /** Length of the flight leg; the tell spring then settles (about 200 ms), so the whole thing is under 450 ms. */
  flightMs: 160,
  /** Reduce Motion: a fade only. */
  fadeMs: 120,
  fadeFromOpacity: 0.2,
  shadowFrom: 0,
  shadowTo: 5,
  /** `v` at rest. */
  rest: 2,
} as const;

export type TravelKind = 'tell' | 'fade' | 'none';

/** Only full motion travels; Reduce Motion fades; calm and screenshot builds show the end state at once. */
export function travelKind(mode: MotionMode): TravelKind {
  return mode === 'full' ? 'tell' : mode === 'reduced' ? 'fade' : 'none';
}

export interface TravelFrame { opacity: number; translateY: number; scale: number }

const clamp01 = (x: number) => {
  'worklet';
  return Math.min(Math.max(x, 0), 1);
};

/** The answer at progress `v`. `fromY` is where the flight starts, in pt relative to rest (negative = above). */
export function travelFrame(v: number, kind: TravelKind, fromY: number): TravelFrame {
  'worklet';
  if (kind === 'none') return { opacity: 1, translateY: 0, scale: 1 };
  if (kind === 'fade') return { opacity: TRAVEL.fadeFromOpacity + (1 - TRAVEL.fadeFromOpacity) * clamp01(v / TRAVEL.rest), translateY: 0, scale: 1 };
  if (v <= 1) {
    const p = clamp01(v);
    return {
      opacity: TRAVEL.fromOpacity + (1 - TRAVEL.fromOpacity) * p,
      translateY: fromY * (1 - p),
      scale: TRAVEL.fromScale + (TRAVEL.overshoot - TRAVEL.fromScale) * p,
    };
  }
  return { opacity: 1, translateY: 0, scale: TRAVEL.overshoot + (1 - TRAVEL.overshoot) * (v - 1) };
}

/** The hard shadow offset of the result card at progress `v`: 0 grows to 5 during the flight; always 5 without travel. */
export function shadowAt(v: number, kind: TravelKind): number {
  'worklet';
  if (kind !== 'tell') return TRAVEL.shadowTo;
  return TRAVEL.shadowFrom + (TRAVEL.shadowTo - TRAVEL.shadowFrom) * clamp01(v);
}

/**
 * How far above its resting place the answer starts, so it begins on the expression line. All numbers are layout
 * measurements in the same parent: the line row and the card by top and height, the card's padding and the label row
 * above the answer, and the answer box height. Never positive, and capped so a tall layout cannot throw it off screen.
 */
export function flightOffset(o: { lineY: number; lineH: number; cardY: number; cardPad: number; labelH: number; childH: number }): number {
  const lineCenter = o.lineY + o.lineH / 2;
  const childCenter = o.cardY + o.cardPad + o.labelH + o.childH / 2;
  return Math.max(-320, Math.min(0, Math.round(lineCenter - childCenter)));
}
