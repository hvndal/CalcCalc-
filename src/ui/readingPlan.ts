/**
 * Reading support as plain functions (brief section 8). Roomy text uses the WCAG 2.2 criterion 1.4.12 values:
 * line height 1.5, paragraph spacing 2, letter spacing 0.12, word spacing 0.16 (all times the font size).
 * Digits are never respaced: they stay on the fixed-width face exactly as set.
 */
import { palette, type ThemeId } from '../design/tokens';
import type { PaperTint } from '../state/settings';

/** Only running text is respaced. Keys, display digits and headings keep their own measures. */
export function isBodyVariant(variant: string): boolean {
  return variant === 'body' || variant === 'bodyBold' || variant === 'small' || variant === 'micro';
}

export function hasDigit(s: string): boolean {
  return /\d/.test(s);
}

/** The text of a child list if it is only strings and numbers; null when there is anything else in it. */
export function plainText(children: unknown): string | null {
  if (typeof children === 'string') return children;
  if (typeof children === 'number') return String(children);
  if (Array.isArray(children) && children.every((c) => typeof c === 'string' || typeof c === 'number')) return children.join('');
  return null;
}

export interface RoomyPlan {
  lineHeight: number;
  letterSpacing: number;
  /** add the extra gap between words */
  wordGap: boolean;
  /** space between paragraphs */
  paragraphGap: number;
}

/**
 * The spacing for a piece of text. Line and paragraph spacing never touch the glyphs, so they apply even to text with
 * numbers in it. Letter and word spacing apply only when the text is known to contain no digit; text that may hold one
 * (anything that is not plain strings) is left alone, and so is anything marked as digits.
 */
export function roomyPlan(o: { roomy: boolean; size: number; line: number; text: string | null; digits?: boolean }): RoomyPlan {
  if (!o.roomy) return { lineHeight: o.line, letterSpacing: 0, wordGap: false, paragraphGap: 0 };
  const safe = !o.digits && o.text !== null && !hasDigit(o.text);
  return {
    lineHeight: Math.max(o.line, Math.round(o.size * 1.5)),
    letterSpacing: safe ? Math.round(o.size * 0.12 * 100) / 100 : 0,
    wordGap: safe,
    paragraphGap: o.size * 2,
  };
}

/** A thin space after each space adds about 0.2 of the font size between words, a little over the 0.16 the criterion asks. */
export function widenWords(s: string): string {
  return s.replace(/ /g, ' \u2009');
}

/** Paragraphs are separated by a blank line. Empty pieces are dropped. */
export function splitParagraphs(s: string): string[] {
  return s.split(/\n\s*\n/).map((p) => p.trim()).filter((p) => p.length > 0);
}

/**
 * The page tint behind running text, from the palette's own pastels (ink on each is contrast checked at 7 to 1 or more).
 * The Night theme gets none: a pastel patch behind light text would fail, so the choice stays saved but does not draw.
 */
export function tintFor(tint: PaperTint, themeId: ThemeId): string | null {
  if (themeId === 'carbon') return null;
  if (tint === 'cream') return palette.cream;
  if (tint === 'blue') return palette.sky;
  if (tint === 'green') return palette.mint;
  return null;
}
