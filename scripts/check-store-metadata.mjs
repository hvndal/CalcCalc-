// Validates store/metadata/<locale>/* and store/cpp/*.json against App Store Connect limits.
// Run: node scripts/check-store-metadata.mjs        (plain Node >= 18, no npm packages)
// Exit code 1 on any error. Warnings (non-fatal) are printed with "warn".
//
// Limits come from Apple's pages (see docs/STORE_UPLOAD.md for URLs + fetch dates):
//   name 2-30, subtitle <= 30, promotional text <= 170, description <= 4000,
//   keywords <= 100 BYTES (UTF-8), each keyword > 2 chars, what's new <= 4000.
// Conventions (NOT stated on Apple's pages, but standard ASO practice): comma separator with no
//   spaces, no duplicates, no words from name/subtitle in keywords, no "free"/prices/trademarks.
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const META = join(ROOT, 'store', 'metadata');
const CPP = join(ROOT, 'store', 'cpp');

// All 50 shortcodes from Apple's "Managing metadata in your app by using locale shortcodes".
export const APPLE_LOCALES = [
  'ar-SA', 'bn-BD', 'ca', 'zh-Hans', 'zh-Hant', 'hr', 'cs', 'da', 'nl-NL', 'en-AU', 'en-CA', 'en-GB', 'en-US',
  'fi', 'fr-FR', 'fr-CA', 'de-DE', 'el', 'gu-IN', 'he', 'hi', 'hu', 'id', 'it', 'ja', 'kn-IN', 'ko', 'ms',
  'ml-IN', 'mr-IN', 'no', 'or-IN', 'pl', 'pt-BR', 'pt-PT', 'pa-IN', 'ro', 'ru', 'sk', 'sl-SI', 'es-MX', 'es-ES',
  'sv', 'ta-IN', 'te-IN', 'th', 'tr', 'uk', 'ur-PK', 'vi',
];
const CPP_LOCALES = ['en-US', 'en-GB', 'de-DE', 'fr-FR', 'es-ES', 'es-MX', 'pt-BR', 'it', 'ja', 'ko', 'zh-Hans', 'ru'];
const EULA = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';

const FILES = ['name', 'subtitle', 'promotional_text', 'description', 'keywords', 'whats_new'];
const LIMITS = { name: [2, 30], subtitle: [1, 30], promotional_text: [1, 170], description: [10, 4000], whats_new: [1, 4000] };

// "free" in the languages we ship (Latin words matched as prefixes after a non-letter; others as substrings).
const FREE_LATIN = [
  'free', 'gratis', 'gratuit', 'gratuito', 'gratuita', 'gratuite', 'gratuït', 'grátis', 'kostenlos', 'kostenfrei', 'ücretsiz',
  'bezpłatn', 'darmow', 'zdarma', 'zadarmo', 'besplatn', 'brezplačn', 'ilmais', 'ingyen', 'percuma', 'miễn phí', 'bedava',
  'fără plată', 'gratuită', 'gratuiti', 'tasuta', 'doğmaz', 'kostnadsfri', 'kostenloos', 'gratis',
];
const FREE_OTHER = [
  'бесплатн', 'безкоштовн', 'безплатн', 'δωρεάν', 'חינם', 'مجان', 'مجاني', 'ฟรี', '無料', '免费', '免費', '무료',
  'मुफ़्त', 'मुफ्त', 'নিঃখরচ', 'বিনামূল্যে', 'বিনা মূল্যে', 'મફત', 'ಉಚಿತ', 'സൗജന്യ', 'मोफत', 'ମାଗଣା', 'ਮੁਫ਼ਤ', 'ਮੁਫਤ',
  'இலவச', 'ఉచిత', 'مفت',
];
const PRICE = /[$€£¥₩₹₽₺₫฿₪﷼₴]|\b(USD|EUR|GBP|JPY|CAD|AUD|BRL|MXN|INR|KRW|RUB|CNY|TRY)\b|\bUS\$/u;
const TRADEMARKS = ['apple', 'iphone', 'ipad', 'google', 'android', 'excel', 'photomath', 'microsoft', 'siri', 'casio', 'texas instruments', 'wolfram', 'desmos', 'geogebra'];
const CATEGORY_WORDS = ['utilities', 'education', 'utility'];

