/**
 * Hand-off of "open this tool with this example already filled in" from Home (a chosen task) to
 * the tool's screen. Home sets it just before navigating; the shared header takes it once on mount.
 * A plain module variable: it lives for one navigation and is never persisted.
 */
import type { ModuleId } from './registry';

export type ExampleIndex = 0 | 1 | 2;
let pending: { module: ModuleId; index: ExampleIndex } | null = null;

export function setPendingExample(module: ModuleId, index: ExampleIndex): void {
  pending = { module, index };
}

/** Returns the example index waiting for this module and clears it; null when there is none. */
export function takePendingExample(module: ModuleId): ExampleIndex | null {
  if (!pending || pending.module !== module) return null;
  const { index } = pending;
  pending = null;
  return index;
}

/** "modules.cooking.ex2" -> 1. null for a key that is not one of a module's three examples. */
export function exampleIndexOf(exampleKey: string): ExampleIndex | null {
  const m = /\.ex([123])$/.exec(exampleKey);
  return m ? ((Number(m[1]) - 1) as ExampleIndex) : null;
}
