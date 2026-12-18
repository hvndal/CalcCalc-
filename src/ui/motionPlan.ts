/**
 * The decisions behind the motion, as plain functions (no React, no Reanimated), so they can be tested.
 * Tiers are described in docs/design/calcCalc-design-brief.md section 5.
 */
import { motion } from '../design/tokens';

/**
 * full     everything may move.
 * calm     "numbers are hard for me" is on: only the press state moves, nothing travels or springs.
 * reduced  the phone's Reduce Motion is on: no travel or spring; a short fade is allowed (Apple HIG).
 * shot     a screenshot build: hold perfectly still.
 */
export type MotionMode = 'full' | 'calm' | 'reduced' | 'shot';

export function motionMode(o: { reduced: boolean; calm: boolean; shot: boolean }): MotionMode {
  if (o.shot) return 'shot';
  if (o.reduced) return 'reduced';
  return o.calm ? 'calm' : 'full';
}

export type PressTier = 1 | 2;
export interface PressPlan { down: 'instant' | 'timing'; up: 'instant' | 'timing' | 'spring' }

/** How a press goes down and comes back. Tier 1 (keys) never springs; tier 2 settles with one spring on release. */
export function pressPlan(mode: MotionMode, tier: PressTier): PressPlan {
  if (mode === 'reduced' || mode === 'shot') return { down: 'instant', up: 'instant' };
  if (tier === 1) return { down: 'timing', up: 'timing' };
  return { down: 'timing', up: mode === 'full' ? 'spring' : 'timing' };
}

export type ShadowKind = 'card' | 'key' | 'pill';

/**
 * How far the FACE moves so the visible shadow offset changes while the shadow stays anchored.
 * `pressed` and `lifted` are 0..1. Pressed to 1 closes the offset to 0 (face moves +rest);
 * lifted to 1 opens it to `lift` (face moves -(lift - rest)). Positive = down and right.
 */
export function faceShift(rest: number, lift: number, pressed: number, lifted: number): number {
  'worklet'; // read on the UI thread by animated styles
  return rest * pressed - (lift - rest) * lifted;
}

/** The visible hard-shadow offset for those inputs. */
export function visibleOffset(rest: number, lift: number, pressed: number, lifted: number): number {
  return rest - faceShift(rest, lift, pressed, lifted);
}

/** The lifted offset for a kind, if it has one. */
export function liftOffset(kind: ShadowKind): number {
  if (kind === 'card') return motion.shadow.lift.card;
  if (kind === 'key') return motion.shadow.lift.key;
  return motion.shadow.rest.pill;
}

export interface LandPlan { kind: 'spring' | 'fade' | 'none'; fromY: number; fromOpacity: number }

/** How a result arrives. Only 'full' travels; Reduce Motion fades; calm and screenshots just show it. */
export function landPlan(mode: MotionMode): LandPlan {
  if (mode === 'full') return { kind: 'spring', fromY: 12, fromOpacity: 0.2 };
  if (mode === 'reduced') return { kind: 'fade', fromY: 0, fromOpacity: 0.2 };
  return { kind: 'none', fromY: 0, fromOpacity: 1 };
}

/** A sheet slides in with full motion and cross-fades otherwise. */
export function sheetStyle(mode: MotionMode): 'slide' | 'fade' {
  return mode === 'full' ? 'slide' : 'fade';
}

/** The grabber is dragged down; dragging up is ignored (the sheet does not detach from the bottom). */
export function dragOffset(dy: number): number {
  return dy > 0 ? dy : 0;
}

/** Let go past a third of the way down, or flick down. Thresholds are design choices, not platform values. */
export function shouldDismiss(dy: number, vy: number): boolean {
  return dy > 110 || (vy > 0.9 && dy > 24);
}

/** Dim of the page behind a sheet: follows how far the sheet is in view. 0.45 is the existing backdrop. */
export function backdropAlpha(ty: number, height: number, fade: number): number {
  'worklet'; // read on the UI thread by animated styles
  if (height <= 0) return 0.45 * fade;
  const shown = 1 - Math.min(Math.max(ty / height, 0), 1);
  return 0.45 * shown * fade;
}
