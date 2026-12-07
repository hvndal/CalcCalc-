/**
 * What Home shows first, worked out from the three first-launch answers.
 *
 * Pure (no React, no storage). The answers narrow the first screen only: every tool stays
 * reachable under "all tools", and "numbers are hard for me" is a separate switch that changes
 * how things look, never which tools exist.
 */
import type { ModuleId } from '../modules/registry';

export type Who = 'me' | 'child' | 'students';
export type Level = 'primary' | 'middle' | 'high' | 'college' | 'adult';
export type Purpose = 'everyday' | 'homework' | 'college' | 'teaching';

export const WHO: readonly Who[] = ['me', 'child', 'students'];
export const LEVELS: readonly Level[] = ['primary', 'middle', 'high', 'college', 'adult'];
export const PURPOSES: readonly Purpose[] = ['everyday', 'homework', 'college', 'teaching'];

export interface Profile {
  who: Who | null;
  level: Level | null;
  purposes: readonly Purpose[];
}

export type Track = 'everyday' | 'school' | 'college' | 'homeschool';

/** The one label Home shows for the setup. Teaching wins, then college, then school. */
export function trackOf(p: Profile): Track {
  if (p.who === 'students' || p.purposes.includes('teaching')) return 'homeschool';
  if (p.purposes.includes('college') || (p.level === 'college' && !p.purposes.includes('everyday'))) return 'college';
  if (p.purposes.includes('homework') || p.who === 'child' || p.level === 'primary' || p.level === 'middle' || p.level === 'high') {
    return p.purposes.length === 1 && p.purposes[0] === 'everyday' ? 'everyday' : 'school';
  }
  return 'everyday';
}

/** Wanted order per track. Modules that are not built yet are simply skipped by `featured`. */
const ORDER: Record<Track, readonly ModuleId[]> = {
  homeschool: ['school', 'fractions', 'calculator', 'money', 'cooking', 'build'],
  school: ['school', 'fractions', 'calculator', 'money', 'cooking', 'build'],
  college: ['discrete', 'calc101', 'calc102', 'calculator', 'lab', 'fractions', 'calc103'],
  everyday: ['calculator', 'cooking', 'money', 'build', 'fractions', 'school'],
};

export const FEATURED_MAX = 4;

/** Has the person answered anything? If not, Home shows every tool as before. */
export function isAnswered(p: Profile): boolean {
  return p.who !== null || p.level !== null || p.purposes.length > 0;
}

/**
 * Up to four tools for the first screen, in order, from the modules that exist today.
 * Extra purposes add their first tool, so "college + everyday" still shows cooking.
 */
export function featured(p: Profile, available: readonly ModuleId[]): ModuleId[] {
  const open = new Set(available);
  const out: ModuleId[] = [];
  const push = (id: ModuleId) => {
    if (open.has(id) && !out.includes(id) && out.length < FEATURED_MAX) out.push(id);
  };
  const track = trackOf(p);
  const extras: ModuleId[] = [];
  if (track !== 'everyday' && p.purposes.includes('everyday')) extras.push('cooking');
  if (track !== 'college' && p.purposes.includes('college')) extras.push('discrete', 'lab');
  const main = ORDER[track];
  // leave room for the extras, then top up from the track's own list
  main.slice(0, FEATURED_MAX).forEach((id) => {
    if (out.length < FEATURED_MAX - extras.filter((e) => open.has(e)).slice(0, 1).length) push(id);
  });
  extras.forEach(push);
  main.forEach(push);
  // while a track's own tools are still being built, top the screen up with everyday ones
  ORDER.everyday.forEach(push);
  return out;
}

/** Tasks for the calm Home (four big rows), by track. Ids from src/modules/tasks.ts. */
const CALM_TASKS: Record<Track, readonly string[]> = {
  everyday: ['order-of-operations', 'split-bill', 'scale-recipe', 'sale-price', 'add-lengths'],
  school: ['fraction-steps', 'order-of-operations', 'simplify-fraction', 'split-bill', 'exact-sum'],
  homeschool: ['fraction-steps', 'order-of-operations', 'simplify-fraction', 'split-bill', 'exact-sum'],
  college: ['check-argument', 'order-of-operations', 'derivative', 'truth-table', 'polynomial-derivative', 'split-bill', 'exact-sum'],
};

export function calmTasks(p: Profile, availableTaskIds: readonly string[]): string[] {
  const open = new Set(availableTaskIds);
  const picked = CALM_TASKS[trackOf(p)].filter((id) => open.has(id));
  for (const id of CALM_TASKS.everyday) if (picked.length < FEATURED_MAX && open.has(id) && !picked.includes(id)) picked.push(id);
  return picked.slice(0, FEATURED_MAX);
}
