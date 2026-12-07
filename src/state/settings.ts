import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { ColorwayId, ThemeId } from '../design/tokens';
import type { Level, Purpose, Who } from '../features/profile';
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
  /**
   * First-launch answers. They only choose what Home shows first; they never leave the phone
   * (do not copy them into purchase or analytics attributes). null / [] = not answered.
   */
  who: Who | null;
  level: Level | null;
  purposes: Purpose[];
  /** "numbers are hard for me": the calm view (Numeracy Assist). Off unless the user turns it on. */
  assist: boolean;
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
      who: null,
      level: null,
      purposes: [],
      assist: false,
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
        who: s.who,
        level: s.level,
        purposes: s.purposes,
        assist: s.assist,
      }),
      onRehydrateStorage: () => () => {
        useSettings.setState({ hydrated: true });
      },
    },
  ),
);
