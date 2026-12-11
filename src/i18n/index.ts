import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { getLocales } from 'expo-localization';
import { LOCALES } from './locales';
import { ensurePluralRules } from './polyfills';
import { baseLang } from './fontPolicy';

ensurePluralRules();

/** Languages shipped in the app (regenerate with scripts/gen-locale-index.mjs). */
export const SUPPORTED: readonly string[] = Object.keys(LOCALES);

const resources: Record<string, { translation: Record<string, unknown> }> = Object.fromEntries(
  Object.entries(LOCALES).map(([k, v]) => [k, { translation: v }]),
);

const ALIASES: Record<string, string> = { no: 'nb', nn: 'nb', iw: 'he', in: 'id', 'zh-TW': 'zh-Hant', 'zh-HK': 'zh-Hant', 'zh-MO': 'zh-Hant', zh: 'zh-Hans', 'zh-CN': 'zh-Hans', 'zh-SG': 'zh-Hans', fil: 'en', hi: 'en-IN' };

/** Map a BCP-47 tag (device or user pick) to a shipped locale: exact → script/region → base language. */
export function matchLocale(tag: string): string | null {
  if (resources[tag]) return tag;
  const parts = tag.split('-');
  const lang = parts[0].toLowerCase();
  const script = parts.find((p, i) => i > 0 && /^[A-Z][a-z]{3}$/.test(p));
  const region = parts.find((p, i) => i > 0 && /^[A-Z]{2}$/.test(p));
  const tries = [
    script && `${lang}-${script}`,
    region && `${lang}-${region}`,
    region && ALIASES[`${lang}-${region}`],
    ALIASES[lang],
    lang,
  ].filter((x): x is string => !!x);
  for (const c of tries) if (resources[c]) return c;
  return null;
}

export function resolveLanguage(pref: string | null): string {
  const candidates = pref ? [pref] : getLocales().map((l) => l.languageTag);
  for (const c of candidates) {
    const m = matchLocale(c);
    if (m) return m;
  }
  return 'en';
}

export function initI18n(pref: string | null) {
  if (!i18n.isInitialized) {
    i18n.use(initReactI18next).init({
      resources,
      lng: resolveLanguage(pref),
      fallbackLng: 'en',
      interpolation: { escapeValue: false },
      returnNull: false,
    });
  } else {
    i18n.changeLanguage(resolveLanguage(pref));
  }
  return i18n;
}

export { i18n };
