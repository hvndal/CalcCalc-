/**
 * The calculator's typing rules as plain functions (no React), so they can be tested.
 * What "=" does, what the delete key removes, when a line is still being typed, and which words describe a failure.
 */
import type { CalcErrorCode } from '../../engine/value';
import { negateExpr } from './answerLine';

/** The glyphs the keypad can leave at the end of a line that is not finished yet. */
const OPEN_ENDS = new Set(['+', '−', '-', '×', '*', '÷', '/', '(', '^', '√']);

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

/** The engine's two ways of saying "I cannot read this": half typed lines and open brackets end up here. */
export function isUnread(code: CalcErrorCode): boolean {
  return code === 'syntax' || code === 'unbalanced';
}

/**
 * With the calm view or number help on (`gentle`), a line that is only unfinished is never marked wrong: no error sound
 * or haptic, no shake, no error colour.
 */
export function isGentle(plan: EqualsPlan, gentle: boolean): boolean {
  return gentle && plan.kind === 'error' && isUnread(plan.code);
}

/** Haptic for an "=": one, whatever happens. The key itself stays silent on touch-down (Key `feelOnDown={false}`). */
export function equalsFeel(plan: EqualsPlan, gentle = false): 'land' | 'error' | 'key' {
  if (isGentle(plan, gentle)) return 'key';
  return plan.kind === 'answer' ? 'land' : plan.kind === 'error' ? 'error' : 'key';
}

/**
 * Every key but "=": the line it leaves behind. `committed` = the line is an answer that "=" just gave.
 * `signed` = it was such an answer and ± then flipped it: it is no longer "the answer" on screen, but an operator typed
 * next still has to act on the whole of it (−2/3 then ^2 is 4/9, not −2/9).
 */
export interface Line { expr: string; committed: boolean; signed?: boolean }
export type EntryKey = { fn: 'ac' | 'del' | 'neg' } | { ins: string };

/** A whole number or a plain decimal, in any grouping: it can take a power without brackets. */
const PLAIN_NUMBER = /^[\d.,'’\s\u00a0\u202f]+$/u;
/** "1 1/2": a mixed number stops being one when "/" or "^" is written straight after it. */
const MIXED_NUMBER = /\d\s+\d+\//u;

/** An answer that would change its meaning with `op` typed after it goes into brackets first ((2/3)^2, not 2/3^2). */
function bracketed(answer: string, op: string): string {
  const needs = (op === '^' && !PLAIN_NUMBER.test(answer))
    || (op === '/' && MIXED_NUMBER.test(answer))
    // "%" binds to the last number only: √2% would be the root of 2%, and 2/3% would divide by 3%
    || (op === '%' && /[/√π^]/u.test(answer));
  return needs ? `(${answer})` : answer;
}

export function pressKey({ expr, committed, signed }: Line, key: EntryKey): Line {
  const next = (e: string): Line => ({ expr: e, committed: false });
  if ('fn' in key) {
    if (key.fn === 'neg') {
      const flipped = next(negateExpr(expr));
      return committed || signed ? { ...flipped, signed: true } : flipped;
    }
    return next(key.fn === 'ac' ? '' : deleteLast(expr));
  }
  const { ins } = key;
  if (!committed) return next((signed ? bracketed(expr, ins) : expr) + ins);
  // after a result: a digit, a root or an opening bracket starts fresh; an operator continues from the answer
  if (/^\d$/.test(ins) || ins === '√' || ins === '(') return next(ins);
  return next(bracketed(expr, ins) + ins);
}

/** Shake of the result line: pt to each side, then home. The numbers are a design choice (brief 7.4), not a platform value. */
export const SHAKE_PT = 2;
export const SHAKE_STEPS = [SHAKE_PT, -SHAKE_PT, SHAKE_PT, 0] as const;
