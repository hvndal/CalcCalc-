import Storage from 'expo-sqlite/kv-store';
import { guardedStorage, makeGuardedStorage } from '../storage';

const wait = () => new Promise((r) => setTimeout(r, 5));

describe('guardedStorage', () => {
  it('a failed read of one key does not unlock writes to another key', async () => {
    await Storage.setItemAsync('calccalc.test.broken', '{not json');
    await Storage.setItemAsync('calccalc.test.fine', '{"a":1}');
    await expect(guardedStorage.getItem('calccalc.test.broken')).rejects.toThrow();
    await expect(guardedStorage.getItem('calccalc.test.fine')).resolves.toBe('{"a":1}');
    // a key whose read did succeed is written straight away
    await guardedStorage.setItem('calccalc.test.fine', '{"a":2}');
    expect(await Storage.getItemAsync('calccalc.test.fine')).toBe('{"a":2}');
  });

  it('a damaged saved value is copied aside, then saving works again', async () => {
    await Storage.setItemAsync('calccalc.test.damaged', '{not json');
    await expect(guardedStorage.getItem('calccalc.test.damaged')).rejects.toThrow();
    await guardedStorage.setItem('calccalc.test.damaged', '{"new":1}');
    expect(await Storage.getItemAsync('calccalc.test.damaged.corrupt')).toBe('{not json');
    expect(await Storage.getItemAsync('calccalc.test.damaged')).toBe('{"new":1}');
  });

  it('a read that failed once never lets defaults overwrite a saved value (no merge available)', async () => {
    await Storage.setItemAsync('calccalc.test.transient', '{"saved":1}');
    const read = jest.spyOn(Storage, 'getItemAsync').mockRejectedValueOnce(new Error('busy'));
    await expect(guardedStorage.getItem('calccalc.test.transient')).rejects.toThrow('busy');
    read.mockRestore();
    await guardedStorage.setItem('calccalc.test.transient', '{"defaults":1}');
    expect(await Storage.getItemAsync('calccalc.test.transient')).toBe('{"saved":1}');
  });

  it('with nothing saved, a write after a failed read goes through', async () => {
    const read = jest.spyOn(Storage, 'getItemAsync').mockRejectedValueOnce(new Error('busy'));
    await expect(guardedStorage.getItem('calccalc.test.fresh')).rejects.toThrow();
    read.mockRestore();
    await guardedStorage.setItem('calccalc.test.fresh', '{"first":1}');
    expect(await Storage.getItemAsync('calccalc.test.fresh')).toBe('{"first":1}');
  });

  it('a write while the key is still unreadable is dropped', async () => {
    await Storage.setItemAsync('calccalc.test.down', '{"saved":1}');
    const read = jest.spyOn(Storage, 'getItemAsync').mockRejectedValue(new Error('down'));
    await expect(guardedStorage.getItem('calccalc.test.down')).rejects.toThrow();
    await guardedStorage.setItem('calccalc.test.down', '{"x":1}');
    read.mockRestore();
    expect(await Storage.getItemAsync('calccalc.test.down')).toBe('{"saved":1}');
  });
});

describe('makeGuardedStorage with a merge', () => {
  it('writes the merged text, reports it, and writes straight through afterwards', async () => {
    const settled: string[] = [];
    const g = makeGuardedStorage({ reconcile: (saved, incoming) => `${saved}+${incoming}`, onSettled: (w) => settled.push(w) });
    await Storage.setItemAsync('calccalc.test.merge', '{"s":1}');
    const read = jest.spyOn(Storage, 'getItemAsync').mockRejectedValueOnce(new Error('busy'));
    await expect(g.getItem('calccalc.test.merge')).rejects.toThrow();
    read.mockRestore();
    g.setItem('calccalc.test.merge', '{"d":1}');
    g.setItem('calccalc.test.merge', '{"d":2}'); // queued behind the first, written plainly
    await wait();
    expect(settled).toEqual(['{"s":1}+{"d":1}']);
    expect(await Storage.getItemAsync('calccalc.test.merge')).toBe('{"d":2}');
  });
});
