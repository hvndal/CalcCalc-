import { colorways, DEFAULT_COLORWAY, type ColorwayId } from '../../design/tokens';
import { canChangeIcon, currentIcon, iconId, iconName, setIcon } from '../appIcon';

const fs = jest.requireActual<{ existsSync(p: string): boolean; readFileSync(p: string, enc: 'utf8'): string }>('fs');
const { existsSync, readFileSync } = fs;
const join = (...parts: string[]) => parts.join('/').replace('/./', '/'); // jest runs from the project root
const root = '.';
const ids = Object.keys(colorways) as ColorwayId[];

type IconEntry = { name: string; ios: { light: string; dark: string; tinted: string } };
function configured(): IconEntry[] {
  const plugins = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8')).expo.plugins as unknown[];
  const entry = plugins.find((p) => Array.isArray(p) && p[0] === 'expo-alternate-app-icons') as [string, IconEntry[]];
  return entry[1];
}

describe('app icons', () => {
  it('names every colourway the way the build does, and reads the name back', () => {
    expect(iconName(DEFAULT_COLORWAY)).toBeNull();
    for (const id of ids) expect(iconId(iconName(id))).toBe(id);
    expect(iconName('mint')).toBe('Mint');
  });

  it('falls back to the built-in icon for a name it does not know', () => {
    expect(iconId(null)).toBe(DEFAULT_COLORWAY);
    expect(iconId(undefined)).toBe(DEFAULT_COLORWAY);
    expect(iconId('Tangerine')).toBe(DEFAULT_COLORWAY);
  });

  it('the build carries exactly one icon per Pro colourway, and every picture exists', () => {
    const icons = configured();
    expect(icons.map((i) => i.name).sort()).toEqual(ids.filter((id) => id !== DEFAULT_COLORWAY).map(iconName).sort());
    for (const icon of icons) for (const file of Object.values(icon.ios)) expect(existsSync(join(root, file))).toBe(true);
  });

  it('only Pro colourways have their own icon, so the free one is never locked', () => {
    expect(colorways[DEFAULT_COLORWAY].pro).toBe(false);
    for (const icon of configured()) expect(colorways[iconId(icon.name)].pro).toBe(true);
  });

  it('Settings has a preview picture for every icon', () => {
    for (const id of ids) expect(existsSync(join(root, 'assets/icons', `${id}.png`))).toBe(true);
  });

  it('does nothing, quietly, where the icon cannot be changed', async () => {
    expect(canChangeIcon()).toBe(false);
    expect(currentIcon()).toBe(DEFAULT_COLORWAY);
    await expect(setIcon('mint')).resolves.toBe(DEFAULT_COLORWAY);
  });
});

// The screenshot flag must never fake the picker on a phone, even when it is set in the environment.
describe('screenshot flag', () => {
  let saved: string | undefined;
  beforeEach(() => {
    saved = process.env.EXPO_PUBLIC_SHOT;
    process.env.EXPO_PUBLIC_SHOT = '1';
  });
  afterEach(() => {
    if (saved === undefined) delete process.env.EXPO_PUBLIC_SHOT;
    else process.env.EXPO_PUBLIC_SHOT = saved;
    jest.dontMock('react-native');
    jest.resetModules();
  });

  it('does not fake the picker on iOS', () => {
    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- must load after the environment is set
      const fresh = require('../appIcon') as typeof import('../appIcon');
      expect(fresh.canChangeIcon()).toBe(false);
    });
  });

  it('fakes the picker on the web screenshot bundle', () => {
    jest.doMock('react-native', () => ({ Platform: { OS: 'web' } }));
    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- must load after the platform is mocked
      const fresh = require('../appIcon') as typeof import('../appIcon');
      expect(fresh.canChangeIcon()).toBe(true);
    });
  });
});
