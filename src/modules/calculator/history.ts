/**
 * The calculator's history as plain functions (no React, no storage), so they can be tested.
 * Every answered "=" is recorded; "Save" also pins the entry so it outlasts the rolling window. The list is newest first
 * and never holds more than HISTORY_MAX entries.
 */
export const HISTORY_MAX = 20;

export interface HistoryEntry {
  /** The sum as typed ("3/4 + 1/8"). */
  expr: string;
  /** The answer as the display shows it ("7/8"). */
  answer: string;
  /** Pinned with Save: kept when older plain entries roll off. */
  saved: boolean;
  /** Milliseconds since the epoch. */
  at: number;
}

const same = (a: HistoryEntry, b: HistoryEntry) => a.expr === b.expr && a.answer === b.answer;

/** Drops entries past the limit: the oldest plain entries go first, then (only if everything is saved) the oldest saved. */
export function trim(list: HistoryEntry[], max: number = HISTORY_MAX): HistoryEntry[] {
  const out = [...list];
  while (out.length > max) {
    let i = out.length - 1;
    while (i >= 0 && out[i].saved) i--;
    out.splice(i >= 0 ? i : out.length - 1, 1);
  }
  return out;
}

/**
 * Puts an entry first. The same sum with the same answer is not listed twice: the older one goes, and it stays saved if
 * either copy was. Blank sums or answers are ignored.
 */
export function addEntry(list: HistoryEntry[], entry: HistoryEntry, max: number = HISTORY_MAX): HistoryEntry[] {
  if (!entry.expr.trim() || !entry.answer.trim()) return list;
  const prior = list.find((e) => same(e, entry));
  const next: HistoryEntry = { ...entry, expr: entry.expr.trim(), answer: entry.answer.trim(), saved: entry.saved || !!prior?.saved };
  return trim([next, ...list.filter((e) => !same(e, entry))], max);
}

export function removeEntry(list: HistoryEntry[], at: number, expr: string): HistoryEntry[] {
  return list.filter((e) => !(e.at === at && e.expr === expr));
}

/** Reads whatever was stored, keeping only well-formed entries; never throws. Anything else is dropped. */
export function sanitizeHistory(raw: unknown, max: number = HISTORY_MAX): HistoryEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: HistoryEntry[] = [];
  for (const r of raw) {
    if (!r || typeof r !== 'object') continue;
    const { expr, answer, saved, at } = r as Record<string, unknown>;
    if (typeof expr !== 'string' || typeof answer !== 'string' || !expr.trim() || !answer.trim()) continue;
    out.push({ expr, answer, saved: saved === true, at: typeof at === 'number' && Number.isFinite(at) ? at : 0 });
  }
  return out.slice(0, max);
}

/** The one line a row, a copy and a screen reader use: "3/4 + 1/8 = 7/8". */
export function entryText(e: Pick<HistoryEntry, 'expr' | 'answer'>): string {
  return `${e.expr} = ${e.answer}`;
}
