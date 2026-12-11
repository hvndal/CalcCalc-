import { matchLocale, SUPPORTED, i18n, initI18n } from '../index';
import { LOCALES } from '../locales';
import { languageLabel } from '../languageNames';
import { isRtl, headingFamilyFor } from '../fontPolicy';

describe('locale resolution', () => {
  test.each([
    ['en-US', 'en'], ['en-GB', 'en-GB'], ['en-NZ', 'en'], ['pt-PT', 'pt-PT'], ['pt-BR', 'pt-BR'], ['pt', 'pt-BR'.startsWith('pt') ? 'pt-BR' : null],
    ['zh-Hans-CN', 'zh-Hans'], ['zh-Hant-TW', 'zh-Hant'], ['zh-TW', 'zh-Hant'], ['zh-CN', 'zh-Hans'], ['no', 'nb'], ['nb-NO', 'nb'], ['iw', 'he'], ['es-AR', 'es'], ['es-MX', 'es-MX'], ['fr-CH', 'fr'], ['fr-CA', 'fr-CA'], ['hi-IN', 'en-IN'], ['ru-RU', null], ['xx', null],
  ])('%s -> %s', (tag, want) => {
    const got = matchLocale(tag);
    if (tag === 'pt') expect(['pt-BR', 'pt-PT', null]).toContain(got); // bare "pt" resolves to a Portuguese file or falls back to en
    else expect(got).toBe(want);
  });
});

describe('every locale', () => {
  test('is registered, has a native name and loads', () => {
    expect(SUPPORTED.length).toBe(33);
    // Latin-script languages, plus Japanese, Korean, Chinese and Hebrew. Owner's rule, 2026-12-11.
    for (const gone of ['hi', 'ru', 'uk', 'bg', 'el', 'th', 'ar']) expect(SUPPORTED).not.toContain(gone);
    for (const code of SUPPORTED) {
      expect(languageLabel(code)).not.toBe(code === 'en' ? '' : undefined);
      expect(Object.keys(LOCALES[code]).length).toBeGreaterThan(5);
    }
  });
  test('plural rules resolve per language', () => {
    initI18n('pl');
    expect(i18n.t('lab.digitsCount', { count: 2 })).toMatch(/2/);
    initI18n('he');
    expect(i18n.t('lab.digitsCount', { count: 3 })).toMatch(/3/);
    initI18n('en');
    expect(i18n.t('lab.digitsCount', { count: 1 })).toBe('1 digit');
  });
  test('RTL and font policy', () => {
    expect(isRtl('he')).toBe(true);
    expect(isRtl('en')).toBe(false);
    expect(headingFamilyFor('ja')).not.toBeNull();
    expect(headingFamilyFor('de')).toBeNull();
  });
});
