/**
 * What Home shows first, worked out from the three first-launch answers.
 *
 * Pure (no React, no storage). The answers choose the space Home opens on and the order of its
 * tools; every tool stays reachable (Home tiles, or search in the calm view) and the space can be changed in Settings.
 * "Numbers are hard for me" is a separate switch (calm view) that changes how things look and how
 * much is on screen at once, never which tools exist.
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

/**
 * The two spaces of the app. They hold the same tools and the same engine; a space decides which
 * tools Home leads with and how much working the tools show (everyday: the answer; study: the
 * working with the rule named). Calm view is not a third space: it is a layer over either one.
 */
export type Space = 'everyday' | 'study';
export const SPACES: readonly Space[] = ['everyday', 'study'];

/** The space the answers point to. School, college and teaching all open on study. */
export function defaultSpace(p: Profile): Space {
  return trackOf(p) === 'everyday' ? 'everyday' : 'study';
}

/** The space in use: the one the person switched to, else the one their answers point to. */
export function spaceOf(p: Profile, chosen: Space | null): Space {
  return chosen ?? defaultSpace(p);
}

/** Everyday leads with these, in this order. Modules that are not built yet are skipped. */
const EVERYDAY_TOOLS: readonly ModuleId[] = ['calculator', 'cooking', 'money', 'build', 'loans', 'dates', 'health', 'fractions', 'school'];

/** Study lists its courses in the order that suits the answers. */
const SCHOOL_COURSES: readonly ModuleId[] = ['school', 'fractions', 'calculator', 'grades', 'discrete', 'lab', 'calc101', 'calc102', 'calc103'];
const COURSES: Record<Track, readonly ModuleId[]> = {
  college: ['discrete', 'calc101', 'calc102', 'calc103', 'lab', 'grades', 'fractions', 'school', 'calculator'],
  school: SCHOOL_COURSES,
  homeschool: SCHOOL_COURSES,
  everyday: SCHOOL_COURSES,
};

export const FEATURED_MAX = 4;

/** Has the person answered anything? */
export function isAnswered(p: Profile): boolean {
  return p.who !== null || p.level !== null || p.purposes.length > 0;
}

/**
 * What Home leads with in a space, from the modules that exist today.
 * Everyday: four tiles. Study: every course there is, as a list (a syllabus is not a pick of four).
 */
export function homeTools(space: Space, p: Profile, available: readonly ModuleId[]): ModuleId[] {
  const open = new Set(available);
  if (space === 'study') return COURSES[trackOf(p)].filter((id) => open.has(id));
  return EVERYDAY_TOOLS.filter((id) => open.has(id)).slice(0, FEATURED_MAX);
}

/** Tasks for the calm Home (four big rows), by track. Ids from src/modules/tasks.ts. */
const CALM_TASKS: Record<Track, readonly string[]> = {
  everyday: ['order-of-operations', 'split-bill', 'scale-recipe', 'sale-price', 'add-lengths'],
  school: ['fraction-steps', 'order-of-operations', 'simplify-fraction', 'split-bill', 'exact-sum'],
  homeschool: ['fraction-steps', 'order-of-operations', 'simplify-fraction', 'split-bill', 'exact-sum'],
  college: ['check-argument', 'order-of-operations', 'derivative', 'truth-table', 'polynomial-derivative', 'split-bill', 'exact-sum'],
};

/** The four plain-words rows of the calm Home, for the space in use. */
export function calmTasks(p: Profile, availableTaskIds: readonly string[], space: Space = defaultSpace(p)): string[] {
  const open = new Set(availableTaskIds);
  const track = trackOf(p);
  const wanted = space === 'everyday' ? CALM_TASKS.everyday : CALM_TASKS[track === 'everyday' ? 'school' : track];
  const picked = wanted.filter((id) => open.has(id));
  // while a space's own tasks are still being built, top up from the other lists
  for (const id of [...CALM_TASKS.school, ...CALM_TASKS.everyday]) if (picked.length < FEATURED_MAX && open.has(id) && !picked.includes(id)) picked.push(id);
  return picked.slice(0, FEATURED_MAX);
}
