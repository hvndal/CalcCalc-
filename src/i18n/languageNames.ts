/** Endonyms (each language written in itself) for the language picker. */
export const NATIVE_NAMES: Record<string, string> = {
  en: 'English', es: 'Español', fr: 'Français', de: 'Deutsch', pt: 'Português', 'pt-BR': 'Português (Brasil)',
  it: 'Italiano', nl: 'Nederlands', sv: 'Svenska', da: 'Dansk', nb: 'Norsk bokmål', fi: 'Suomi',
  pl: 'Polski', cs: 'Čeština', sk: 'Slovenčina', hu: 'Magyar', ro: 'Română', bg: 'Български',
  hr: 'Hrvatski', el: 'Ελληνικά', tr: 'Türkçe', ru: 'Русский', uk: 'Українська', id: 'Bahasa Indonesia',
  vi: 'Tiếng Việt', ms: 'Bahasa Melayu', th: 'ไทย', ja: '日本語', ko: '한국어', zh: '简体中文',
  'zh-Hant': '繁體中文', hi: 'हिन्दी', bn: 'বাংলা', he: 'עברית', ar: 'العربية', ca: 'Català',
  'zh-Hans': '简体中文', 'zh-Hant': '繁體中文', 'en-GB': 'English (UK)', 'en-AU': 'English (Australia)', 'en-IN': 'English (India)', 'es-MX': 'Español (México)', 'pt-PT': 'Português (Portugal)', 'fr-CA': 'Français (Canada)', nb: 'Norsk bokmål',
  sl: 'Slovenščina', fa: 'فارسی', ur: 'اردو', mr: 'मराठी',
};

export const languageLabel = (code: string): string => NATIVE_NAMES[code] ?? code;

const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Case- and accent-insensitive match on endonym or code; blank query keeps everything. */
export function filterLanguages(codes: readonly string[], query: string): string[] {
  const q = fold(query.trim());
  if (!q) return [...codes];
  return codes.filter((c) => fold(languageLabel(c)).includes(q) || fold(c).includes(q));
}
