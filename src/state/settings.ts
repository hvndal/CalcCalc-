import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { ColorwayId, ThemeId } from '../design/tokens';
import type { Level, Purpose, Space, Who } from '../features/profile';
import { makeGuardedStorage } from './storage';
import { defaultAids, readAids, type HelpAids } from '../features/numberHelp';

export type ThemeChoice = ThemeId | 'system';
/** A faint tint behind the page for readers who find white glare hard (reading support). */
export type PaperTint = 'none' | 'cream' | 'blue' | 'green';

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
  /** Number help (dyscalculia-friendly aids beside the numbers). Separate from calm: it changes no layout or motion. Off by default. */
  numberHelp: boolean;
  /** Which aids are wanted while number help is on. All on by default. */
  helpAids: HelpAids;
  /** The small buzz under the touch. On by default. */
  hapticsOn: boolean;
  /** Small sounds under the touch. Off by default until the clips have been auditioned; the phone's silent switch always wins. */
  soundsOn: boolean;
  /** Reading support (all off by default): show the working one step at a time. */
  readingSteps: boolean;
  /** Reading support: larger text with more space between lines and letters. */
  roomyText: boolean;
  /** Reading support: a faint tint behind the page. */
  paperTint: PaperTint;
  /**
   * @deprecated aliases of `soundsOn` / `hapticsOn`, kept in step by `set` so screens written against the first names
   * keep working. Use `soundsOn` and `hapticsOn`; remove these once nothing reads them.
   */
  sound: boolean;
  haptics: boolean;
  hydrated: boolean;
  set: (patch: Partial<Omit<SettingsState, 'set' | 'hydrated'>>) => void;
}

type Patch = Partial<Omit<SettingsState, 'set' | 'hydrated'>>;

/** Keeps the deprecated `sound` / `haptics` aliases and the real `soundsOn` / `hapticsOn` equal. The new names win. */
export function normalizePatch(patch: Patch): Patch {
  const out: Patch = { ...patch };
  if (out.hapticsOn !== undefined) out.haptics = out.hapticsOn;
  else if (out.haptics !== undefined) out.hapticsOn = out.haptics;
  if (out.soundsOn !== undefined) out.sound = out.soundsOn;
  else if (out.sound !== undefined) out.soundsOn = out.sound;
  return out;
}

/**
 * What was saved by an earlier version, read into today's names. The old `sound` switch defaulted to ON without the
 * person choosing it, so it is not carried over: sounds start off. The old `haptics` choice is kept.
 */
export function migratePersisted(saved: unknown): Patch {
  const p = (saved && typeof saved === 'object' ? { ...(saved as Record<string, unknown>) } : {}) as Record<string, unknown>;
  if (p.hapticsOn === undefined && typeof p.haptics === 'boolean') p.hapticsOn = p.haptics;
  delete p.haptics;
  delete p.sound;
  const hapticsOn = typeof p.hapticsOn === 'boolean' ? p.hapticsOn : undefined;
  const soundsOn = typeof p.soundsOn === 'boolean' ? p.soundsOn : undefined;
  const out = { ...p } as Patch;
  // an aid added by a later version starts on, and nothing unknown is carried over
  if (p.helpAids !== undefined) out.helpAids = readAids(p.helpAids);
  if (hapticsOn === undefined) delete out.hapticsOn;
  if (soundsOn === undefined) delete out.soundsOn;
  return normalizePatch(out);
}

/** The values before anything is saved or read. */
export const DEFAULT_SETTINGS = {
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
  numberHelp: false,
  helpAids: defaultAids(),
  hapticsOn: true,
  soundsOn: true,
  readingSteps: false,
  roomyText: false,
  paperTint: 'none',
  sound: true,
  haptics: true,
} satisfies Patch;

/** The part of the state that is written to storage. */
export function partializeSettings(s: SettingsState) {
  return {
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
    numberHelp: s.numberHelp,
    helpAids: s.helpAids,
    hapticsOn: s.hapticsOn,
    soundsOn: s.soundsOn,
    readingSteps: s.readingSteps,
    roomyText: s.roomyText,
    paperTint: s.paperTint,
  };
}

/** The persisted keys at their defaults: what a first launch would save. */
function persistedDefaults(): Record<string, unknown> {
  return { ...partializeSettings({ ...DEFAULT_SETTINGS } as unknown as SettingsState) };
}

// While the saved settings could not be read, the app runs on defaults. These are the keys the person changed in that
// time: when the saved value can be read again it is the base, and only these keys are laid over it.
let readFailed = false;
const changedUnread = new Set<string>();

/** Saved settings + the keys changed while they were unreadable (never defaults over what was saved). */
export function reconcileSettings(saved: string, incoming: string, changed: ReadonlySet<string>): string {
  const savedObj = JSON.parse(saved) as { state?: unknown; version?: number } | null;
  const inObj = JSON.parse(incoming) as { state?: Record<string, unknown>; version?: number };
  const state: Record<string, unknown> = { ...persistedDefaults(), ...migratePersisted(savedObj?.state) };
  delete state.sound;
  delete state.haptics;
  for (const k of changed) if (inObj.state && k in inObj.state) state[k] = inObj.state[k];
  return JSON.stringify({ state, version: inObj.version ?? savedObj?.version ?? 0 });
}

const settingsStorage = makeGuardedStorage({
  reconcile: (saved, incoming) => reconcileSettings(saved, incoming, changedUnread),
  // the saved settings are readable again: show them, except what the person changed meanwhile
  onSettled: (written) => {
    const state = (JSON.parse(written) as { state?: Record<string, unknown> }).state ?? {};
    const patch: Record<string, unknown> = {};
    for (const k of Object.keys(state)) if (!changedUnread.has(k)) patch[k] = state[k];
    changedUnread.clear();
    readFailed = false;
    useSettings.setState(normalizePatch(migratePersisted(patch)));
  },
});

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      hydrated: false,
      set: (patch) => {
        const norm = normalizePatch(patch);
        if (readFailed) for (const k of Object.keys(norm)) changedUnread.add(k);
        set(norm);
      },
    }),
    {
      name: 'calccalc.settings.v1',
      storage: createJSONStorage(() => settingsStorage),
      partialize: partializeSettings,
      merge: (saved, current) => ({ ...current, ...migratePersisted(saved) }),
      // A failed read still ends hydration (the app opens with defaults) but the saved settings are kept: see
      // makeGuardedStorage, which reads them again before any write and merges instead of overwriting.
      onRehydrateStorage: () => (_state, error) => {
        if (error) {
          console.warn('settings read failed', error);
          readFailed = true;
        }
        useSettings.setState({ hydrated: true });
      },
    },
  ),
);
