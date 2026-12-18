import { useCallback, useEffect, useRef } from 'react';

/**
 * A stable getter for the newest value of something, for callbacks that outlive a render (gesture responders, timers,
 * animation completions). The value is stored after each commit and only ever read from handlers or effects, never
 * while rendering, which is why this hands back a function rather than the ref itself.
 */
export function useLatest<T>(value: T): () => T {
  const box = useRef(value);
  useEffect(() => { box.current = value; });
  return useCallback(() => box.current, []);
}

/**
 * Mutable per-instance storage that does not trigger a render: a stable `[get, set]` pair. Use it for scratch state a
 * gesture handler keeps between events. Read and write it from handlers and effects only.
 */
export function useBox<T>(initial: T): readonly [() => T, (next: T) => void] {
  const box = useRef(initial);
  const get = useCallback(() => box.current, []);
  const set = useCallback((next: T) => { box.current = next; }, []);
  return [get, set] as const;
}
