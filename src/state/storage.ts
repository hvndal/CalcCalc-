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

export interface GuardOptions {
  /**
   * Called when a key could not be read and a later read now works with a saved value there: given that saved
   * text and the text about to be written, returns the text to write instead (so the saved value is the base).
   * Without it, a saved value found after a failed read is never written over.
   */
  reconcile?: (saved: string, incoming: string) => string;
  /** Called after the held key was settled by a write (the text written), so the in-memory state can follow it. */
  onSettled?: (written: string) => void;
}

/**
 * Storage for a persisted store whose saved value must never be overwritten by defaults.
 * A key whose read failed is "held": a write first reads the key again.
 *  - nothing saved: the write goes through (first launch).
 *  - saved text that does not parse: it is copied to `<key>.corrupt`, then the write goes through, so a damaged
 *    value cannot block saving for ever and is not lost either.
 *  - a saved value: `reconcile` merges it with the write; with no `reconcile` the write is dropped.
 *  - the read fails again: the write is dropped and the key stays held.
 * Writes to one key run one at a time. A failed write is logged and dropped.
 */
export function makeGuardedStorage(options: GuardOptions = {}): StateStorage {
  const held = new Set<string>(); // keys whose last read failed
  const queue = new Map<string, Promise<void>>();

  async function write(name: string, value: string): Promise<void> {
    try {
      await kvStorage.setItem(name, value);
    } catch (e) {
      console.warn('settings write failed', e);
    }
  }

  async function settle(name: string, value: string): Promise<void> {
    if (!held.has(name)) return write(name, value);
    let saved: string | null;
    try {
      saved = await kvStorage.getItem(name);
    } catch {
      return; // still unreadable: keep what is saved, drop this write
    }
    let usable = saved !== null;
    if (saved !== null) {
      try {
        const parsed: unknown = JSON.parse(saved);
        usable = parsed !== null && typeof parsed === 'object';
      } catch {
        usable = false;
      }
      if (!usable) {
        try {
          await kvStorage.setItem(`${name}.corrupt`, saved);
        } catch {
          return; // could not keep a copy: leave the damaged value where it is
        }
      }
    }
    let out = value;
    if (usable && saved !== null) {
      if (!options.reconcile) return; // a saved value and nothing to merge with: never write over it
      out = options.reconcile(saved, value);
    }
    held.delete(name);
    await write(name, out);
    options.onSettled?.(out);
  }

  return {
    getItem: async (name) => {
      try {
        const v = await readChecked(name);
        held.delete(name);
        return v;
      } catch (e) {
        held.add(name);
        throw e;
      }
    },
    setItem: (name, value) => {
      const next = (queue.get(name) ?? Promise.resolve()).then(() => settle(name, value));
      queue.set(name, next.catch(() => undefined));
      return next;
    },
    removeItem: (name) => kvStorage.removeItem(name),
  };
}

/** A read counts only if the saved value parses. */
async function readChecked(name: string): Promise<string | null> {
  const v = await kvStorage.getItem(name);
  if (v !== null) JSON.parse(v);
  return v;
}

/** The default guard (no merge): used by stores whose saved value is only ever replaced after a good read. */
export const guardedStorage = makeGuardedStorage();
