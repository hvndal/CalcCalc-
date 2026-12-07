#!/usr/bin/env node
// Verifies store/screenshots against manifest.json: files exist, are PNG, have the right
// dimensions, carry NO alpha channel, match sha256, and per-locale counts/orders are right.
// Plain Node 18+, no dependencies. Exit code 1 on any error.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const manifestPath = path.join(ROOT, 'store/screenshots/manifest.json');
const errors = [];
const err = (m) => errors.push(m);

if (!fs.existsSync(manifestPath)) {
  console.error('missing store/screenshots/manifest.json (run: node scripts/make-store-shots.mjs)');
  process.exit(1);
}
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const DIMS = { '6.9': [1320, 2868], '6.3': [1206, 2622] };
const FULL = new Set(['en-US', 'en-GB', 'de-DE', 'fr-FR', 'es-ES', 'es-MX', 'pt-BR', 'it', 'ja', 'ko', 'zh-Hans', 'ru']);

/** Reads the IHDR colour type of a PNG: 4 and 6 carry alpha; 3 may carry a tRNS chunk. */
function pngInfo(buf) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (buf.length < 33 || !buf.subarray(0, 8).equals(sig)) return null;
  const width = buf.readUInt32BE(16), height = buf.readUInt32BE(20), colorType = buf[25];
  let hasTrns = false;
  let p = 8;
  while (p + 8 <= buf.length) {
    const len = buf.readUInt32BE(p), type = buf.toString('ascii', p + 4, p + 8);
    if (type === 'tRNS') hasTrns = true;
    if (type === 'IDAT' || type === 'IEND') break;
    p += 12 + len;
  }
  return { width, height, colorType, alpha: colorType === 4 || colorType === 6 || hasTrns };
}

const seen = new Set();
const perLocale = new Map(); // asc -> size -> default-page slot ids
for (const r of manifest) {
  const f = path.join(ROOT, r.file);
  if (!fs.existsSync(f)) { err(`${r.file}: missing`); continue; }
  const buf = fs.readFileSync(f);
  const info = pngInfo(buf);
  if (!info) { err(`${r.file}: not a PNG`); continue; }
  const [w, h] = DIMS[r.size] ?? [0, 0];
  if (info.width !== w || info.height !== h) err(`${r.file}: ${info.width}x${info.height}, expected ${w}x${h}`);
  if (info.alpha) err(`${r.file}: has an alpha channel / transparency`);
  const sha = crypto.createHash('sha256').update(buf).digest('hex');
  if (sha !== r.sha256) err(`${r.file}: sha256 differs from manifest (re-run the manifest build)`);
  if (!seen.has(r.file)) {
    seen.add(r.file);
    if (path.basename(r.file) !== `${r.slot_id}.png`) err(`${r.file}: file name is not <slot_id>.png`);
    if (!r.file.includes(`/${r.asc_locale}/`)) err(`${r.file}: not inside the ${r.asc_locale} folder`);
  }
  if (r.page === 'default') {
    const m = perLocale.get(r.asc_locale) ?? new Map();
    const l = m.get(r.size) ?? [];
    l.push(r);
    m.set(r.size, l);
    perLocale.set(r.asc_locale, m);
  }
}

for (const [asc, m] of perLocale) {
  for (const [size, rows] of m) {
    const orders = rows.map((r) => r.order).sort((a, b) => a - b);
    const want = FULL.has(asc) ? 7 : 7; // default page is always slots 1-7
    if (rows.length !== want) err(`${asc} ${size}: ${rows.length} default-page images, expected ${want}`);
    orders.forEach((o, i) => { if (o !== i + 1) err(`${asc} ${size}: default-page order is not 1..${want}`); });
  }
}

// Files on disk that the manifest does not know about (stale renders).
const base = path.join(ROOT, 'store/screenshots');
for (const d of fs.readdirSync(base, { withFileTypes: true })) {
  if (!d.isDirectory() || d.name === 'captions') continue;
  const sub = path.join(base, d.name);
  for (const s of fs.readdirSync(sub, { withFileTypes: true })) {
    if (!s.isDirectory()) continue;
    for (const f of fs.readdirSync(path.join(sub, s.name))) {
      const rel = `store/screenshots/${d.name}/${s.name}/${f}`;
      if (f.endsWith('.png') && !seen.has(rel)) err(`${rel}: on disk but not in manifest.json`);
    }
  }
}

const bytes = [...seen].reduce((n, f) => n + fs.statSync(path.join(ROOT, f)).size, 0);
if (errors.length) {
  console.error(errors.join('\n'));
  console.error(`\ncheck-store-shots: ${errors.length} problem(s)`);
  process.exit(1);
}
console.log(`check-store-shots OK: ${perLocale.size} locales, ${seen.size} files, ${manifest.length} placements, ${(bytes / 1048576).toFixed(1)} MB`);
