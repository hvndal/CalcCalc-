// Shared table for the store-screenshot pipeline: slots, locales, size sets, caption keys.
// Used by make-store-shots.mjs, check-captions.mjs, build-shot-manifest.mjs, check-store-shots.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Slots. `q` builds the URL query for the real screen; `dec` is the locale decimal separator. `history` seeds the calculator's own history. */
const d = (s, dec) => s.replace('.', dec);
const past = (expr, answer) => [{ expr, answer, saved: false, at: 1 }];
export const SLOTS = [
  { id: '01-fractions-exact', order: 1, route: '/calculator', key: 'fractions', page: 'default',
    q: () => ({ expr: '1/3 + 1/6' }) },
  { id: '02-every-tool', order: 2, route: '/', key: 'tools', page: 'default',
    q: () => ({}), history: () => past('1/3 + 1/6', '1/2') },
  { id: '03-number-help', order: 3, route: '/calculator', key: 'help', page: 'default',
    q: () => ({ help: '1', expr: '1243 + 1194' }), history: () => past('1234', '1234') },
  { id: '04-calculus-steps', order: 4, route: '/lab', key: 'lab', page: 'default', pro: true,
    q: () => ({ pro: '1', section: 'functions', mode: 'derivative', expr: 'x^2 sin(x)' }) },
  { id: '05-cooking-scale', order: 5, route: '/cooking', key: 'cooking', page: 'default',
    q: () => ({ from: '4', to: '6' }) },
  { id: '06-diy-inch-fractions', order: 6, route: '/build', key: 'diy', page: 'default',
    q: () => ({ a: '3 5/16', b: '1 7/8', op: '+', round: '16' }) },
  { id: '07-money-tip-split', order: 7, route: '/money', key: 'money', page: 'default',
    q: (dec) => ({ mode: 'split', bill: d('86.40', dec), tip: '18', people: '3' }) },
  { id: '08-private-offline', order: 8, route: '/calculator', key: 'private', page: 'default',
    q: () => ({ expr: '5÷8 + 1÷4' }) },
  { id: '09-cooking-cups-grams', order: 9, route: '/cooking', key: 'cookingHalve', page: 'extra',
    q: () => ({ from: '4', to: '2' }) },
  { id: '10-diy-round-1-16', order: 10, route: '/build', key: 'diyRound', page: 'extra',
    q: () => ({ a: '13/64', b: '', op: '+', round: '16' }) },
  { id: '11-school-steps', order: 11, route: '/school', key: 'school', page: 'extra',
    q: () => ({ a: '1/2', b: '1/3', op: '+' }) },
  { id: '12-school-common-denominator', order: 12, route: '/school', key: 'schoolDenominator', page: 'extra',
    q: () => ({ a: '3/4', b: '2/5', op: '-' }) },
  { id: '13-money-discount', order: 13, route: '/money', key: 'moneyDiscount', page: 'extra',
    q: (dec) => ({ mode: 'discount', price: d('49.99', dec), off: '25', tax: '8' }) },
  { id: '14-lab-primes-digits', order: 14, route: '/lab', key: 'labDigits', page: 'extra', pro: true,
    q: () => ({ pro: '1', section: 'digits', what: 'sqrt', rad: '2', count: '50' }) },
  { id: '15-lab-matrices', order: 15, route: '/lab', key: 'labMatrix', page: 'extra', pro: true,
    q: () => ({ pro: '1', section: 'matrix', n: '3' }) },
];
export const DEFAULT_SLOTS = SLOTS.filter((s) => s.page === 'default').map((s) => s.id);
/** Headline (two lines, the second in the accent colour), the line under it, and the sticker on the default-page frames. */
export const captionKey = (slot) => `shot.${slot.key}.caption`;
export const subKey = (slot) => `shot.${slot.key}.sub`;
export const stickerKey = (slot) => `shot.${slot.key}.sticker`;
export const PRO_KEY = 'shot.lab.pro';
export const ALL_CAPTION_KEYS = [...SLOTS.map(captionKey), ...SLOTS.map(subKey), ...SLOTS.filter((s) => s.page === 'default').map(stickerKey), PRO_KEY];

