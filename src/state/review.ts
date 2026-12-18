import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { EMPTY_REVIEW, sanitizeRecord, type ReviewRecord } from '../features/review';
import { guardedStorage } from './storage';

export interface ReviewState extends ReviewRecord {
  hydrated: boolean;
  replace: (r: ReviewRecord) => void;
}

/** The review counters: only numbers and dates, saved on the phone, never sent anywhere. */
export const useReviewStore = create<ReviewState>()(
  persist(
    (set) => ({
      ...EMPTY_REVIEW,
      hydrated: false,
      replace: (r) => set({ sessions: r.sessions, successes: r.successes, days: r.days, asks: r.asks }),
    }),
    {
      name: 'calccalc.review.v1',
      storage: createJSONStorage(() => guardedStorage),
      partialize: (s): ReviewRecord => ({ sessions: s.sessions, successes: s.successes, days: s.days, asks: s.asks }),
      merge: (saved, current) => ({ ...current, ...sanitizeRecord(saved) }),
      // a failed read leaves the counters unknown: the store stays not hydrated, so no prompt is decided on them,
      // and nothing is saved over the unread value (guardedStorage blocks that write)
      onRehydrateStorage: () => (_state, error) => {
        if (error) {
          console.warn('review read failed', error);
          return;
        }
        useReviewStore.setState({ hydrated: true });
      },
    },
  ),
);
