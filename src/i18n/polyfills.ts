/** Hermes on iOS lacks Intl.PluralRules; i18next plurals need it. Loaded once, before i18n init. */
export function ensurePluralRules() {
  const g = globalThis as { Intl?: { PluralRules?: unknown } };
  if (g.Intl && typeof g.Intl.PluralRules === 'function') return;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@formatjs/intl-pluralrules/polyfill-force');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@formatjs/intl-pluralrules/locale-data/en');
}
