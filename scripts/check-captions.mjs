#!/usr/bin/env node
// Validates store/screenshots/captions/<in-app-locale>.json (plain Node, no packages).
//  - one file per locale in src/i18n/locales (so none missing, none extra)
//  - exactly the caption keys of shots-config.mjs, non-empty strings, no template leftovers / prices / "free"
//  - headlines are two lines; per line / sub line / sticker length limits, half as long for ja / ko / zh (docs: store/screenshots/PLAN.md rule 6)
//  - the Pro line contains "calcCalc Pro" (Guideline 2.3.2)
//  - captions/README.md carries the MACHINE-TRANSLATED, UNREVIEWED notice
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, ALL_CAPTION_KEYS, PRO_KEY, isCjk } from './shots-config.mjs';

const dir = path.join(ROOT, 'store/screenshots/captions');
const locales = fs.readdirSync(path.join(ROOT, 'src/i18n/locales')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();
const seg = new Intl.Segmenter('en', { granularity: 'grapheme' });
const len = (s) => [...seg.segment(s)].length;
const errors = [];
const err = (m) => errors.push(m);

for (const l of locales) {
  const f = path.join(dir, `${l}.json`);
  if (!fs.existsSync(f)) { err(`${l}: captions/${l}.json missing`); continue; }
  let j;
  try { j = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { err(`${l}: invalid JSON (${e.message})`); continue; }
  for (const k of ALL_CAPTION_KEYS) if (!(k in j)) err(`${l}: missing key ${k}`);
  for (const k of Object.keys(j)) if (!ALL_CAPTION_KEYS.includes(k)) err(`${l}: unexpected key ${k}`);
  const cjk = isCjk(l);
  for (const [k, v] of Object.entries(j)) {
    if (typeof v !== 'string' || !v.trim()) { err(`${l}: ${k} empty`); continue; }
    if (/undefined|\{\{|<[a-z]|TODO|PLACEHOLDER/i.test(v)) err(`${l}: ${k} has template leftovers`);
    if (/[$€£¥]|\b(free|gratis)\b/i.test(v)) err(`${l}: ${k} mentions a price or "free" (PLAN rule 4)`);
    const lines = v.split('\n');
    if (k.endsWith('.caption') && lines.length !== 2) err(`${l}: ${k} must be two lines`);
    if (!k.endsWith('.caption') && lines.length !== 1) err(`${l}: ${k} must be one line`);
    const max = k.endsWith('.caption') ? (cjk ? 12 : 24) : k.endsWith('.sticker') ? (cjk ? 12 : 26) : (cjk ? 24 : 48);
    for (const line of lines) {
      if (line !== line.trim() || !line) err(`${l}: ${k} has an empty line or leading/trailing space`);
      if (len(line) > max) err(`${l}: ${k} is ${len(line)} graphemes (max ${max}): ${line}`);
    }
  }
  if (j[PRO_KEY] && !j[PRO_KEY].includes('calcCalc Pro')) err(`${l}: ${PRO_KEY} must name "calcCalc Pro"`);
}
for (const f of fs.readdirSync(dir)) if (f.endsWith('.json') && !locales.includes(f.slice(0, -5))) err(`captions/${f}: no matching in-app locale`);
const readme = fs.existsSync(path.join(dir, 'README.md')) ? fs.readFileSync(path.join(dir, 'README.md'), 'utf8') : '';
if (!/MACHINE-TRANSLATED, UNREVIEWED/.test(readme)) err('captions/README.md missing the "MACHINE-TRANSLATED, UNREVIEWED" notice');

if (errors.length) { console.error(errors.join('\n')); console.error(`\n${errors.length} problem(s)`); process.exit(1); }
console.log(`captions OK: ${locales.length} locales x ${ALL_CAPTION_KEYS.length} keys`);
