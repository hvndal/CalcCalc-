import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { ColorwayId, ThemeId } from '../design/tokens';
import type { Level, Purpose, Space, Who } from '../features/profile';
import { guardedStorage } from './storage';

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
  /** The space Home was last switched to. null = follow the answers (see `spaceOf`). */
  space: Space | null;
  /** "numbers are hard for me": the calm view (Numeracy Assist). Off unless the user turns it on. */
  assist: boolean;
  /** Small sounds under the touch. On unless turned off; the phone's silent switch always wins. */
  sound: boolean;
  /** The small buzz under the touch. */
  haptics: boolean;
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
      space: null,
      assist: false,
      sound: true,
      haptics: true,
      hydrated: false,
      set: (patch) => set(patch),
    }),
    {
      name: 'calccalc.settings.v1',
      storage: createJSONStorage(() => guardedStorage),
      partialize: (s) => ({
        language: s.language,
        region: s.region,
        theme: s.theme,
        colorway: s.colorway,
        onboarded: s.onboarded,
        who: s.who,
        level: s.level,
        purposes: s.purposes,
        space: s.space,
        assist: s.assist,
        sound: s.sound,
        haptics: s.haptics,
      }),
      // A failed read still ends hydration (the app opens with defaults) but blocks writes (see guardedStorage).
      onRehydrateStorage: () => (_state, error) => {
        if (error) console.warn('settings read failed', error);
        useSettings.setState({ hydrated: true });
      },
    },
  ),
);
