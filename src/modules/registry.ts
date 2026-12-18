/**
 * The module registry: one line per workspace ("module") of the app.
 *
 * Pure data (no React, no router) so jest, scripts and the home screen can all read it.
 * Home tiles, the top-bar switcher and the "?" sheet are all rendered from this list, so
 * adding a module is: its route file `app/<id>.tsx`, its strings in en.json, and one entry here.
 *
 * `available: false` hides a planned module everywhere (home, switcher). Flip it to true in the
 * same change that adds the route file; `src/modules/__tests__/registry.test.ts` checks both
 * directions (an available module must have a route file, a route file must be available).
 */

export type ModuleId =
  | 'calculator' | 'cooking' | 'build' | 'fractions' | 'money' | 'school' | 'loans' | 'dates' | 'health' // everyday
  | 'grades' | 'calc101' | 'calc102' | 'calc103' | 'discrete' | 'lab'; // study & classics

export type ModuleGroup = 'everyday' | 'study';

export interface ModuleDef {
  id: ModuleId;
  group: ModuleGroup;
  /** expo-router path of the workspace, `app/<id>.tsx`. */
  route: `/${string}`;
  /** i18n key of the short name (home tile, switcher pill, "?" sheet title). */
  titleKey: string;
  /** i18n key of the one-line blurb on the home tile and in the switcher. */
  blurbKey: string;
  /** i18n key of the one line in the "?" sheet saying what this mode does. */
  howKey: string;
  /** i18n keys of three concrete, tappable examples for the "?" sheet. */
  examples: [string, string, string];
  /** A few symbols that say what the tool is about: shown on its row in the study list and, for some, as its extra key strip. */
  strip?: string[];
  /** Part of Pro: home and the switcher show the "pro" tag until it is unlocked. */
  pro?: boolean;
  /**
   * Parts of a free module that are Pro (the screen shows them locked). Ids are in PRO_FEATURES. Unlike `pro`, the module
   * itself stays free and opens for everyone.
   */
  proFeatures?: readonly ProFeature[];
  /** false = planned, its route does not exist yet. Hidden everywhere. */
  available: boolean;
}

/** Group order on home and in the switcher, with the i18n key of each heading. */
export const GROUPS: readonly { id: ModuleGroup; titleKey: string }[] = [
  { id: 'everyday', titleKey: 'modules.group.everyday' },
  { id: 'study', titleKey: 'modules.group.study' },
];

/**
 * The Pro parts of free modules. A screen asks `isProFeature` and shows the lock for these; there is no other list.
 * Loans: the full payment table, what-if extra payments and rent-versus-buy (the plain payment calculation is free).
 */
export const PRO_FEATURES = ['amortization', 'extra-payments', 'rent-vs-buy'] as const;
export type ProFeature = (typeof PRO_FEATURES)[number];

export function isProFeature(feature: string): feature is ProFeature {
  return (PRO_FEATURES as readonly string[]).includes(feature);
}

const def = (
  id: ModuleId,
  group: ModuleGroup,
  available: boolean,
  extra: Pick<ModuleDef, 'pro' | 'strip' | 'proFeatures'> = {},
): ModuleDef => ({
  id,
  group,
  route: `/${id}`,
  titleKey: `tools.${id}.name`,
  blurbKey: `tools.${id}.blurb`,
  howKey: `modules.${id}.how`,
  examples: [`modules.${id}.ex1`, `modules.${id}.ex2`, `modules.${id}.ex3`],
  available,
  ...extra,
});

/** Order here is the order on screen (within each group). */
export const MODULES: readonly ModuleDef[] = [
  // everyday
  def('calculator', 'everyday', true, { strip: ['( )', '^', '√', '%'] }),
  def('cooking', 'everyday', true),
  def('build', 'everyday', true),
  def('money', 'everyday', true),
  def('loans', 'everyday', true, { strip: ['$', '%', 'APR'], proFeatures: PRO_FEATURES }),
  def('dates', 'everyday', true, { strip: ['+', '−', 'days'] }),
  def('health', 'everyday', true, { strip: ['kg', 'lb', 'BMI'] }),
  def('school', 'everyday', true, { strip: ['a/b', '+', '−', '×', '÷'] }),
  def('fractions', 'everyday', false, { strip: ['a/b', 'a:b', 'scale'] }),
  // study & classics
  def('grades', 'study', true, { strip: ['A', 'B', 'GPA'] }),
  def('discrete', 'study', true, { pro: true, strip: ['¬', '∧', '∨', '→', '↔'] }),
  def('lab', 'study', true, { pro: true, strip: ['d/dx', '∫', 'n!', 'π'] }),
  def('calc101', 'study', false, { pro: true, strip: ['d/dx', 'lim', '∫'] }),
  def('calc102', 'study', false, { pro: true, strip: ['d/dx', 'lim', '∫'] }),
  def('calc103', 'study', false, { pro: true, strip: ['∂', '∇', '·', '×'] }),
];

/** Modules whose route exists today, in display order. */
export function availableModules(): ModuleDef[] {
  return MODULES.filter((m) => m.available);
}

export function getModule(id: ModuleId): ModuleDef {
  const m = MODULES.find((x) => x.id === id);
  if (!m) throw new RangeError(`unknown module: ${id}`);
  return m;
}

/** Available modules bucketed by group, in group order; groups with nothing to show are dropped. */
export function availableByGroup(): { group: ModuleGroup; titleKey: string; modules: ModuleDef[] }[] {
  return GROUPS
    .map((g) => ({ group: g.id, titleKey: g.titleKey, modules: MODULES.filter((m) => m.available && m.group === g.id) }))
    .filter((g) => g.modules.length > 0);
}
