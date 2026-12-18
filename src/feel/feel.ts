import * as Haptics from 'expo-haptics';
import { play, type SoundName } from './sound';
import { useSettings, type SettingsState } from '../state/settings';

/**
 * What a touch feels and sounds like. One scale for the whole app, so the same kind of thing
 * always answers the same way. One haptic per visible event.
 *   key     a keycap or small button: light tap, key click
 *   select  a choice among discrete values (pills, tabs, swatches, ticks): selection tick, toggle click
 *   open    going somewhere (tiles, rows, links): medium tap
 *   equals  asking for the answer: heavy tap, equals sound
 *   land    success only (an answer, a purchase): success notification, correct chime
 *   error   an error only (an invalid expression): error notification, error clip
 *   none    nothing
 */
export type Feel = 'key' | 'select' | 'open' | 'equals' | 'land' | 'error' | 'none';

export type HapticSpec =
  | { type: 'impact'; style: 'light' | 'medium' | 'heavy' }
  | { type: 'selection' }
  | { type: 'notification'; result: 'success' | 'error' };

const HAPTIC: Record<Feel, HapticSpec | null> = {
  key: { type: 'impact', style: 'light' },
  select: { type: 'selection' },
  open: { type: 'impact', style: 'medium' },
  equals: { type: 'impact', style: 'heavy' },
  land: { type: 'notification', result: 'success' },
  error: { type: 'notification', result: 'error' },
  none: null,
};

const SOUND: Partial<Record<Feel, SoundName>> = { key: 'key', select: 'toggle', open: 'key', equals: 'equals', land: 'correct', error: 'error' };

/** The two Settings switches. Sounds are on by default (the owner asked for a less static app), obey the silent switch, and can be turned off in Settings. The clips have not been auditioned on a device. */
export interface FeelGate { hapticsOn: boolean; soundsOn: boolean }

/** What a touch of this kind does under these switches. Pure, so the gating can be tested. */
export function planFeel(kind: Feel, gate: FeelGate): { haptic: HapticSpec | null; sound: SoundName | null } {
  return {
    haptic: gate.hapticsOn ? HAPTIC[kind] : null,
    sound: gate.soundsOn ? SOUND[kind] ?? null : null,
  };
}

let gate: FeelGate = { hapticsOn: true, soundsOn: true };
/** Called by the settings store whenever the switches change (see src/state/settings.ts). */
export function setFeelGate(next: FeelGate): void { gate = next; }
export function getFeelGate(): FeelGate { return gate; }
export function setHapticsOn(on: boolean): void { gate = { ...gate, hapticsOn: on }; }
export function setSoundsOn(on: boolean): void { gate = { ...gate, soundsOn: on }; }

export function feel(kind: Feel): void {
  const { haptic, sound } = planFeel(kind, gate);
  const quiet = () => {};
  if (haptic?.type === 'impact') {
    const style = haptic.style === 'light' ? Haptics.ImpactFeedbackStyle.Light : haptic.style === 'medium' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Heavy;
    Haptics.impactAsync(style).catch(quiet);
  } else if (haptic?.type === 'selection') Haptics.selectionAsync().catch(quiet);
  else if (haptic?.type === 'notification') {
    Haptics.notificationAsync(haptic.result === 'success' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error).catch(quiet);
  }
  if (sound) play(sound);
}

// The Settings switches gate every touch. Read once now and again whenever they change (also after the saved values load).
function followSettings(s: SettingsState): void {
  setFeelGate({ hapticsOn: s.hapticsOn && s.haptics, soundsOn: s.soundsOn && s.sound });
}
followSettings(useSettings.getState());
useSettings.subscribe(followSettings);
