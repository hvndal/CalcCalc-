import { renderHook } from '@testing-library/react-native';
import Storage from 'expo-sqlite/kv-store';
import { useReviewStore } from '../review';
import { isReviewBlocked, resetReviewBlockers, useReviewBlocker } from '../../features/reviewBlock';

describe('review store', () => {
  it('reads an empty save, then keeps counters (and saves only the counters)', async () => {
    await useReviewStore.persist.rehydrate();
    expect(useReviewStore.getState().hydrated).toBe(true);
    useReviewStore.getState().replace({ sessions: 2, successes: 7, days: ['2026-06-01'], asks: [5] });
    await new Promise((r) => setTimeout(r, 0));
    const saved = JSON.parse((await Storage.getItemAsync('calccalc.review.v1')) as string);
    expect(saved.state).toEqual({ sessions: 2, successes: 7, days: ['2026-06-01'], asks: [5] });
    await useReviewStore.persist.rehydrate();
    expect(useReviewStore.getState()).toMatchObject({ sessions: 2, successes: 7, asks: [5], hydrated: true });
  });
  it('a failed read leaves the store not hydrated, and nothing is written over the unread save', async () => {
    useReviewStore.setState({ hydrated: false });
    await new Promise((r) => setTimeout(r, 0)); // let the save that setState queues finish before watching for writes
    const write = jest.spyOn(Storage, 'setItemAsync');
    const read = jest.spyOn(Storage, 'getItemAsync').mockRejectedValueOnce(new Error('disk'));
    await useReviewStore.persist.rehydrate();
    expect(useReviewStore.getState().hydrated).toBe(false);
    await new Promise((r) => setTimeout(r, 0));
    expect(write).not.toHaveBeenCalled();
    read.mockRestore();
    write.mockRestore();
  });
});

describe('useReviewBlocker', () => {
  beforeEach(resetReviewBlockers);
  it('blocks while something is open and releases it on close and unmount', async () => {
    const { rerender, unmount } = await renderHook(({ open }: { open: boolean }) => useReviewBlocker(open), { initialProps: { open: false } });
    expect(isReviewBlocked()).toBe(false);
    await rerender({ open: true });
    expect(isReviewBlocked()).toBe(true);
    await rerender({ open: false });
    expect(isReviewBlocked()).toBe(false);
    await rerender({ open: true });
    await unmount();
    expect(isReviewBlocked()).toBe(false);
  });
  it('two open things both hold it', async () => {
    const a = await renderHook(() => useReviewBlocker(true));
    const b = await renderHook(() => useReviewBlocker(true));
    await a.unmount();
    expect(isReviewBlocked()).toBe(true);
    await b.unmount();
    expect(isReviewBlocked()).toBe(false);
  });
});