let errors = 0;
let warnings = 0;
const err = (loc, msg) => { errors++; console.error(`ERROR ${loc}: ${msg}`); };
const warn = (loc, msg) => { warnings++; console.warn(`warn  ${loc}: ${msg}`); };

const seg = (s) => Array.from(new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(s)).length;
const read = (p) => readFileSync(p, 'utf8').replace(/\r?\n$/, '');
const stem = (w) => (/^[a-z]{5,}s$/.test(w) ? w.slice(0, -1) : w);
const norm = (s) => s.normalize('NFKC').toLocaleLowerCase();
const isSpaceless = (s) => /[぀-ヿ㐀-鿿฀-๿가-힯]/u.test(s);

function words(locale, s) {
  const out = [];
  const sg = new Intl.Segmenter(locale === 'no' ? 'nb' : locale, { granularity: 'word' });
  for (const x of sg.segment(norm(s))) if (x.isWordLike) out.push(stem(x.segment));
  return out;
}

function hasFree(text) {
  const t = norm(text);
  for (const w of FREE_LATIN) if (new RegExp(`(?<![\\p{L}\\p{N}])${w}`, 'iu').test(t)) return w;
  for (const w of FREE_OTHER) if (t.includes(w)) return w;
  return null;
}

function checkTexts(loc, fields) {
  for (const [k, v] of Object.entries(fields)) {
    if (/<\/?[a-z][^>]*>/i.test(v)) err(loc, `${k}: HTML tags are not supported`);
    if (PRICE.test(v)) err(loc, `${k}: contains a price/currency symbol`);
    const f = hasFree(v);
    if (f) err(loc, `${k}: contains "free"-type word (${f})`);
    if (/�/.test(v)) err(loc, `${k}: contains replacement character`);
    if (v !== v.trim()) err(loc, `${k}: leading/trailing whitespace`);
  }
}

function checkLocale(locale) {
  const dir = join(META, locale);
  const loc = locale;
  const f = {};
  for (const name of FILES) {
    const p = join(dir, `${name}.txt`);
    if (!existsSync(p)) { err(loc, `missing ${name}.txt`); continue; }
    f[name] = read(p);
    if (!f[name].trim()) err(loc, `${name}.txt is empty`);
  }
  if (f.name === undefined || f.subtitle === undefined || f.keywords === undefined || f.description === undefined) return;

  for (const [k, [lo, hi]] of Object.entries(LIMITS)) {
    if (f[k] === undefined) continue;
    const n = seg(f[k]);
    if (n < lo) err(loc, `${k}: ${n} < min ${lo}`);
    if (n > hi) err(loc, `${k}: ${n} graphemes > ${hi}`);
  }
  for (const k of ['name', 'subtitle', 'promotional_text', 'keywords']) {
    if (f[k] !== undefined && /\n/.test(f[k])) err(loc, `${k}: must be a single line`);
  }
  if (f.name.toLocaleLowerCase().includes('calccalc') === false) warn(loc, 'name does not contain the brand "calcCalc"');
  if (f.name.length - [...f.name].length) { /* astral chars ok */ }

  // keywords
  const bytes = Buffer.byteLength(f.keywords, 'utf8');
  if (bytes > 100) err(loc, `keywords: ${bytes} bytes > 100`);
  if (/,\s|\s,/.test(f.keywords)) err(loc, 'keywords: spaces around commas');
  if (f.keywords.startsWith(',') || f.keywords.endsWith(',') || /,,/.test(f.keywords)) err(loc, 'keywords: empty entry / stray comma');
  const kws = f.keywords.split(',');
  const seen = new Set();
  const nameWords = new Set([...words(locale, f.name), ...words(locale, f.subtitle)]);
  const nameStr = norm(f.name + ' ' + f.subtitle);
  for (const kw of kws) {
    if (seg(kw) < 3) err(loc, `keyword "${kw}" is not longer than 2 characters`);
    const key = norm(kw);
    if (seen.has(key)) err(loc, `duplicate keyword "${kw}"`);
    seen.add(key);
    if (TRADEMARKS.includes(key)) err(loc, `keyword "${kw}" is a trademark/other-app name`);
    if (CATEGORY_WORDS.includes(key)) err(loc, `keyword "${kw}" repeats a category name`);
    for (const w of words(locale, kw)) {
      if (nameWords.has(w)) err(loc, `keyword "${kw}" repeats name/subtitle word "${w}"`);
    }
    if (isSpaceless(kw)) {
      // CJK/Thai: also catch substrings of >= 2 chars of the name/subtitle words inside a keyword.
      for (const w of nameWords) if (isSpaceless(w) && [...w].length >= 2 && key.includes(w)) err(loc, `keyword "${kw}" contains name/subtitle word "${w}"`);
    }
  }
  // the same word twice across different keywords wastes bytes
  const wseen = new Map();
  for (const kw of kws) for (const w of words(locale, kw)) {
    if (isSpaceless(kw)) continue;
    if (wseen.has(w) && wseen.get(w) !== kw) warn(loc, `word "${w}" appears in keywords "${wseen.get(w)}" and "${kw}"`);
    wseen.set(w, kw);
  }

  checkTexts(loc, f);
  if (!f.description.includes(EULA)) err(loc, 'description must include the Terms of Use (standard EULA) link');
  if (!/calcCalc/.test(f.description)) warn(loc, 'description never mentions calcCalc');
  return { bytes };
}

