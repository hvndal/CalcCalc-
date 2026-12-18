/**
 * Onboarding as plain functions (no React, no storage), so the flow can be tested.
 *
 * The flow is a logo, three illustrated slides (what it does, pick your ink, calm) and one compact "make it yours"
 * step that still collects the answers Home and the tools read (who, level, purposes). Nothing here asks for an
 * answer before moving on: whatever was not answered gets a plain default when the person leaves (see `withDefaults`).
 */
import type { Level, Who } from './profile';

export const SLIDE_COUNT = 3;
/** 0 logo, 1 to 3 slides, 4 "make it yours". */
export const LAST_STEP = 4;
export const SLIDES = ['maths', 'ink', 'calm'] as const;
export type Slide = (typeof SLIDES)[number];

export function slideOf(step: number): Slide | null {
  return step >= 1 && step <= SLIDE_COUNT ? SLIDES[step - 1] : null;
}

/** "1 of 3" for the slides; the last step has no counter. */
export function counterOf(step: number): { n: number; total: number } | null {
  return slideOf(step) ? { n: step, total: SLIDE_COUNT } : null;
}

export function nextStep(step: number): number {
  return Math.min(LAST_STEP, step + 1);
}

export function backStep(step: number): number {
  return Math.max(1, step - 1);
}

/** Where the flow opens: the logo, or (opened again from Settings to change answers) straight at the questions. */
export function startStep(edit: boolean): number {
  return edit ? LAST_STEP : 0;
}

/** The label of the top-right chip: "skip" on the first slides, "later" on the last two steps. */
export function exitLabel(step: number): 'skip' | 'later' {
  return step >= SLIDE_COUNT ? 'later' : 'skip';
}

/** Progress dots: the lit one is 30 x 10, the others 10 x 10 circles (Figma). Width as well as colour, so colour is not the only signal. */
export function dotSize(active: boolean): { w: number; h: number } {
  'worklet';
  return { w: active ? 30 : 10, h: 10 };
}

/** What gets saved when someone leaves with questions unanswered: the plainest setup, never "unset". */
export const DEFAULT_WHO: Who = 'me';
export const DEFAULT_LEVEL: Level = 'adult';

export function withDefaults(a: { who: Who | null; level: Level | null }): { who: Who; level: Level } {
  return { who: a.who ?? DEFAULT_WHO, level: a.level ?? DEFAULT_LEVEL };
}

export interface Dot { x: number; y: number; r: number }

/**
 * A halftone disc: dots on a square grid inside a circle of `radius`, smaller toward the rim, like a riso print.
 * Centred on (0, 0). `pitch` is the grid step.
 */
export function halftoneDots(radius: number, pitch: number): Dot[] {
  const out: Dot[] = [];
  const n = Math.floor(radius / pitch);
  for (let i = -n; i <= n; i++) {
    for (let j = -n; j <= n; j++) {
      const x = i * pitch + (j % 2 === 0 ? 0 : pitch / 2);
      const y = j * pitch * 0.87;
      const d = Math.hypot(x, y);
      if (d > radius - pitch * 0.4) continue;
      const k = 1 - d / radius; // 1 in the middle, 0 at the rim
      out.push({ x: +x.toFixed(2), y: +y.toFixed(2), r: +(pitch * (0.18 + 0.2 * k)).toFixed(2) });
    }
  }
  return out;
}
