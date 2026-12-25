/**
 * Number help: dyscalculia-friendly aids shown beside the numbers. It only ADDS to a screen: it never removes or moves
 * a key, and it never changes an answer. Separate from calm mode, which also quiets motion and simplifies Home.
 * Pure data and functions (no React), so the settings store and jest can read it.
 */
export const HELP_AIDS = ['words', 'bands', 'rough', 'say', 'keys', 'copy', 'steps'] as const;
export type HelpAid = (typeof HELP_AIDS)[number];
export type HelpAids = Record<HelpAid, boolean>;

export const defaultAids = (): HelpAids => Object.fromEntries(HELP_AIDS.map((a) => [a, true])) as HelpAids;

/** Saved aids read into today's list: unknown keys dropped, missing or odd values read as on. */
export function readAids(saved: unknown): HelpAids {
  const s = (saved && typeof saved === 'object' ? saved : {}) as Record<string, unknown>;
  return Object.fromEntries(HELP_AIDS.map((a) => [a, s[a] !== false])) as HelpAids;
}

/**
 * What is actually showing. An aid is on when number help and the aid are both on. Calm mode already showed words on
 * keys, the rough answer and one step at a time before number help existed, so it keeps doing that on its own.
 */
export function activeAids(state: { numberHelp: boolean; helpAids: HelpAids; assist: boolean }): HelpAids {
  const calm: Partial<HelpAids> = state.assist ? { keys: true, rough: true, steps: true } : {};
  return Object.fromEntries(HELP_AIDS.map((a) => [a, (state.numberHelp && state.helpAids[a]) || !!calm[a]])) as HelpAids;
}
