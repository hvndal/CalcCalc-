import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { getLocales } from 'expo-localization';
import en from './locales/en.json';
import { ensurePluralRules } from './polyfills';
import { baseLang } from './fontPolicy';

ensurePluralRules();

/** Languages shipped in the app. Machine-written translations are added by scripts/gen-locales. */
export const SUPPORTED = ['en'] as const;

const resources: Record<string, { translation: typeof en }> = { en: { translation: en } };

export function resolveLanguage(pref: string | null): string {
  const candidates = pref ? [pref] : getLocales().map((l) => l.languageTag);
  for (const c of candidates) {
    if (resources[c]) return c;
    const b = baseLang(c);
    if (resources[b]) return b;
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
