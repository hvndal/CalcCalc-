/**
 * How full to draw the measuring cups and spoons for an amount. Pure, so it can be tested.
 * Only cups, tablespoons and teaspoons are drawn; every other unit (or no unit) has no picture.
 */

export type CupKind = 'cup' | 'spoon';

/** The most containers drawn in one row. More than this and the number alone says it. */
export const CUP_ROW_MAX = 3;

export interface CupPlan {
  kind: CupKind;
  /** One level per container, 0..1: the whole ones are 1, the last is the part left over. */
  levels: number[];
}

const KIND: Record<string, CupKind> = { cup: 'cup', tbsp: 'spoon', tsp: 'spoon' };

/**
 * `qty` in `unit` (canonical id: 'cup', 'tbsp', 'tsp') as a row of containers: 1 1/2 cups is a full cup and a half
 * cup. null when there is nothing to draw: a unit without a picture, no amount, zero, or more than CUP_ROW_MAX.
 */
export function cupPlan(qty: number | null | undefined, unit: string | null | undefined): CupPlan | null {
  if (!unit || qty === null || qty === undefined || !Number.isFinite(qty) || qty <= 0) return null;
  const kind = KIND[unit];
  if (!kind) return null;
  const n = Math.ceil(qty - 1e-9);
  if (n > CUP_ROW_MAX) return null;
  const levels: number[] = [];
  for (let i = 0; i < n; i++) levels.push(Math.min(1, Math.max(0, qty - i)));
  return { kind, levels };
}
