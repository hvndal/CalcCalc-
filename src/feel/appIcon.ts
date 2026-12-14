import { Platform } from 'react-native';
import { colorways, DEFAULT_COLORWAY, type ColorwayId } from '../design/tokens';

/**
 * The Home Screen icon: one per colourway. Only an installed iPhone build can change it.
 * In the browser, in Expo Go and in tests there is nothing to change, so `canChangeIcon()`
 * is false and Settings leaves the choice out.
 *
 * The phone remembers which icon is set, so we ask it and keep no copy of our own.
 */
type Native = {
  supportsAlternateIcons: boolean;
  setAlternateAppIcon(name: string | null): Promise<string | null>;
  getAppIconName(): string | null;
};

let native: Native | null | undefined;
function load(): Native | null {
  if (native === undefined) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- loaded late and inside try: the native part is missing in Expo Go and in tests
      native = require('expo-alternate-app-icons') as Native;
    } catch {
      native = null; // the native part is not in this build
    }
  }
  return native;
}

// Screenshot web bundle only (EXPO_PUBLIC_SHOT=1, never set for the store): pretend, so the choice can be pictured.
// Gated on the platform, not on `window`: React Native can define `window`, and a phone must never fake the icon.
const SHOT = Platform.OS === 'web' && process.env.EXPO_PUBLIC_SHOT === '1';
let shotIcon: ColorwayId = DEFAULT_COLORWAY;

/** The build knows each icon by its colourway id with a capital (app.json). The free colourway is the built-in icon, which has no name. */
export function iconName(id: ColorwayId): string | null {
  return id === DEFAULT_COLORWAY ? null : id[0].toUpperCase() + id.slice(1);
}

export function iconId(name: string | null | undefined): ColorwayId {
  const id = (name ?? DEFAULT_COLORWAY).toLowerCase();
  return id in colorways ? (id as ColorwayId) : DEFAULT_COLORWAY;
}

export function canChangeIcon(): boolean {
  if (SHOT) return true;
  try {
    return load()?.supportsAlternateIcons === true;
  } catch {
    return false;
  }
}

export function currentIcon(): ColorwayId {
  if (SHOT) return shotIcon;
  try {
    return iconId(load()?.getAppIconName());
  } catch {
    return DEFAULT_COLORWAY;
  }
}

/** Asks the phone to switch. iOS shows its own short notice. Returns the icon that is set afterwards. */
export async function setIcon(id: ColorwayId): Promise<ColorwayId> {
  if (SHOT) return (shotIcon = id);
  try {
    await load()?.setAlternateAppIcon(iconName(id));
  } catch {
    // the phone said no (rare); what it reports below is what counts
  }
  return currentIcon();
}
