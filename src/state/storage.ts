import Storage from 'expo-sqlite/kv-store';
import type { StateStorage } from 'zustand/middleware';

/** Async key-value storage backed by expo-sqlite (works on iOS and web). */
export const kvStorage: StateStorage = {
  getItem: (name) => Storage.getItemAsync(name),
  setItem: (name, value) => Storage.setItemAsync(name, value),
  removeItem: async (name) => {
    await Storage.removeItemAsync(name);
  },
};

/**
 * Storage for the settings store. A failed or unreadable saved value must never be overwritten by
 * defaults: writes wait until a read has succeeded, and a write retries that read first, so a
 * change made after a transient failure is still saved. A failed write is logged and dropped.
 */
let readOk = false;
/** A read counts only if the saved value parses: an unparseable value is kept, never written over. */
async function readChecked(name: string): Promise<string | null> {
  const v = await kvStorage.getItem(name);
  if (v !== null) JSON.parse(v);
  return v;
}
export const guardedStorage: StateStorage = {
  getItem: async (name) => {
    try {
      const v = await readChecked(name);
      readOk = true;
      return v;
    } catch (e) {
      readOk = false;
      throw e;
    }
  },
  setItem: async (name, value) => {
    if (!readOk) {
      try {
        await readChecked(name);
        readOk = true;
      } catch {
        return;
      }
    }
    try {
      await kvStorage.setItem(name, value);
    } catch (e) {
      console.warn('settings write failed', e);
    }
  },
  removeItem: (name) => kvStorage.removeItem(name),
};