/** One colour per frame, in swipe order. */
export const BAND = ['#ECC7D1', '#C5E3F6', '#F7E08A', '#BFE8DF', '#DDD0F5', '#FAD4B4', '#CFE3B4', '#F9F2D3'];

/** In-app locale -> App Store Connect locale code (docs/STORE_UPLOAD.md section 1.4). null = no ASC locale. */
export const ASC = {
  ca: 'ca', cs: 'cs', da: 'da', de: 'de-DE', en: 'en-US', 'en-AU': 'en-AU',
  'en-GB': 'en-GB', 'en-IN': null, es: 'es-ES', 'es-MX': 'es-MX', fi: 'fi', fr: 'fr-FR', 'fr-CA': 'fr-CA',
  he: 'he', hr: 'hr', hu: 'hu', id: 'id', it: 'it', ja: 'ja', ko: 'ko', ms: 'ms', nb: 'no',
  nl: 'nl-NL', pl: 'pl', 'pt-BR': 'pt-BR', 'pt-PT': 'pt-PT', ro: 'ro', sk: 'sk', sv: 'sv',
  tr: 'tr', vi: 'vi', 'zh-Hans': 'zh-Hans', 'zh-Hant': 'zh-Hant',
};
export const APP_LOCALES = Object.keys(ASC);
/** ASC locales that have CPP-localised copy -> they also get extra slots 08-13. */
export const EXTRA_ASC = ['en-US', 'en-GB', 'de-DE', 'fr-FR', 'es-ES', 'es-MX', 'pt-BR', 'it', 'ja', 'ko', 'zh-Hans'];

/** Same sets as src/i18n/fontPolicy.ts. */
const SYSTEM_HEADING = new Set(['ru', 'uk', 'bg', 'el', 'ja', 'ko', 'zh', 'ar', 'he', 'hi', 'th', 'vi']);
const RTL = new Set(['ar', 'he', 'fa', 'ur']);
const CJK = new Set(['ja', 'ko', 'zh']);
export const baseLang = (t) => t.split(/[-_]/)[0].toLowerCase();
export const isSystemHeading = (l) => SYSTEM_HEADING.has(baseLang(l));
export const isRtl = (l) => RTL.has(baseLang(l));
export const isCjk = (l) => CJK.has(baseLang(l));

/** Size sets. dir = folder under <locale>/. Final pixels = css * 3. */
export const SIZES = {
  '6.9': { dir: 'iphone-6.9', w: 440, h: 956, px: [1320, 2868], note: 'Dynamic Island (large) 1320x2868' },
  '6.3': { dir: 'iphone-6.3', w: 402, h: 874, px: [1206, 2622], note: 'Dynamic Island (medium) 1206x2622' },
};

/** Which custom product page(s) a slot belongs to (from store/cpp/*.json). */
export function cppPages() {
  const dir = path.join(ROOT, 'store/cpp');
  return fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => {
    const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    return { id: j.id, slots: j.screenshots, promo: Object.keys(j.promotional_text ?? {}) };
  });
}

export function readCaptions(appLocale) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, 'store/screenshots/captions', `${appLocale}.json`), 'utf8'));
}

/** Decimal separator the app's number syntax uses for a locale (parsed from src/engine/numberSyntax.ts). */
export function decimalFor(appLocale) {
  const src = fs.readFileSync(path.join(ROOT, 'src/engine/numberSyntax.ts'), 'utf8');
  const rows = {};
  for (const m of src.matchAll(/^\s*'([a-z-]+)': \['(.)',/gm)) rows[m[1]] = m[2];
  const tag = appLocale.toLowerCase();
  return rows[tag] ?? rows[tag.split('-')[0]] ?? '.';
}

export function readLocaleJson(appLocale) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, 'src/i18n/locales', `${appLocale}.json`), 'utf8'));
}
