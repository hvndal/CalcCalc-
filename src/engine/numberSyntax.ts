/**
 * Locale number syntax as static data. NEVER call Intl at runtime in src/engine: the rows below were
 * generated once from Node's Intl by scripts/gen-number-syntax.mjs and frozen (a test re-derives them).
 */
export type Pattern = '3' | '3;2';

export interface NumberSyntax {
  decimal: string;
  group: string;
  pattern: Pattern;
  minGrouping: number;
  /** 10 glyphs for 0-9. */
  digits: readonly string[];
}

export const LATIN_DIGITS: readonly string[] = Object.freeze(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']);

// BEGIN GENERATED (scripts/gen-number-syntax.mjs)
export const NUMBER_SYNTAX_ROWS: Readonly<Record<string, readonly [decimal: string, group: string, pattern: Pattern, minGrouping: number]>> = Object.freeze({
  'en-us': ['.', ',', '3', 1],
  'en-gb': ['.', ',', '3', 1],
  'en-au': ['.', ',', '3', 1],
  'en-ca': ['.', ',', '3', 1],
  'en-in': ['.', ',', '3;2', 1],
  'en-za': [',', '\u00a0', '3', 1],
  'fr-fr': [',', '\u202f', '3', 1],
  'fr-ca': [',', '\u00a0', '3', 1],
  'fr-ch': [',', '\u0027', '3', 1],
  'de-de': [',', '.', '3', 1],
  'de-at': [',', '\u00a0', '3', 1],
  'de-ch': ['.', '\u0027', '3', 1],
  'es-es': [',', '.', '3', 2],
  'es-mx': ['.', ',', '3', 1],
  'pt-br': [',', '.', '3', 1],
  'pt-pt': [',', '\u00a0', '3', 2],
  'en': ['.', ',', '3', 1],
  'fr': [',', '\u202f', '3', 1],
  'de': [',', '.', '3', 1],
  'es': [',', '.', '3', 2],
  'pt': [',', '.', '3', 1],
  'it': [',', '.', '3', 2],
  'nl': [',', '.', '3', 1],
  'sv': [',', '\u00a0', '3', 1],
  'da': [',', '.', '3', 1],
  'nb': [',', '\u00a0', '3', 1],
  'no': [',', '\u00a0', '3', 1],
  'fi': [',', '\u00a0', '3', 1],
  'pl': [',', '\u00a0', '3', 2],
  'cs': [',', '\u00a0', '3', 1],
  'sk': [',', '\u00a0', '3', 1],
  'hu': [',', '\u00a0', '3', 2],
  'ro': [',', '.', '3', 1],
  'bg': [',', '\u00a0', '3', 2],
  'hr': [',', '.', '3', 1],
  'el': [',', '.', '3', 1],
  'tr': [',', '.', '3', 1],
  'ru': [',', '\u00a0', '3', 1],
  'uk': [',', '\u00a0', '3', 1],
  'id': [',', '.', '3', 1],
  'vi': [',', '.', '3', 1],
  'ms': ['.', ',', '3', 1],
  'th': ['.', ',', '3', 1],
  'ja': ['.', ',', '3', 1],
  'ko': ['.', ',', '3', 1],
  'zh': ['.', ',', '3', 1],
  'hi': ['.', ',', '3;2', 1],
  'bn': ['.', ',', '3;2', 1],
  'he': ['.', ',', '3', 1],
  'ar': ['.', ',', '3', 1],
  'ca': [',', '.', '3', 1],
  'sl': [',', '.', '3', 2],
});

export const NATIVE_DIGITS: Record<string, readonly string[]> = Object.freeze({
  'ar-eg': Object.freeze(['\u0660', '\u0661', '\u0662', '\u0663', '\u0664', '\u0665', '\u0666', '\u0667', '\u0668', '\u0669']),
  'ar': Object.freeze(['\u0660', '\u0661', '\u0662', '\u0663', '\u0664', '\u0665', '\u0666', '\u0667', '\u0668', '\u0669']),
  'fa': Object.freeze(['\u06f0', '\u06f1', '\u06f2', '\u06f3', '\u06f4', '\u06f5', '\u06f6', '\u06f7', '\u06f8', '\u06f9']),
  'bn': Object.freeze(['\u09e6', '\u09e7', '\u09e8', '\u09e9', '\u09ea', '\u09eb', '\u09ec', '\u09ed', '\u09ee', '\u09ef']),
  'hi': Object.freeze(['\u0966', '\u0967', '\u0968', '\u0969', '\u096a', '\u096b', '\u096c', '\u096d', '\u096e', '\u096f']),
  'mr': Object.freeze(['\u0966', '\u0967', '\u0968', '\u0969', '\u096a', '\u096b', '\u096c', '\u096d', '\u096e', '\u096f']),
});
// END GENERATED

const rowToSyntax = (row: readonly [string, string, Pattern, number]): NumberSyntax =>
  Object.freeze({ decimal: row[0], group: row[1], pattern: row[2], minGrouping: row[3], digits: LATIN_DIGITS });

const TABLE: Record<string, NumberSyntax> = {};
for (const key of Object.keys(NUMBER_SYNTAX_ROWS)) TABLE[key] = rowToSyntax(NUMBER_SYNTAX_ROWS[key]);

export const EN: NumberSyntax = TABLE['en-us'];

/**
 * Pick the syntax for a language (+ optional region). Lookup order: language-region, language, EN.
 * `language` may also be a full tag ("pt-BR", "pt_BR"). Native digit glyphs only with opts.nativeDigits
 * (separators stay as in the table).
 */
export function resolveNumberSyntax(language: string, region?: string, opts?: { nativeDigits?: boolean }): NumberSyntax {
  let lang = (language ?? '').toLowerCase().replace(/_/g, '-');
  let reg = (region ?? '').toLowerCase();
  const dash = lang.indexOf('-');
  if (dash > 0) {
    if (!reg) reg = lang.slice(dash + 1).split('-')[0];
    lang = lang.slice(0, dash);
  }
  const regional = reg ? `${lang}-${reg}` : lang;
  const base = TABLE[regional] ?? TABLE[lang] ?? EN;
  if (!opts?.nativeDigits) return base;
  const digits = NATIVE_DIGITS[regional] ?? NATIVE_DIGITS[lang];
  return digits ? Object.freeze({ ...base, digits }) : base;
}
