/**
 * Small pure helpers for the calculator's display: the ± key, the exact / decimal view and the percent line.
 */
import type { DecimalForm } from '../../engine/format';

const MINUS = '−';
const isMinus = (c: string) => c === MINUS || c === '-';

/** True when every bracket in `s` is closed and none closes early. */
function balanced(s: string): boolean {
  let d = 0;
  for (const c of s) {
    if (c === '(') d++;
    else if (c === ')' && --d < 0) return false;
  }
  return d === 0;
}

/**
 * What the ± key does to a line. A line that is one plain term ("7/8", "−12", "3.5") just gains or loses its leading
 * minus, so an answer on screen flips in place. In a longer sum it flips the number being typed: "3+4" becomes "3+(−4)"
 * and pressing again gives "3+4" back. A line that ends on an operator or an open bracket gets a minus to continue with
 * ("3+" becomes "3+−"), and a line that ends on ")" or "%" is wrapped as −(…). An empty line starts with a minus.
 */
export function negateExpr(expr: string): string {
  const e = expr.replace(/\s+$/u, '');
  if (!e) return MINUS;
  // one plain term (an answer, or a number typed alone): toggle its sign
  if (/^[−-]?[\d.,\s/⁄]+$/u.test(e)) return isMinus(e[0]) ? e.slice(1).trimStart() : MINUS + e;
  // "(−4)" at the end after another term: take the brackets and the minus off again
  const bracketed = /\(−([\d.,]+)\)$/u.exec(e);
  if (bracketed) return e.slice(0, bracketed.index) + bracketed[1];
  // wrapped whole: −( … ) back to ( … ) contents
  if (e.startsWith(`${MINUS}(`) && e.endsWith(')') && balanced(e.slice(2, -1))) return e.slice(2, -1);
  const last = Array.from(e).pop() as string;
  if ('+−-×*÷/^('.includes(last)) return isMinus(last) && /[+×*÷/^(]−$|^−$/u.test(e) ? e.slice(0, -1) : `${e}${MINUS}`;
  if (last === ')' || last === '%') return `${MINUS}(${e})`;
  const num = /[\d.,]+$/u.exec(e);
  if (!num) return `${MINUS}(${e})`;
  const prefix = e.slice(0, num.index);
  return `${prefix}(${MINUS}${num[0]})`;
}

/** The decimal as one string for the big display: "0.875", "0.333…", "0.16" (a repeat is shown plainly, its bar lives in the small line). */
export function decimalHero(d: DecimalForm): string {
  return `${d.lead}${d.repeat}${d.ellipsis ? '…' : ''}`;
}

/**
 * The "= 87.5%" line. Only for a percentage that ends (no repeating digits): a rounded or repeating one would be
 * a guess, so there is no line at all. `d` is the decimal form of the answer times 100.
 */
export function percentLine(d: DecimalForm): string | null {
  if (d.repeat !== '' || d.ellipsis || d.approx) return null;
  return `${d.lead}%`;
}
