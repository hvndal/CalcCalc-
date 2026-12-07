import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { ColorwayId, ThemeId } from '../design/tokens';
import { kvStorage } from './storage';

export type ThemeChoice = ThemeId | 'system';

export interface SettingsState {
  /** BCP-47-ish UI language, e.g. 'en', 'pt-BR'. null = follow device. */
  language: string | null;
  /** Region profile for cooking cups & number syntax. null = derive from language/device. */
  region: string | null;
  theme: ThemeChoice;
  colorway: ColorwayId;
  onboarded: boolean;
  /** Which tool tiles the user pinned first on Home. */
  hydrated: boolean;
  set: (patch: Partial<Omit<SettingsState, 'set' | 'hydrated'>>) => void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      language: null,
      region: null,
      theme: 'system',
      colorway: 'zine',
      onboarded: false,
      hydrated: false,
      set: (patch) => set(patch),
    }),
    {
      name: 'calccalc.settings.v1',
      storage: createJSONStorage(() => kvStorage),
      partialize: (s) => ({
        language: s.language,
        region: s.region,
        theme: s.theme,
        colorway: s.colorway,
        onboarded: s.onboarded,
      }),
      onRehydrateStorage: () => () => {
        useSettings.setState({ hydrated: true });
      },
    },
  ),
);
