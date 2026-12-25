#!/usr/bin/env node
// Renders store-sized App Store screenshots from the REAL web build of the app.
//
//   node scripts/make-store-shots.mjs [--locales en,de,ja | --asc en-US,de-DE | all] [--slots 01,02 | all|default|extra]
//        [--out store/screenshots] [--sizes 6.9[,6.3]] [--dist <exported web dir>] [--workers 4] [--no-optimize]
//
// 1. builds the web bundle with EXPO_PUBLIC_SHOT=1 (unless --dist is given), 2. serves it as a SPA,
// 3. per locale+slot opens the real route with fixture query params (src/shot/params.ts), screenshots it,
// 4. composes the store image (status bar, caption band, bordered card) at exactly 1320x2868 (or 1206x2622),
// 5. writes RGB PNGs (no alpha) to <out>/<asc-locale>/<size-dir>/<slot-id>.png and rebuilds manifest.json.
// Playwright is loaded from the global tool dir if it is not installed locally.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { createRequire } from 'node:module';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  ROOT, SLOTS, DEFAULT_SLOTS, ASC, APP_LOCALES, EXTRA_ASC, SIZES, BAND, PRO_KEY, captionKey, readCaptions,
  decimalFor, readLocaleJson, isRtl, isSystemHeading, isCjk, baseLang,
} from './shots-config.mjs';

function arg(name, def) {
  const i = process.argv.indexOf(`--${name}`);
  if (i < 0) return def;
  const v = process.argv[i + 1];
  return v === undefined || v.startsWith('--') ? true : v;
}
const has = (n) => process.argv.includes(`--${n}`);

function loadPlaywright() {
  const tries = [ROOT + '/', '/opt/node-tools/', '/usr/lib/node_modules/', '/usr/local/lib/node_modules/'];
  for (const t of tries) {
    try { return createRequire(t)('playwright'); } catch { /* next */ }
  }
  throw new Error('playwright not found (npm i -D playwright, or set NODE_PATH)');
}
const { chromium } = loadPlaywright();
if (!process.env.PLAYWRIGHT_BROWSERS_PATH && fs.existsSync('/opt/pw-browsers')) process.env.PLAYWRIGHT_BROWSERS_PATH = '/opt/pw-browsers';

// ---------- selection ----------
const out = path.resolve(ROOT, arg('out', 'store/screenshots'));
const sizeKeys = String(arg('sizes', '6.9')).split(',');
for (const s of sizeKeys) if (!SIZES[s]) throw new Error(`unknown size ${s}`);
const slotArg = String(arg('slots', 'all'));
const ascToApp = Object.fromEntries(Object.entries(ASC).filter(([, v]) => v).map(([k, v]) => [v, k]));
let appLocales;
if (arg('asc')) appLocales = String(arg('asc')).split(',').map((a) => ascToApp[a] ?? (() => { throw new Error(`unknown ASC locale ${a}`); })());
else {
  const l = String(arg('locales', 'all'));
  appLocales = l === 'all' ? APP_LOCALES.filter((x) => ASC[x]) : l.split(',');
}
for (const l of appLocales) if (!(l in ASC)) throw new Error(`unknown in-app locale ${l}`);
function slotsFor(asc) {
  let list;
  if (slotArg === 'all') list = SLOTS.filter((s) => s.page === 'default' || EXTRA_ASC.includes(asc));
  else if (slotArg === 'default') list = SLOTS.filter((s) => s.page === 'default');
  else if (slotArg === 'extra') list = SLOTS.filter((s) => s.page === 'extra');
  else list = slotArg.split(',').map((p) => SLOTS.find((s) => s.id === p || s.id.startsWith(p.padStart(2, '0') + '-')) ?? (() => { throw new Error(`unknown slot ${p}`); })());
  return list;
}

