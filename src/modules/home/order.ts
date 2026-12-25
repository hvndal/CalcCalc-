/**
 * The order of Home's tool tiles. Every available tool is always there: the first-launch answers and the choice in
 * Settings only move tiles, they never hide one. Pure functions.
 */
import type { ModuleGroup, ModuleId } from '../registry';
import { homeTools, type Profile, type Space } from '../../features/profile';

/** "Kitchen" and "build" from Settings: that tool comes first on Home. */
export type HomeLead = 'kitchen' | 'build';

const LEAD_TOOL: Record<HomeLead, ModuleId> = { kitchen: 'cooking', build: 'build' };

/** The order as designed (the one with no answers). A module missing here goes to the end of its group. */
const EVERYDAY: readonly ModuleId[] = ['calculator', 'cooking', 'build', 'money', 'loans', 'dates', 'health', 'school'];
const STUDY: readonly ModuleId[] = ['grades', 'discrete', 'lab'];

const ranked = (ids: readonly ModuleId[], order: readonly ModuleId[]): ModuleId[] => {
  const rank = (id: ModuleId) => {
    const i = order.indexOf(id);
    return i < 0 ? order.length : i;
  };
  return [...ids].sort((a, b) => rank(a) - rank(b));
};

export interface HomeGroup {
  group: ModuleGroup;
  modules: ModuleId[];
}

export function homeGroups(
  profile: Profile,
  space: Space,
  lead: HomeLead | null,
  modules: readonly { id: ModuleId; group: ModuleGroup }[],
): HomeGroup[] {
  const of = (g: ModuleGroup) => modules.filter((m) => m.group === g).map((m) => m.id);
  const studyFirst = !lead && space === 'study';
  // the courses in the order that suits the first-launch answers (features/profile)
  const courses = homeTools('study', profile, modules.map((m) => m.id));
  const courseTools = courses.filter((id) => EVERYDAY.includes(id));
  let everydayOrder = studyFirst ? [...courseTools, ...EVERYDAY.filter((id) => !courseTools.includes(id))] : [...EVERYDAY];
  if (lead) everydayOrder = [LEAD_TOOL[lead], ...everydayOrder.filter((id) => id !== LEAD_TOOL[lead])];
  const everyday: HomeGroup = { group: 'everyday', modules: ranked(of('everyday'), everydayOrder) };
  const study: HomeGroup = { group: 'study', modules: ranked(of('study'), [...courses, ...STUDY]) };
  return (studyFirst ? [study, everyday] : [everyday, study]).filter((g) => g.modules.length > 0);
}
