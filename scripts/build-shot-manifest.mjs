#!/usr/bin/env node
// Rebuilds store/screenshots/manifest.json from the PNGs on disk (one row per UPLOAD PLACEMENT:
// a file that is used on the default page and on 4 custom pages appears 5 times, same sha256).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { ROOT, SLOTS, ASC, SIZES, EXTRA_ASC, DEFAULT_SLOTS, captionKey, readCaptions, cppPages } from './shots-config.mjs';

const { PNG } = createRequire(ROOT + '/')('pngjs');
const base = path.join(ROOT, 'store/screenshots');
const appOf = Object.fromEntries(Object.entries(ASC).filter(([, v]) => v).map(([k, v]) => [v, k]));
const cpps = cppPages();
const rows = [];
for (const [sk, S] of Object.entries(SIZES)) {
  for (const asc of Object.keys(appOf).sort()) {
    const loc = appOf[asc];
    const dir = path.join(base, asc, S.dir);
    if (!fs.existsSync(dir)) continue;
    const caps = readCaptions(loc);
    const info = (slot) => {
      const f = path.join(dir, `${slot.id}.png`);
      if (!fs.existsSync(f)) return null;
      const buf = fs.readFileSync(f);
      const png = PNG.sync.read(buf); // throws on corrupt
      const hdr = buf.readUInt8(25); // IHDR colour type: 2 = RGB, 6 = RGBA
      return { file: path.relative(ROOT, f), width: png.width, height: png.height, colorType: hdr, bytes: buf.length, sha256: crypto.createHash('sha256').update(buf).digest('hex') };
    };
    const push = (slot, page, order) => {
      const i = info(slot);
      if (!i) return;
      rows.push({ asc_locale: asc, in_app_locale: loc, size: sk, size_folder: S.dir, page, order, slot_id: slot.id,
        file: i.file, width: i.width, height: i.height, has_alpha: i.colorType === 4 || i.colorType === 6, bytes: i.bytes,
        caption: caps[captionKey(slot)], pro_note: slot.pro ? caps['shot.lab.pro'] : undefined, sha256: i.sha256 });
    };
    // default page: the carousel frames in order
    for (const [n, id] of DEFAULT_SLOTS.entries()) push(SLOTS.find((s) => s.id === id), 'default', n + 1);
    // custom product pages: only locales that have CPP promo copy for the page
    for (const c of cpps) {
      if (!c.promo.includes(asc)) continue;
      c.slots.forEach((id, n) => push(SLOTS.find((s) => s.id === id), `cpp:${c.id}`, n + 1));
    }
  }
}
fs.writeFileSync(path.join(base, 'manifest.json'), JSON.stringify(rows, null, 1) + '\n');
const files = new Set(rows.map((r) => r.file));
const mb = [...files].reduce((a, f) => a + fs.statSync(path.join(ROOT, f)).size, 0) / 1e6;
console.log(`manifest: ${rows.length} placements, ${files.size} files, ${mb.toFixed(1)} MB`);
