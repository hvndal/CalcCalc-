import { useSettings } from '../state/settings';

/**
 * Pixelify Sans only has Latin (+ some Cyrillic lowercase) glyphs; it lacks Cyrillic О П І,
 * Greek Δ Ω and all CJK / Arabic / Hebrew / Indic / Thai / Vietnamese-stack coverage.
 * For those languages headings fall back to the system bold face so nothing renders as tofu.
 */
const SYSTEM_HEADING = new Set([
  'ru', 'uk', 'bg', 'el', 'ja', 'ko', 'zh', 'ar', 'he', 'hi', 'th', 'vi',
]);

export function baseLang(tag: string | null | undefined): string {
  return (tag ?? 'en').split(/[-_]/)[0].toLowerCase();
}

export function headingFamilyFor(lang: string | null | undefined): { family: string; weight: '700' } | null {
  return SYSTEM_HEADING.has(baseLang(lang)) ? { family: 'System', weight: '700' } : null;
}

/** Courier Prime lacks Cyrillic, Greek and Vietnamese stacked marks: body copy uses the system face there (digits keep Courier). */
const SYSTEM_BODY = new Set(['ru', 'uk', 'bg', 'el', 'vi', 'ja', 'ko', 'zh', 'ar', 'he', 'hi', 'th']);
export const needsSystemBody = (lang: string | null | undefined): boolean => SYSTEM_BODY.has(baseLang(lang));

export function useScriptFonts() {
  const language = useSettings((s) => s.language);
  return { headingFamily: headingFamilyFor(language), systemBody: needsSystemBody(language) };
}

const RTL = new Set(['ar', 'he', 'fa', 'ur']);
export const isRtl = (lang: string | null | undefined) => RTL.has(baseLang(lang));
