/**
 * Home's four space tabs, its glyph tiles and the Plus card copy, as pure functions (no React, no storage).
 *
 * Everyday and Study are the two persisted spaces (profile.ts). Kitchen and Build are views: they list the one
 * module that exists for them today and are never saved, so the saved space and the profile logic stay as they were.
 */
import type { ModuleId } from '../modules/registry';
import { SPACES, type Space } from './profile';
import type { PlanOffer } from '../entitlements/types';

export type HomeTab = Space | 'kitchen' | 'build';
export const HOME_TABS: readonly HomeTab[] = [...SPACES, 'kitchen', 'build'];

/** What each view-only tab lists. The module must also be available (see tabTools). */
const VIEW_TOOLS: Record<'kitchen' | 'build', readonly ModuleId[]> = {
  kitchen: ['cooking'],
  build: ['build'],
};

export function isSpaceTab(tab: HomeTab): tab is Space {
  return tab === 'everyday' || tab === 'study';
}

/** The tools a tab lists: a space leads with `spaceTools` (homeTools), a view lists its own modules that exist. */
export function tabTools(tab: HomeTab, spaceTools: readonly ModuleId[], available: readonly ModuleId[]): ModuleId[] {
  if (isSpaceTab(tab)) return [...spaceTools];
  const open = new Set(available);
  return VIEW_TOOLS[tab].filter((id) => open.has(id));
}

/** The text on a tool tile, like the Figma tiles: a short glyph, not a drawing. */
const GLYPH: Record<ModuleId, string> = {
  calculator: '=',
  cooking: 'g',
  build: 'in',
  money: '$',
  school: '1/2',
  loans: 'APR',
  dates: '31',
  health: 'BMI',
  grades: 'A+',
  fractions: 'a/b',
  discrete: '∧',
  lab: '∫',
  calc101: 'd/dx',
  calc102: '∑',
  calc103: '∂',
};

export function glyphOf(id: ModuleId): string {
  return GLYPH[id];
}

/** Glyphs outside the pixel face (logic and calculus symbols) need the symbol face. */
export function glyphNeedsSymbolFace(glyph: string): boolean {
  return /[^\x20-\x7e]/.test(glyph);
}

export interface TabFrame { x: number; w: number }

/**
 * Where the sliding indicator sits for each tab, from the tabs' measured frames. `ready` is false until every tab
 * has been measured, and until then the chosen tab paints its own fill. Inputs for interpolation are 0..n-1.
 */
export function indicatorTargets(frames: readonly (TabFrame | undefined)[]): { ready: boolean; xs: number[]; ws: number[] } {
  const ready = frames.length > 0 && frames.every((f) => f !== undefined && f.w > 0);
  const xs = frames.map((f) => (f ? f.x : 0));
  const ws = frames.map((f) => (f ? f.w : 0));
  return { ready, xs, ws };
}

/** Linear x / width at a fractional position (the spring can overshoot, so it is clamped to the ends). */
export function indicatorAt(pos: number, xs: readonly number[], ws: readonly number[]): { x: number; w: number } {
  'worklet';
  const n = xs.length;
  if (n === 0) return { x: 0, w: 0 };
  const p = Math.min(n - 1, Math.max(0, pos));
  const i = Math.min(n - 2 < 0 ? 0 : n - 2, Math.floor(p));
  const j = Math.min(n - 1, i + 1);
  const f = p - i;
  return { x: xs[i] + (xs[j] - xs[i]) * f, w: ws[i] + (ws[j] - ws[i]) * f };
}

/** "5 of 11": how many tools this list shows out of how many exist. */
export function toolCount(shown: number, total: number): { shown: number; total: number } {
  return { shown, total: Math.max(total, shown) };
}

export interface PlusTrial {
  /** true only when the store says this person is eligible for a free trial on the plan Home leads with. */
  eligible: boolean;
  /** The store's own words for the trial ("7 days free"), when it gave them. Never made up here. */
  description: string | null;
}

/**
 * The trial line of the Plus card. It comes only from the loaded offers: the yearly plan first, else the monthly one.
 * No offers (not loaded, offline, no store) or nobody eligible means no trial text at all.
 */
export function plusTrial(offers: readonly PlanOffer[]): PlusTrial {
  const lead = offers.find((o) => o.id === 'yearly') ?? offers.find((o) => o.id === 'monthly');
  if (!lead || !lead.trialEligible) return { eligible: false, description: null };
  const d = lead.trialDescription?.trim();
  return { eligible: true, description: d ? d : null };
}
