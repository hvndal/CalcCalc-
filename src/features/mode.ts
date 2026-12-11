/**
 * How the tools behave right now: which space is in use, and whether the calm view is laid over it.
 *
 *   everyday         the answer; the working is one tap away
 *   study            the working is shown as you type, each step with its rule named
 *   calm (either)    words under the keys, a rough answer beside the exact one, steps one at a time
 *                    with the reason in plain words, and "why is this here?" on a long press
 *
 * Nothing here changes an answer: the engine is the same in every mode (see the mode test).
 */
import { useSettings } from '../state/settings';
import { spaceOf, type Space } from './profile';

export interface Mode {
  space: Space;
  calm: boolean;
}

export function useMode(): Mode {
  const who = useSettings((s) => s.who);
  const level = useSettings((s) => s.level);
  const purposes = useSettings((s) => s.purposes);
  const chosen = useSettings((s) => s.space);
  const calm = useSettings((s) => s.assist);
  return { space: spaceOf({ who, level, purposes }, chosen), calm };
}