// ---------- build + serve ----------
let dist = arg('dist', null);
if (!dist) {
  dist = fs.mkdtempSync(path.join(os.tmpdir(), 'calccalc-shot-export-'));
  console.log('building web bundle (EXPO_PUBLIC_SHOT=1) ->', dist);
  const r = spawnSync('npx', ['expo', 'export', '-p', 'web', '--output-dir', dist], {
    cwd: ROOT, stdio: 'inherit', env: { ...process.env, EXPO_PUBLIC_SHOT: '1', CI: '1' },
  });
  if (r.status !== 0) throw new Error('expo export failed');
}
dist = path.resolve(dist);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.ttf': 'font/ttf', '.wasm': 'application/wasm', '.ico': 'image/x-icon', '.svg': 'image/svg+xml' };
const server = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  let f = path.join(dist, u);
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(dist, 'index.html');
  r.setHeader('content-type', MIME[path.extname(f)] || 'application/octet-stream');
  fs.createReadStream(f).pipe(r);
}).listen(0);
const port = server.address().port;

// ---------- composer page ----------
const pixelFont = fs.readFileSync(path.join(ROOT, 'assets/fonts/PixelifySans_400Regular.ttf')).toString('base64');
const COMPOSE_HTML = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:'PixelifyBold';src:url(data:font/ttf;base64,${pixelFont}) format('truetype');font-weight:700}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:#F9F8F4;overflow:hidden}
#stage{position:relative;width:440px;background:#F9F8F4;overflow:hidden;transform-origin:0 0}
#status{position:absolute;left:0;right:0;top:0;height:50px;color:#1C1B1A}
#time{position:absolute;left:36px;top:14px;font:700 17px/22px -apple-system,'Inter','DejaVu Sans',sans-serif;letter-spacing:.2px}
#icons{position:absolute;right:30px;top:17px;display:flex;gap:6px;align-items:center}
#band{position:absolute;left:16px;width:408px;top:56px;height:150px;border:2px solid #1C1B1A;box-shadow:5px 5px 0 #1C1B1A;padding:14px 18px;display:flex;flex-direction:column;justify-content:center;gap:8px}
#cap{color:#1C1B1A;font-weight:700;letter-spacing:0;overflow-wrap:anywhere;word-break:normal;text-wrap:balance}
#cap.ko{word-break:keep-all}
#cap.pix{font-family:'PixelifyBold',monospace}
#cap.sys{font-family:-apple-system,'Inter','DejaVu Sans',sans-serif}
#pro{align-self:flex-start;display:none;border:1.5px solid #1C1B1A;border-radius:999px;background:#C9D1FA;padding:2px 12px;color:#1C1B1A;font:700 14px/20px -apple-system,'Inter','DejaVu Sans',sans-serif;box-shadow:2px 2px 0 #1C1B1A}
#card{position:absolute;left:16px;width:408px;top:226px;border:2px solid #1C1B1A;border-bottom:0;box-shadow:5px 0 0 #1C1B1A;background:#F9F8F4;overflow:hidden}
#card img{display:block;width:404px}
</style></head><body><div id="stage">
<div id="status"><div id="time">9:41</div><div id="icons">
<svg width="18" height="12" viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1" fill="#1C1B1A"/><rect x="5" y="5.5" width="3" height="6.5" rx="1" fill="#1C1B1A"/><rect x="10" y="3" width="3" height="9" rx="1" fill="#1C1B1A"/><rect x="15" y="0" width="3" height="12" rx="1" fill="#1C1B1A"/></svg>
<svg width="17" height="12" viewBox="0 0 17 12"><path d="M8.5 2.3c2.3 0 4.4.9 6 2.4l1-1.1C13.6 1.8 11.2.7 8.5.7S3.400 1.800 1.500 3.600l1 1.100c1.600-1.500 3.700-2.400 6-2.400z" fill="#1C1B1A"/><path d="M8.5 6c1.300 0 2.500.5 3.400 1.300l1-1.100C11.800 5.200 10.200 4.500 8.500 4.500S5.200 5.200 4.100 6.200l1 1.100C6 6.500 7.200 6 8.500 6z" fill="#1C1B1A"/><circle cx="8.5" cy="10" r="1.6" fill="#1C1B1A"/></svg>
<svg width="27" height="13" viewBox="0 0 27 13"><rect x=".5" y=".5" width="22" height="12" rx="3.500" fill="none" stroke="#1C1B1A" opacity=".45"/><rect x="2" y="2" width="19" height="9" rx="2" fill="#1C1B1A"/><path d="M24 4.500v4c.8-.3 1.500-1.100 1.500-2s-.7-1.700-1.500-2z" fill="#1C1B1A" opacity=".5"/></svg>
</div></div>
<div id="band"><div id="cap"></div><div id="pro"></div></div>
<div id="card"><img id="shot"></div>
</div></body></html>`;

const fitScript = `(opts) => {
  const { text, proText, rtl, lang, sys, cjk, band, tall, stageH, k, img } = opts;
  const stage = document.getElementById('stage');
  stage.style.height = stageH + 'px';
  stage.style.transform = 'scale(' + k + ')';
  const bandEl = document.getElementById('band'); bandEl.style.background = band;
  bandEl.style.direction = rtl ? 'rtl' : 'ltr';
  const cap = document.getElementById('cap'); const pro = document.getElementById('pro');
  document.documentElement.lang = lang;
  cap.className = (sys ? 'sys' : 'pix') + (lang.startsWith('ko') ? ' ko' : ''); cap.textContent = text; cap.style.textAlign = rtl ? 'right' : 'left';
  pro.style.display = proText ? 'block' : 'none'; pro.textContent = proText || '';
  pro.style.alignSelf = 'flex-start';
  const lh = tall ? 1.4 : 1.15;
  const avail = bandEl.clientHeight - 28 - (proText ? 28 + 8 : 0);
  const maxLines = 3; const startSize = cjk ? 38 : 34; let size = startSize, ok = false, lines = 0;
  for (; size >= 15; size -= 1) {
    cap.style.fontSize = size + 'px'; cap.style.lineHeight = lh;
    const h = cap.getBoundingClientRect().height / k;
    lines = Math.round(h / (size * lh));
    if (lines <= maxLines && h <= avail + 0.5 && cap.scrollWidth <= cap.clientWidth + 1) { ok = true; break; }
  }
  const card = document.getElementById('card'); card.style.height = (stageH - 226) + 'px';
  const el = document.getElementById('shot');
  return new Promise((res) => { el.onload = () => res({ ok, size, lines }); el.src = img; });
}`;

const fitFn = eval(fitScript);

// ---------- helpers ----------
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Language-neutral checks that the screen shows the intended state (not an error / locked / default state). */
function checks(slot, lines, text, loc, dec) {
  const j = [...lines];
  const has = (s) => j.includes(s);
  const rx = (re) => re.test(text);
  const bad = [];
  const L = loc;
  const fail = (m) => bad.push(m);
  switch (slot.id.slice(0, 2)) {
    case '01': if (!(has('5') && has('8'))) fail('expected 5/8 result'); break;
    case '07': if (!(has('7') && has('8'))) fail('expected 7/8 result'); break;
    case '02': if (!(has('4') && has('6') && j.length > 14)) fail('expected recipe scaled 4 -> 6'); break;
    case '08': if (!(has('4') && has('2') && j.length > 14)) fail('expected recipe scaled 4 -> 2'); break;
    case '03': if (!(has('5') && has('3') && has('16'))) fail('expected 5 3/16'); break;
    case '09': if (!(has('3') && has('16'))) fail('expected 3/16'); break;
    case '04': if (!rx(new RegExp('33' + escRe(dec) + '98'))) fail('expected 33' + dec + '98 per person'); break;
    case '11': if (!(rx(new RegExp('12' + escRe(dec) + '50')) && rx(new RegExp('40' + escRe(dec) + '49')))) fail('expected 12' + dec + '50 / 40' + dec + '49'); break;
    case '05': if (!(has('5') && has('6'))) fail('expected 5/6'); break;
    case '10': if (!(has('7') && has('20'))) fail('expected 7/20'); break;
    case '06': if (!/6x\s*[−-]\s*1\/2/.test(text)) fail('expected derivative 6x - 1/2'); break;
    case '12': if (!new RegExp('1[.' + escRe(dec) + ']41421356').test(text.replace(/[\s]/g, ''))) fail('expected sqrt2 digits'); break;
    case '13': if (!(has('6'))) fail('expected determinant 6'); break;
  }
  if (slot.pro && L.lab?.locked && text.includes(L.lab.locked)) fail('Lab is locked');
  const tkey = { '/cooking': 'cooking', '/build': 'build', '/money': 'money', '/school': 'school', '/lab': 'lab' }[slot.route];
  if (tkey && L[tkey]?.title && !text.includes(L[tkey].title)) fail(`title "${L[tkey].title}" missing (language not applied?)`);
  for (const k of ['badPoly', 'badNumber', 'badMatrix']) if (slot.route === '/lab' && L.lab?.[k] && text.includes(L.lab[k])) fail('lab error shown');
  if (slot.route === '/build' && L.build?.error && text.includes(L.build.error)) fail('build error shown');
  if (slot.route === '/money' && (text.includes(L.money?.bad ?? '\u0000') || text.includes(L.money?.error ?? '\u0000'))) fail('money error shown');
  if (slot.route === '/calculator' && L.calc?.error?.syntax && text.includes(L.calc.error.syntax)) fail('syntax error shown');
  return bad;
}

async function worker(browser, jobs, results) {
  const compose = new Map();
  for (const sk of sizeKeys) {
    const S = SIZES[sk];
    const ctx = await browser.newContext({ viewport: { width: S.w, height: S.h }, deviceScaleFactor: 3 });
    const page = await ctx.newPage();
    await page.setContent(COMPOSE_HTML);
    await page.evaluate('document.fonts.ready');
    compose.set(sk, { ctx, page });
  }
  for (const job of jobs) {
    const { loc, asc, slots } = job;
    const caps = readCaptions(loc);
    const L = readLocaleJson(loc);
    const dec = decimalFor(loc);
    for (const sk of sizeKeys) {
      const S = SIZES[sk];
      const k = S.w / 440; const stageH = S.h / k;
      const appW = 440; const cardInner = 404;
      const appH = Math.ceil((stageH - 228) / (cardInner / 440));
      const dpr = 3 * k * (cardInner / 440);
      const appCtx = await browser.newContext({ viewport: { width: appW, height: appH }, deviceScaleFactor: dpr, colorScheme: 'light', locale: 'en-US' });
      const app = await appCtx.newPage();
      const errs = [];
      app.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
      for (const slot of slots) {
        const q = new URLSearchParams({ lang: loc, theme: 'paper', colorway: 'zine', ...slot.q(dec) });
        await app.goto(`http://localhost:${port}${slot.route}?${q}`, { waitUntil: 'load' });
        let text = '';
        for (let i = 0; i < 40; i++) {
          await app.waitForTimeout(150);
          text = await app.evaluate('document.body.innerText');
          const tkey = { '/cooking': 'cooking', '/build': 'build', '/money': 'money', '/school': 'school', '/lab': 'lab' }[slot.route];
          const ready = slot.route === '/calculator' ? text.includes('AC') : text.includes(L[tkey]?.title ?? '');
          if (ready && (!slot.pro || !L.lab?.locked || !text.includes(L.lab.locked)) && text.length > 40) break;
        }
        await app.evaluate('document.fonts.ready');
        await app.waitForTimeout(250);
        text = await app.evaluate('document.body.innerText');
        const lines = text.split('\n').map((x) => x.trim()).filter(Boolean);
        const bad = checks(slot, lines, text, L, dec);
        const appPng = await app.screenshot({ type: 'png' });
        const cap = caps[captionKey(slot)];
        const pro = slot.pro ? caps[PRO_KEY] : '';
        if (!cap) throw new Error(`${loc}: missing caption ${captionKey(slot)}`);
        const comp = compose.get(sk).page;
        const lang = baseLang(loc);
        const res = await comp.evaluate(fitFn, {
          text: cap, proText: pro, rtl: isRtl(loc), lang: loc, sys: isSystemHeading(loc), cjk: isCjk(loc),
          tall: ['th', 'hi', 'ar', 'he', 'vi'].includes(lang), band: BAND[(slot.order - 1) % 3], stageH, k,
          img: 'data:image/png;base64,' + appPng.toString('base64'),
        });
        await comp.waitForTimeout(60);
        const dir = path.join(out, asc, S.dir);
        fs.mkdirSync(dir, { recursive: true });
        const file = path.join(dir, `${slot.id}.png`);
        await comp.screenshot({ path: file, type: 'png' });
        const rec = { locale: loc, asc, size: sk, slot: slot.id, file: path.relative(ROOT, file), caption: cap, fontSize: res.size, lines: res.lines, fits: res.ok, problems: [...bad, ...(res.ok ? [] : ['caption does not fit in 3 lines at min size'])], pageErrors: errs.length ? [...errs] : undefined, shellText: lines.slice(0, 40) };
        results.push(rec);
        console.log(`${rec.problems.length ? 'WARN' : 'ok  '} ${asc.padEnd(8)} ${sk} ${slot.id} font=${res.size} lines=${res.lines}${rec.problems.length ? '  ' + rec.problems.join('; ') : ''}`);
      }
      await appCtx.close();
    }
  }
  for (const { ctx } of compose.values()) await ctx.close();
}

