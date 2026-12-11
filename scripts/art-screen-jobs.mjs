// Writes the job list for the app screens that go on the phones in store/screenshots-art,
// one set per language, for scripts/shoot-screens.js.
//
//   node scripts/art-screen-jobs.mjs <jobs.json> [lang ...]        (default: the nine store languages)
//   node scripts/shoot-screens.js <export-dir> <jobs.json> --out store/screenshots-art/screens
//   python3 scripts/make-art-shots.py                              (puts them on the pictures)
import { writeFileSync } from 'node:fs';
import { decimalFor } from './shots-config.mjs';

const [file, ...langs] = process.argv.slice(2);
if (!file) { console.error('usage: node scripts/art-screen-jobs.mjs <jobs.json> [lang ...]'); process.exit(2); }
const locs = langs.length ? langs : ['de', 'fr', 'es', 'es-MX', 'pt-BR', 'it', 'ja', 'ko', 'zh-Hans'];
const jobs = [];
for (const l of locs) {
  const dec = decimalFor(l);
  const base = `lang=${l}&pro=0&space=everyday&assist=0`;
  const name = (scene) => `${l}/${scene}`;
  jobs.push({ name: name('sofa'), vh: 880, url: `/calculator?${base}&expr=${encodeURIComponent('1÷4 + 3÷8')}` });
  jobs.push({ name: name('kitchen'), url: `/cooking?${base}&from=4&to=6` });
  jobs.push({ name: name('cafe'), url: `/money?${base}&mode=split&bill=${encodeURIComponent('86.40'.replace('.', dec))}&tip=18&people=3` });
  jobs.push({ name: name('workshop'), url: `/build?${base}&a=${encodeURIComponent('3 5/16')}&b=${encodeURIComponent('1 7/8')}&op=%2B&round=16` });
  jobs.push({ name: name('homework'), url: `/school?${base}&a=1%2F2&b=1%2F3&op=%2B` });
  jobs.push({ name: name('study'), url: `/discrete?${base.replace('pro=0', 'pro=1')}&ex=0` });
}
writeFileSync(file, JSON.stringify(jobs, null, 1));
console.log(`${jobs.length} jobs for ${locs.length} languages -> ${file}`);
