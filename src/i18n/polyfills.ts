/** Hermes on iOS lacks Intl.PluralRules; i18next plurals need it. Loaded once, before i18n init. */
export function ensurePluralRules() {
  const g = globalThis as { Intl?: { PluralRules?: unknown } };
  if (g.Intl && typeof g.Intl.PluralRules === 'function') return;
  /* eslint-disable @typescript-eslint/no-require-imports */
  require('@formatjs/intl-pluralrules/polyfill-force');
  require('@formatjs/intl-pluralrules/locale-data/ar');
  require('@formatjs/intl-pluralrules/locale-data/bg');
  require('@formatjs/intl-pluralrules/locale-data/ca');
  require('@formatjs/intl-pluralrules/locale-data/cs');
  require('@formatjs/intl-pluralrules/locale-data/da');
  require('@formatjs/intl-pluralrules/locale-data/de');
  require('@formatjs/intl-pluralrules/locale-data/el');
  require('@formatjs/intl-pluralrules/locale-data/en');
  require('@formatjs/intl-pluralrules/locale-data/es');
  require('@formatjs/intl-pluralrules/locale-data/fi');
  require('@formatjs/intl-pluralrules/locale-data/fr');
  require('@formatjs/intl-pluralrules/locale-data/he');
  require('@formatjs/intl-pluralrules/locale-data/hi');
  require('@formatjs/intl-pluralrules/locale-data/hr');
  require('@formatjs/intl-pluralrules/locale-data/hu');
  require('@formatjs/intl-pluralrules/locale-data/id');
  require('@formatjs/intl-pluralrules/locale-data/it');
  require('@formatjs/intl-pluralrules/locale-data/ja');
  require('@formatjs/intl-pluralrules/locale-data/ko');
  require('@formatjs/intl-pluralrules/locale-data/ms');
  require('@formatjs/intl-pluralrules/locale-data/nb');
  require('@formatjs/intl-pluralrules/locale-data/nl');
  require('@formatjs/intl-pluralrules/locale-data/pl');
  require('@formatjs/intl-pluralrules/locale-data/pt');
  require('@formatjs/intl-pluralrules/locale-data/ro');
  require('@formatjs/intl-pluralrules/locale-data/ru');
  require('@formatjs/intl-pluralrules/locale-data/sk');
  require('@formatjs/intl-pluralrules/locale-data/sv');
  require('@formatjs/intl-pluralrules/locale-data/th');
  require('@formatjs/intl-pluralrules/locale-data/tr');
  require('@formatjs/intl-pluralrules/locale-data/uk');
  require('@formatjs/intl-pluralrules/locale-data/vi');
  require('@formatjs/intl-pluralrules/locale-data/zh');
  /* eslint-enable @typescript-eslint/no-require-imports */
}
