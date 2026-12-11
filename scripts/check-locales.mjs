#!/usr/bin/env node
// Validates src/i18n/locales/*.json against en.json: same keys (plural suffixes may vary per CLDR),
// same {{placeholders}}, no empty values, every plural form the language needs. Usage: node scripts/check-locales.mjs [lang ...]
import { readdirSync, readFileSync } from 'node:fs';
const dir = new URL('../src/i18n/locales/', import.meta.url);
const flat = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? flat(v, `${p}${k}.`) : [[`${p}${k}`, v]]));
const PLURAL = /_(zero|one|two|few|many|other)$/;
const base = (k) => k.replace(PLURAL, '');
const ph = (s) => [...String(s).matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]).sort().join(',');
const en = Object.fromEntries(flat(JSON.parse(readFileSync(new URL('en.json', dir), 'utf8'))));
const enBases = new Map();
for (const [k, v] of Object.entries(en)) enBases.set(base(k), [...(enBases.get(base(k)) ?? []), [k, v]]);
const want = process.argv.slice(2);
const files = readdirSync(dir).filter((f) => f.endsWith('.json') && f !== 'en.json' && (!want.length || want.includes(f.replace('.json', ''))));
let bad = 0;
for (const f of files) {
  const errs = [];
  let data;
  try { data = Object.fromEntries(flat(JSON.parse(readFileSync(new URL(f, dir), 'utf8')))); } catch (e) { console.log(`${f}: invalid JSON ${e.message}`); bad++; continue; }
  const got = new Map();
  for (const [k, v] of Object.entries(data)) got.set(base(k), [...(got.get(base(k)) ?? []), [k, v]]);
  for (const b of enBases.keys()) if (!got.has(b)) errs.push(`missing ${b}`);
  for (const b of got.keys()) if (!enBases.has(b)) errs.push(`extra ${b}`);
  const enPh = (b) => [...new Set(enBases.get(b).map(([, v]) => ph(v)).join(',').split(',').filter(Boolean))].sort().join(',');
  for (const [k, v] of Object.entries(data)) {
    if (typeof v !== 'string' || !v.trim()) errs.push(`empty ${k}`);
    else if (enBases.has(base(k))) {
      const a = [...new Set(ph(v).split(',').filter(Boolean))].sort().join(','), b = enPh(base(k)); // a placeholder may be used twice
      // plural forms may drop {{count}} (e.g. "one" -> "1 item" -> "a item"), everything else must match
      if (a !== b && !(PLURAL.test(k) && a.split(',').filter(Boolean).every((x) => b.split(',').includes(x)))) errs.push(`placeholder mismatch ${k}: "${a}" vs "${b}"`);
    }
  }
  // every counted phrase needs each form the language has, or i18next falls back to English for that count
  const cats = new Intl.PluralRules(f.replace('.json', '')).resolvedOptions().pluralCategories;
  for (const [b, forms] of enBases) {
    if (!forms.some(([k]) => PLURAL.test(k)) || !got.has(b)) continue;
    const have = got.get(b).map(([k]) => k.slice(b.length + 1));
    for (const c of cats) if (!have.includes(c)) errs.push(`plural form missing ${b}_${c}`);
  }
  const same = [...got.keys()].filter((b) => got.get(b).every(([, v]) => en[got.get(b)[0][0]] === v || enBases.get(b)?.some(([, ev]) => ev === v))).length;
  if (errs.length) { bad++; console.log(`${f}: ${errs.length} problem(s)\n  ${errs.slice(0, 12).join('\n  ')}`); }
  else console.log(`${f}: ok (${same}/${got.size} identical to English)`);
}
if (!files.length) console.log('no locale files besides en.json');
process.exit(bad ? 1 : 0);
