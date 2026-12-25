/** What Home and Search remember, on the phone only: which tool leads (Settings) and the recent searches. */
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { shotStr } from '../../shot/params';
import { kvStorage } from '../../state/storage';
import type { HomeLead } from './order';
import { addRecent, sanitizeRecents } from './recents';

const readLead = (v: unknown): HomeLead | null => (v === 'kitchen' || v === 'build' ? v : null);

interface HomePrefs {
  lead: HomeLead | null;
  recent: string[];
  setLead: (lead: HomeLead | null) => void;
  remember: (id: string) => void;
}

export const useHomePrefs = create<HomePrefs>()(
  persist(
    (set) => ({
      lead: null,
      recent: [],
      setLead: (lead) => set({ lead }),
      remember: (id) => set((s) => ({ recent: addRecent(s.recent, id) })),
    }),
    {
      name: 'calccalc.home.v1',
      storage: createJSONStorage(() => kvStorage),
      partialize: (s) => ({ lead: s.lead, recent: s.recent }),
      merge: (stored, current) => {
        const s = (stored ?? {}) as { lead?: unknown; recent?: unknown };
        return { ...current, lead: readLead(s.lead), recent: sanitizeRecents(s.recent) };
      },
    },
  ),
);

/** The lead in use; screenshot builds may set it with ?lead=kitchen. */
export function useHomeLead(): HomeLead | null {
  const saved = useHomePrefs((s) => s.lead);
  return readLead(shotStr('lead', '')) ?? saved;
}
