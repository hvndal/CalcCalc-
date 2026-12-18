/**
 * The calculator's typing rules as plain functions (no React), so they can be tested.
 * What "=" does, what the delete key removes, when a line is still being typed, and which words describe a failure.
 */
import type { CalcErrorCode } from '../../engine/value';

/** The glyphs the keypad can leave at the end of a line that is not finished yet. */
const OPEN_ENDS = new Set(['+', '−', '-', '×', '*', '÷', '/', '(', '^']);

/**
 * Removes the last token. A number loses one digit at a time (like every other calculator), an operator, a bracket
 * or a percent sign goes whole. Spaces left at the end go with it. Never throws; an empty line stays empty.
 */
export function deleteLast(expr: string): string {
  const trimmed = expr.replace(/\s+$/u, '');
  if (!trimmed) return '';
  // drop one code point, not one UTF-16 unit, so a digit outside the basic plane is never cut in half
  const chars = Array.from(trimmed);
  chars.pop();
  return chars.join('').replace(/\s+$/u, '');
}

/**
 * A line that obviously asks for more: it ends on an operator, an open bracket or a decimal mark ("3+", "(2", "4.").
 * It is still being typed, so it gets neutral words and never the error colour.
 */
export function endsOpen(expr: string, decimalMark: string): boolean {
  const t = expr.replace(/\s+$/u, '');
  if (!t) return false;
  const last = Array.from(t).pop() as string;
  return OPEN_ENDS.has(last) || last === decimalMark;
}

export type EqualsPlan =
  | { kind: 'answer' }
  | { kind: 'error'; code: CalcErrorCode }
  | { kind: 'nothing' };

/** What pressing "=" does for this calculation: answer it, name the error, or (empty line) do nothing. */
export function equalsPlan(res: { ok: true } | { ok: false; code: CalcErrorCode }): EqualsPlan {
  if (res.ok) return { kind: 'answer' };
  if (res.code === 'empty') return { kind: 'nothing' };
  return { kind: 'error', code: res.code };
}

/** The i18n key whose words describe this failure. Anything without its own words reads as "can't read that". */
export function errorKey(code: CalcErrorCode): 'calc.error.divZero' | 'calc.error.overflow' | 'calc.error.syntax' {
  if (code === 'divByZero') return 'calc.error.divZero';
  if (code === 'overflow') return 'calc.error.overflow';
  return 'calc.error.syntax';
}

/** Haptic for an "=": one, whatever happens. The key itself stays silent on touch-down (Key `feelOnDown={false}`). */
export function equalsFeel(plan: EqualsPlan): 'land' | 'error' | 'key' {
  return plan.kind === 'answer' ? 'land' : plan.kind === 'error' ? 'error' : 'key';
}

/** Shake of the result line: pt to each side, then home. The numbers are a design choice (brief 7.4), not a platform value. */
export const SHAKE_PT = 2;
export const SHAKE_STEPS = [SHAKE_PT, -SHAKE_PT, SHAKE_PT, 0] as const;
