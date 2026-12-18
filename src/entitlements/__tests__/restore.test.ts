import { RESTORE_MESSAGE, runRestore } from '../restore';

describe('runRestore', () => {
  it('says offline, without asking the store to restore, when the store never answered', async () => {
    const restore = jest.fn(async () => true);
    expect(await runRestore({ reachable: false, restore })).toBe('offline');
    expect(restore).not.toHaveBeenCalled();
  });
  it('treats a failing reachability check as offline', async () => {
    const restore = jest.fn(async () => true);
    expect(await runRestore({ reachable: async () => { throw new Error('x'); }, restore })).toBe('offline');
    expect(restore).not.toHaveBeenCalled();
  });
  it('restores, reports nothing to restore, and reports a failure', async () => {
    expect(await runRestore({ reachable: true, restore: async () => true })).toBe('restored');
    expect(await runRestore({ reachable: async () => true, restore: async () => false })).toBe('nothing');
    expect(await runRestore({ reachable: true, restore: async () => { throw new Error('x'); } })).toBe('failed');
  });
  it('has a message key for every outcome that needs words', () => {
    expect(RESTORE_MESSAGE).toEqual({ offline: 'paywall.offline', nothing: 'paywall.nothingToRestore', failed: 'paywall.restoreFailed' });
  });
});