// ---- main ----
if (!existsSync(META)) { console.error(`missing ${META}`); process.exit(1); }
const dirs = readdirSync(META).filter((d) => statSync(join(META, d)).isDirectory());
for (const l of APPLE_LOCALES) if (!dirs.includes(l)) err(l, 'locale folder missing');
for (const d of dirs) if (!APPLE_LOCALES.includes(d)) err(d, 'not an App Store Connect locale shortcode');
const stats = [];
for (const l of APPLE_LOCALES.filter((x) => dirs.includes(x))) {
  const r = checkLocale(l);
  if (r) stats.push([l, r.bytes]);
}

// ---- custom product pages ----
let cppCount = 0;
if (existsSync(CPP)) {
  const en = existsSync(join(META, 'en-US', 'keywords.txt')) ? read(join(META, 'en-US', 'keywords.txt')).split(',') : [];
  const used = new Map();
  for (const file of readdirSync(CPP).filter((x) => x.endsWith('.json'))) {
    cppCount++;
    const loc = `cpp/${file}`;
    let j;
    try { j = JSON.parse(readFileSync(join(CPP, file), 'utf8')); } catch (e) { err(loc, `invalid JSON: ${e.message}`); continue; }
    for (const k of ['id', 'reference_name', 'deep_link', 'screenshots', 'audience', 'search_ads_theme', 'organic_keywords_en-US', 'promotional_text']) if (!(k in j)) err(loc, `missing field ${k}`);
    if (j.reference_name && seg(j.reference_name) > 35) err(loc, `reference_name > 35 chars (Apple states no limit; we keep <= 35)`);
    if (j.deep_link && !/^calccalc:\/\/[a-z]+(\?.*)?$/.test(j.deep_link)) err(loc, `deep_link "${j.deep_link}" is not calccalc://<route>`);
    const promo = j.promotional_text ?? {};
    for (const l of CPP_LOCALES) if (!promo[l]) err(loc, `promotional_text missing locale ${l}`);
    for (const [l, t] of Object.entries(promo)) {
      if (!APPLE_LOCALES.includes(l)) err(loc, `promotional_text locale ${l} is not an Apple shortcode`);
      if (seg(t) > 170) err(loc, `promotional_text[${l}] ${seg(t)} > 170`);
      checkTexts(`${loc}[${l}]`, { promotional_text: t });
    }
    for (const kw of j['organic_keywords_en-US'] ?? []) {
      if (!en.includes(kw)) err(loc, `organic keyword "${kw}" is not in en-US keywords.txt (Apple only lets a page use keywords from the approved version)`);
      if (used.has(kw)) err(loc, `organic keyword "${kw}" also used by page ${used.get(kw)} (must be unique to one page)`);
      used.set(kw, j.id);
    }
    if (Array.isArray(j.screenshots) && j.screenshots.length > 10) err(loc, 'more than 10 screenshots');
  }
  if (cppCount > 70) err('cpp', 'more than 70 custom product pages');
}

console.log(`\nlocales checked: ${stats.length}/${APPLE_LOCALES.length}   custom product pages: ${cppCount}`);
const tight = stats.filter(([, b]) => b >= 96).map(([l, b]) => `${l}:${b}`);
if (tight.length) console.log(`keyword bytes >= 96: ${tight.join(' ')}`);
console.log(`errors: ${errors}   warnings: ${warnings}`);
process.exit(errors ? 1 : 0);
