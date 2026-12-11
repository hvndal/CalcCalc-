/**
 * What a "share" carries: the lines a tool is showing, as plain data.
 *
 * Pure (no React, no native modules) so it is unit-tested and so the picture and the plain-text
 * fallback are built from the same lines and cannot disagree. A tool fills this from the values
 * already on its screen; nothing is recalculated here.
 */

export interface ShareLine {
  /** What the number is ("tip", "each person"). Omit for a bare line such as the sum typed in. */
  label?: string;
  /** The value exactly as the screen shows it, already formatted for the user's language. */
  value: string;
  /** The answer: drawn large on the picture, marked in the text. One per card at most. */
  big?: boolean;
}

export interface ShareCard {
  /** Module id: picks the card's colour and drawing. */
  tool: string;
  /** Heading on the card, in the user's language ("split a bill"). */
  title: string;
  lines: ShareLine[];
  /** The lines hold logic symbols (¬ ∧ ∨ → ↔): the picture sets them in the face that has them. */
  symbols?: boolean;
  /** A sentence that belongs with the answer and must travel with it ("2 people pay 33.98"). */
  note?: string;
}

/** The watermark, in words. The picture carries the same thing as the logo. */
export interface ShareBrand {
  name: string;
  tagline: string;
}

/** A card is worth sharing when it has an answer on it. */
export function canShare(card: ShareCard | null | undefined): card is ShareCard {
  return !!card && card.lines.some((l) => l.value.trim().length > 0);
}

/**
 * The card as plain text, for apps that take no picture and as the fallback when the picture
 * cannot be made. Ends with the watermark line, exactly as the picture ends with the logo.
 */
export function shareText(card: ShareCard, brand: ShareBrand): string {
  const out: string[] = [card.title];
  for (const l of card.lines) {
    const value = l.value.trim();
    if (!value) continue;
    const text = l.label ? `${l.label}: ${value}` : value;
    out.push(l.big ? `= ${text}` : text);
  }
  if (card.note?.trim()) out.push(card.note.trim());
  out.push('', `${brand.name} · ${brand.tagline}`);
  return out.join('\n');
}

/** File name for the shared picture: lower-case ascii, so every share target accepts it. */
export function shareFileName(card: ShareCard): string {
  const slug = card.tool.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'result';
  return `calccalc-${slug}`;
}
