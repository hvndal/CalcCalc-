import { useMemo } from 'react';
import { useSettings } from '../state/settings';
import { activeAids, type HelpAids } from './numberHelp';

/** The aids showing right now (see `activeAids`). */
export function useNumberHelp(): HelpAids {
  const numberHelp = useSettings((s) => s.numberHelp);
  const helpAids = useSettings((s) => s.helpAids);
  const assist = useSettings((s) => s.assist);
  return useMemo(() => activeAids({ numberHelp, helpAids, assist }), [numberHelp, helpAids, assist]);
}
