import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { kvStorage } from '../../state/storage';
import { addEntry, HISTORY_MAX, removeEntry, sanitizeHistory, type HistoryEntry } from './history';

interface HistoryState {
  entries: HistoryEntry[];
  /** Records an answered sum (or pins it, with `saved`). */
  add: (expr: string, answer: string, saved?: boolean) => void;
  remove: (entry: HistoryEntry) => void;
  clear: () => void;
}

/** The last 20 calculations, kept on the phone only. A stored value that cannot be read is ignored, never thrown. */
export const useCalcHistory = create<HistoryState>()(
  persist(
    (set) => ({
      entries: [],
      add: (expr, answer, saved = false) => set((s) => ({ entries: addEntry(s.entries, { expr, answer, saved, at: Date.now() }, HISTORY_MAX) })),
      remove: (entry) => set((s) => ({ entries: removeEntry(s.entries, entry.at, entry.expr) })),
      clear: () => set({ entries: [] }),
    }),
    {
      name: 'calc-history-v1',
      storage: createJSONStorage(() => kvStorage),
      partialize: (s) => ({ entries: s.entries }),
      merge: (stored, current) => ({ ...current, entries: sanitizeHistory((stored as { entries?: unknown } | undefined)?.entries) }),
    },
  ),
);
