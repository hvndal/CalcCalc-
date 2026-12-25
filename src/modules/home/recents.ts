/** The short list of search results opened lately. Ids only ("t:split-bill", "m:lab", "help"), newest first. Pure. */
export const RECENT_MAX = 4;

const ID = /^(help|[tm]:[a-z0-9-]+)$/;

export function addRecent(list: readonly string[], id: string): string[] {
  if (!ID.test(id)) return [...list];
  return [id, ...list.filter((x) => x !== id)].slice(0, RECENT_MAX);
}

/** A saved list read back: anything odd is dropped, never thrown. */
export function sanitizeRecents(saved: unknown): string[] {
  if (!Array.isArray(saved)) return [];
  return [...new Set(saved.filter((x): x is string => typeof x === 'string' && ID.test(x)))].slice(0, RECENT_MAX);
}
