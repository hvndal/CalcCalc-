import Storage from 'expo-sqlite/kv-store';
import { useSettings } from '../settings';

const KEY = 'calccalc.settings.v1';
const saved = { state: { onboarded: true, language: 'de', colorway: 'mint', paperTint: 'blue' }, version: 0 };
const wait = () => new Promise((r) => setTimeout(r, 20));
const stored = async () => JSON.parse((await Storage.getItemAsync(KEY)) as string).state;

describe('a failed read at launch never costs the saved settings', () => {
  it('a one-off failure: the saved settings are kept and then shown', async () => {
    await Storage.setItemAsync(KEY, JSON.stringify(saved));
    const read = jest.spyOn(Storage, 'getItemAsync').mockRejectedValueOnce(new Error('busy'));
    await useSettings.persist.rehydrate();
    read.mockRestore();
    await wait();
    const s = useSettings.getState();
    expect(s.hydrated).toBe(true);
    expect(s.language).toBe('de');
    expect(s.onboarded).toBe(true);
    expect(await stored()).toMatchObject({ language: 'de', colorway: 'mint', onboarded: true });
  });

  it('a change made while the settings are unreadable is kept on top of the saved ones', async () => {
    useSettings.setState({ language: null, onboarded: false, colorway: 'zine', paperTint: 'none' });
    await wait(); // that setState saves; only then put the saved settings in place
    await Storage.setItemAsync(KEY, JSON.stringify(saved));
    const write = jest.spyOn(Storage, 'setItemAsync');
    const read = jest.spyOn(Storage, 'getItemAsync').mockRejectedValue(new Error('down'));
    await useSettings.persist.rehydrate();
    useSettings.getState().set({ roomyText: true });
    await wait();
    expect(write).not.toHaveBeenCalled(); // still down: nothing written
    read.mockRestore();
    write.mockRestore();
    useSettings.getState().set({ paperTint: 'cream' });
    await wait();
    const s = useSettings.getState();
    expect(s).toMatchObject({ language: 'de', onboarded: true, roomyText: true, paperTint: 'cream' });
    expect(await stored()).toMatchObject({ language: 'de', onboarded: true, roomyText: true, paperTint: 'cream', colorway: 'mint' });
  });
});
