jest.mock('../sound', () => ({ play: jest.fn(), setSoundOn: jest.fn() }));
jest.mock('expo-haptics', () => ({}));
import { getFeelGate, planFeel, type Feel } from '../feel';
import { useSettings } from '../../state/settings';

const kinds: Feel[] = ['key', 'select', 'open', 'equals', 'land', 'error', 'none'];

describe('haptic and sound gating', () => {
  it('haptics off silences every haptic, whatever the sound switch says', () => {
    for (const k of kinds) expect(planFeel(k, { hapticsOn: false, soundsOn: true }).haptic).toBeNull();
  });
  it('sounds off silences every sound, whatever the haptics switch says', () => {
    for (const k of kinds) expect(planFeel(k, { hapticsOn: true, soundsOn: false }).sound).toBeNull();
  });
  it('both off is fully silent', () => {
    for (const k of kinds) expect(planFeel(k, { hapticsOn: false, soundsOn: false })).toEqual({ haptic: null, sound: null });
  });
  it('none does nothing even with both on', () => {
    expect(planFeel('none', { hapticsOn: true, soundsOn: true })).toEqual({ haptic: null, sound: null });
  });
});

describe('one haptic per event, matched to its meaning', () => {
  const on = { hapticsOn: true, soundsOn: true };
  it('choices use the selection haptic', () => {
    expect(planFeel('select', on).haptic).toEqual({ type: 'selection' });
  });
  it('keys are a light impact, going somewhere is medium, asking for the answer is heavy', () => {
    expect(planFeel('key', on).haptic).toEqual({ type: 'impact', style: 'light' });
    expect(planFeel('open', on).haptic).toEqual({ type: 'impact', style: 'medium' });
    expect(planFeel('equals', on).haptic).toEqual({ type: 'impact', style: 'heavy' });
  });
  it('only success and error use the notification haptic', () => {
    expect(planFeel('land', on).haptic).toEqual({ type: 'notification', result: 'success' });
    expect(planFeel('error', on).haptic).toEqual({ type: 'notification', result: 'error' });
    for (const k of ['key', 'select', 'open', 'equals'] as Feel[]) expect(planFeel(k, on).haptic?.type).not.toBe('notification');
  });
  it('results and errors have their own sound, not the click', () => {
    expect(planFeel('land', on).sound).toBe('correct');
    expect(planFeel('error', on).sound).toBe('error');
  });
});

describe('the Settings switches reach the gate', () => {
  it('starts with haptics and sounds on, and follows the store', () => {
    expect(getFeelGate()).toEqual({ hapticsOn: true, soundsOn: true });
    useSettings.getState().set({ soundsOn: true, hapticsOn: false });
    expect(getFeelGate()).toEqual({ hapticsOn: false, soundsOn: true });
    useSettings.getState().set({ soundsOn: false, hapticsOn: true });
    expect(getFeelGate()).toEqual({ hapticsOn: true, soundsOn: false });
    useSettings.getState().set({ soundsOn: true });
  });
});