const jobs = appLocales.map((loc) => ({ loc, asc: ASC[loc], slots: slotsFor(ASC[loc]) }));
const nWorkers = Math.max(1, Number(arg('workers', 4)));
const browser = await chromium.launch();
const results = [];
const pending = [...jobs];
async function pull() {
  const comp = [];
  while (pending.length) {
    const j = pending.shift();
    comp.push(j);
    await worker(browser, [j], results).catch((e) => { console.error('FAILED', j.loc, e.message); results.push({ locale: j.loc, asc: j.asc, error: e.message, problems: ['render failed'] }); });
  }
}
await Promise.all(Array.from({ length: Math.min(nWorkers, jobs.length) }, pull));
await browser.close();
server.close();

// merge the QA log (keeps earlier partial runs)
const qaFile = path.join(out, 'qa-render.json');
let prev = [];
try { prev = JSON.parse(fs.readFileSync(qaFile, 'utf8')); } catch { /* none */ }
const keyOf = (r) => `${r.asc}|${r.size}|${r.slot}`;
const merged = new Map(prev.filter((r) => r.slot).map((r) => [keyOf(r), r]));
for (const r of results) if (r.slot) merged.set(keyOf(r), r);
fs.writeFileSync(qaFile, JSON.stringify([...merged.values()].map(({ shellText, ...r }) => r), null, 1) + '\n');

// optimise PNGs losslessly (PIL), if available
if (!has('no-optimize')) {
  const files = results.filter((r) => r.file).map((r) => path.join(ROOT, r.file));
  if (files.length) {
    const py = `import sys\nfrom PIL import Image\nfor f in sys.argv[1:]:\n    im=Image.open(f)\n    assert im.mode=='RGB',(f,im.mode)\n    im.save(f,optimize=True,compress_level=9)\n`;
    try { for (let i = 0; i < files.length; i += 60) execFileSync('python3', ['-c', py, ...files.slice(i, i + 60)]); console.log('optimised', files.length, 'PNGs (lossless)'); }
    catch (e) { console.warn('PNG optimise skipped:', String(e.message).slice(0, 120)); }
  }
}
try { execFileSync('node', [path.join(ROOT, 'scripts/build-shot-manifest.mjs')], { stdio: 'inherit' }); } catch { console.warn('manifest build failed'); }
const warn = results.filter((r) => r.problems?.length);
console.log(`\n${results.length} images, ${warn.length} with problems`);
process.exit(warn.length ? 2 : 0);
