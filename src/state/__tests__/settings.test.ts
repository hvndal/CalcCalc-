import { DEFAULT_SETTINGS, migratePersisted, normalizePatch, partializeSettings, useSettings } from '../settings';

describe('settings defaults', () => {
  it('haptics and sounds on by default (sounds obey the silent switch)', () => {
    expect(DEFAULT_SETTINGS.hapticsOn).toBe(true);
    expect(DEFAULT_SETTINGS.soundsOn).toBe(true);
  });
  it('reading support is off by default', () => {
    expect(DEFAULT_SETTINGS.readingSteps).toBe(false);
    expect(DEFAULT_SETTINGS.roomyText).toBe(false);
    expect(DEFAULT_SETTINGS.paperTint).toBe('none');
  });
  it('the store starts from them, and still has them after reading an empty save (hydrated flag set)', async () => {
    await useSettings.persist.rehydrate();
    const s = useSettings.getState();
    expect(s.hydrated).toBe(true);
    expect(s.hapticsOn).toBe(true);
    expect(s.soundsOn).toBe(true);
    expect(s.paperTint).toBe('none');
  });
});

describe('persistence', () => {
  it('saves the switches and reading support, never the hydrated flag', () => {
    const saved = partializeSettings(useSettings.getState());
    expect(Object.keys(saved)).toEqual(expect.arrayContaining(['hapticsOn', 'soundsOn', 'readingSteps', 'roomyText', 'paperTint']));
    expect(saved).not.toHaveProperty('hydrated');
    expect(saved).not.toHaveProperty('set');
  });
  it('reads an older save: keeps the haptics choice, does not carry the old default-on sound', () => {
    expect(migratePersisted({ haptics: false, sound: true, colorway: 'mint' })).toMatchObject({ hapticsOn: false, haptics: false, colorway: 'mint' });
    const m = migratePersisted({ haptics: true, sound: true });
    expect(m.soundsOn).toBeUndefined();
    expect(m).not.toHaveProperty('sound');
  });
  it('reads a current save and ignores junk', () => {
    expect(migratePersisted({ soundsOn: true, paperTint: 'cream' })).toMatchObject({ soundsOn: true, sound: true, paperTint: 'cream' });
    expect(migratePersisted(null)).toEqual({});
    expect(migratePersisted('x')).toEqual({});
  });
});

describe('the deprecated aliases stay equal to the real switches', () => {
  it('writing either name sets both; the real name wins', () => {
    expect(normalizePatch({ haptics: false })).toMatchObject({ hapticsOn: false, haptics: false });
    expect(normalizePatch({ sound: true })).toMatchObject({ soundsOn: true, sound: true });
    expect(normalizePatch({ hapticsOn: true, haptics: false })).toMatchObject({ hapticsOn: true, haptics: true });
    expect(normalizePatch({ colorway: 'mint' })).toEqual({ colorway: 'mint' });
  });
  it('set() applies it to the store', () => {
    useSettings.getState().set({ soundsOn: true });
    expect(useSettings.getState().sound).toBe(true);
    useSettings.getState().set({ sound: false });
    expect(useSettings.getState().soundsOn).toBe(false);
  });
});
