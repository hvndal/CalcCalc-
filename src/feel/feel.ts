import * as Haptics from 'expo-haptics';
import { play, type SoundName } from './sound';

/**
 * What a touch feels and sounds like. One scale for the whole app, so the same kind of thing
 * always answers the same way:
 *   key     a keycap or small button: light tap, key click
 *   select  choosing between things (pills, tabs, switches): selection tick, toggle click
 *   open    going somewhere (tiles, rows, links): medium tap
 *   equals  asking for the answer: heavy tap, equals sound
 *   land    an answer arriving: success buzz
 *   none    nothing
 */
export type Feel = 'key' | 'select' | 'open' | 'equals' | 'land' | 'none';

const SOUND: Partial<Record<Feel, SoundName>> = { key: 'key', select: 'toggle', open: 'key', equals: 'equals' };

let buzz = true;
export function setHapticsOn(on: boolean): void { buzz = on; }

export function feel(kind: Feel): void {
  if (kind === 'none') return;
  const quiet = () => {};
  if (!buzz) { /* sound only */ }
  else if (kind === 'key') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(quiet);
  else if (kind === 'select') Haptics.selectionAsync().catch(quiet);
  else if (kind === 'open') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(quiet);
  else if (kind === 'equals') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(quiet);
  else if (kind === 'land') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(quiet);
  const s = SOUND[kind];
  if (s) play(s);
}
