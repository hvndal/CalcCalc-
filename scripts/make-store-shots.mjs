#!/usr/bin/env node
// Renders store-sized App Store screenshots from the REAL web build of the app.
//
//   node scripts/make-store-shots.mjs [--locales en,de,ja | --asc en-US,de-DE | all] [--slots 01,02 | all|default|extra]
//        [--out store/screenshots] [--sizes 6.9[,6.3]] [--dist <exported web dir>] [--workers 4] [--no-optimize]
//
// 1. builds the web bundle with EXPO_PUBLIC_SHOT=1 (unless --dist is given), 2. serves it as a SPA,
// 3. per locale+slot opens the real route with fixture query params (src/shot/params.ts), screenshots it,
// 4. composes the store image (headline, the number line that runs on into the next frame, the app in a device) at
//    exactly 1320x2868 (or 1206x2622). The frames join like one long picture when swiped,
// 5. writes RGB PNGs (no alpha) to <out>/<asc-locale>/<size-dir>/<slot-id>.png and rebuilds manifest.json.
// Playwright is loaded from the global tool dir if it is not installed locally.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { createRequire } from 'node:module';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  ROOT, SLOTS, DEFAULT_SLOTS, ASC, APP_LOCALES, EXTRA_ASC, SIZES, BAND, PRO_KEY, captionKey, subKey, stickerKey, readCaptions,
  decimalFor, readLocaleJson, isRtl, isSystemHeading,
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
const font = (f) => fs.readFileSync(path.join(ROOT, 'assets/fonts', f)).toString('base64');
const face = (name, file, weight) => `@font-face{font-family:'${name}';src:url(data:font/ttf;base64,${font(file)}) format('truetype');font-weight:${weight}}`;
const SYS = `-apple-system,'Inter','DejaVu Sans',sans-serif`;
// the device: the app is rendered at a real iPhone width and bleeds off the bottom edge
const DEV = { left: 32, width: 376, top: 272, border: 3, status: 44 };
const APP = { w: 402, h: 820 };
const COMPOSE_HTML = `<!doctype html><html><head><meta charset="utf-8"><style>
${face('Pix', 'PixelifySans_400Regular.ttf', 400)}${face('Cour', 'CourierPrime_700Bold.ttf', 700)}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:#F9F8F4;overflow:hidden}
#stage{position:relative;width:440px;overflow:hidden;transform-origin:0 0;color:#1C1B1A}
#bg{position:absolute;left:0;top:0;width:440px}
#head{position:absolute;left:30px;width:380px;top:48px;height:172px;display:flex;flex-direction:column;justify-content:flex-start}
#h1,#h2{font-weight:400;text-wrap:balance;word-break:normal;overflow-wrap:break-word}
#h2{color:#2B37B8}
.ko #h1,.ko #h2{word-break:keep-all}
.pix #h1,.pix #h2{font-family:'Pix',monospace;font-variant-ligatures:none}
.sys #h1,.sys #h2{font-family:${SYS};font-weight:800}
#sub{margin-top:10px;font:700 15px/20px 'Cour',monospace;text-wrap:balance}
.sys #sub,.sys #sticker,.sys #pro{font-family:${SYS}}
#pro{align-self:flex-start;display:none;margin-top:8px;border:1.5px solid #1C1B1A;border-radius:999px;background:#C9D1FA;padding:1px 12px;font:700 13px/20px 'Cour',monospace;box-shadow:2px 2px 0 #1C1B1A}
#device{position:absolute;left:${DEV.left}px;width:${DEV.width}px;top:${DEV.top}px;border:${DEV.border}px solid #1C1B1A;border-radius:42px;background:#F9F8F4;overflow:hidden;box-shadow:6px 6px 0 #1C1B1A}
#status{position:relative;height:${DEV.status}px}
#time{position:absolute;left:34px;top:13px;font:700 16px/22px ${SYS}}
#icons{position:absolute;right:28px;top:18px;display:flex;gap:6px;align-items:center}
#device img{display:block;width:100%}
#sticker{position:absolute;right:16px;top:254px;transform:rotate(5deg);background:#1C1B1A;color:#F9F8F4;border-radius:999px;padding:6px 15px;font:700 14px/20px 'Cour',monospace;white-space:nowrap;max-width:300px}
</style></head><body><div id="stage">
<svg id="bg"></svg>
<div id="head"><div id="h1"></div><div id="h2"></div><div id="sub"></div><div id="pro"></div></div>
<div id="device"><div id="status"><div id="time">9:41</div><div id="icons">
<svg width="18" height="12" viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1" fill="#1C1B1A"/><rect x="5" y="5.5" width="3" height="6.5" rx="1" fill="#1C1B1A"/><rect x="10" y="3" width="3" height="9" rx="1" fill="#1C1B1A"/><rect x="15" y="0" width="3" height="12" rx="1" fill="#1C1B1A"/></svg>
<svg width="27" height="13" viewBox="0 0 27 13"><rect x=".5" y=".5" width="22" height="12" rx="3.5" fill="none" stroke="#1C1B1A" opacity=".45"/><rect x="2" y="2" width="19" height="9" rx="2" fill="#1C1B1A"/><path d="M24 4.5v4c.8-.3 1.5-1.1 1.5-2s-.7-1.7-1.5-2z" fill="#1C1B1A" opacity=".5"/></svg>
</div></div><img id="shot"></div>
<div id="sticker"></div>
</div></body></html>`;

/**
 * The layer the frames share, drawn in one long coordinate space and shown `pos` frames along: stepped pixel edges
 * between the colours, and a number line in quarters with hops that carry over from one frame to the next.
 * Only shapes cross a seam; every label sits well inside its frame.
 */
function panorama(pos, count, stageH) {
  const x0 = pos * 440;
  const out = [`<rect x="${x0}" y="0" width="440" height="${stageH}" fill="${BAND[pos % BAND.length]}"/>`];
  const zig = [-16, -8, 0, 8, 16, 8, 0, -8];
  for (let seam = 1; seam < count; seam++) {
    const x = seam * 440;
    if (x < x0 - 1 || x > x0 + 441) continue;
    let d = `M${x + 20} 0`;
    for (let i = 0; i * 14 < stageH + 14; i++) d += `H${x + zig[i % zig.length]}V${(i + 1) * 14}`;
    // left of the stepped edge is the left frame's colour
    out.push(`<path d="${d}H${x - 24}V0Z" fill="${BAND[(seam - 1) % BAND.length]}"/>`);
    out.push(`<path d="${d.replace(`M${x + 20} 0`, `M${x + 20} 0`)}V${stageH}H${x + 24}V0Z" fill="${BAND[seam % BAND.length]}"/>`);
  }
  const Y = 246, STEP = 44, FRAC = ['', '¼', '½', '¾'];
  out.push(`<path d="M${x0 - 4} ${Y}H${x0 + 444}" stroke="#1C1B1A" stroke-width="2.5"/>`);
  for (let j = Math.floor((x0 - 90) / STEP); j <= Math.ceil((x0 + 530) / STEP); j++) {
    if (j < 0) continue;
    const x = 22 + j * STEP;
    out.push(`<path d="M${x} ${Y - 5}V${Y + 6}" stroke="#1C1B1A" stroke-width="2"/>`);
    const near = x % 440 < 16 || x % 440 > 424;
    const label = `${j >= 4 ? Math.floor(j / 4) : ''}${FRAC[j % 4]}` || '0';
    if (!near) out.push(`<text x="${x}" y="${Y + 20}" text-anchor="middle" font-family="Cour" font-weight="700" font-size="12" fill="#1C1B1A">${label}</text>`);
    if (j % 3 === 0) {
      out.push(`<path d="M${x} ${Y - 6}Q${x + STEP * 1.5} ${Y - 38} ${x + STEP * 3} ${Y - 6}" fill="none" stroke="#3F4FE0" stroke-width="2.5" stroke-dasharray="6 5"/>`);
      out.push(`<rect x="${x + STEP * 3 - 5}" y="${Y - 11}" width="10" height="10" rx="5" fill="#3F4FE0" stroke="#1C1B1A" stroke-width="1.5"/>`);
    }
  }
  return { viewBox: `${x0} 0 440 ${stageH}`, body: out.join('') };
}

const fitScript = `(opts) => {
  const { head, sub, sticker, proText, rtl, lang, sys, stageH, k, img, bg } = opts;
  const stage = document.getElementById('stage');
  stage.style.height = stageH + 'px';
  stage.style.transform = 'scale(' + k + ')';
  stage.className = (sys ? 'sys' : 'pix') + (lang.startsWith('ko') ? ' ko' : '');
  document.documentElement.lang = lang;
  const svg = document.getElementById('bg'); svg.setAttribute('viewBox', bg.viewBox); svg.setAttribute('height', stageH); svg.innerHTML = bg.body;
  const box = document.getElementById('head'); box.style.direction = rtl ? 'rtl' : 'ltr';
  const h1 = document.getElementById('h1'), h2 = document.getElementById('h2'), subEl = document.getElementById('sub'), pro = document.getElementById('pro');
  h1.textContent = head[0]; h2.textContent = head[1]; subEl.textContent = sub;
  pro.style.display = proText ? 'block' : 'none'; pro.textContent = proText || '';
  const st = document.getElementById('sticker'); st.style.display = sticker ? 'block' : 'none'; st.textContent = sticker || ''; st.style.direction = rtl ? 'rtl' : 'ltr';
  const room = 222 - 48; // the head must end above the number line's hops
  let size = 46, ok = false, lines = 0;
  for (; size >= 20; size -= 1) {
    for (const h of [h1, h2]) { h.style.fontSize = size + 'px'; h.style.lineHeight = sys ? 1.22 : 1.08; }
    const n = (h) => Math.round(h.getBoundingClientRect().height / k / (size * (sys ? 1.22 : 1.08)));
    lines = n(h1) + n(h2);
    const used = (pro.style.display === 'block' ? pro : subEl).getBoundingClientRect().bottom / k - 48;
    // one line each down to a comfortable size, then wrapping is allowed
    if (used <= room && h1.scrollWidth <= h1.clientWidth + 1 && h2.scrollWidth <= h2.clientWidth + 1 && lines <= (size > 32 ? 2 : 3)) { ok = true; break; }
  }
  // a label half under the sticker reads as a misprint, so the sticker takes its place
  if (sticker) {
    const c = st.getBoundingClientRect();
    for (const tx of svg.querySelectorAll('text')) { const r = tx.getBoundingClientRect(); if (r.right > c.left - 4 && r.left < c.right + 4 && r.bottom > c.top - 4 && r.top < c.bottom + 4) tx.remove(); }
  }
  const device = document.getElementById('device'); device.style.height = (stageH - 272 + 60) + 'px';
  const el = document.getElementById('shot');
  return new Promise((res) => { el.onload = async () => { await document.fonts.ready; res({ ok, size, lines }); }; el.src = img; });
}`;

const fitFn = eval(fitScript);

// ---------- helpers ----------
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The title the screen of a slot carries, in this language: a Lab section has its own, not the Lab's. */
function screenTitle(slot, L, dec) {
  if (slot.route === '/lab') return L.lab?.[slot.q(dec).section];
  const key = { '/cooking': 'cooking', '/build': 'build', '/money': 'money', '/school': 'school' }[slot.route];
  return key ? L[key]?.title : undefined;
}

/** Language-neutral checks that the screen shows the intended state (not an error / locked / default state). */
function checks(slot, lines, text, L, dec) {
  const j = [...lines];
  const has = (s) => j.includes(s);
  const rx = (re) => re.test(text);
  const num = (a, b) => rx(new RegExp(a + escRe(dec) + b));
  const bad = [];
  const fail = (m) => bad.push(m);
  // keyed by what the slot shows, not by its number: slots are renumbered when frames are added
  const expect = {
    fractions: [has('1') && has('2'), 'expected 1/2'],
    tools: [rx(/1\/3 \+ 1\/6/), 'expected the last sum on Home'],
    help: [has('2') && has('437') && rx(new RegExp('1\\D?234')), 'expected 2,437 in its place groups and the copy check'],
    lab: [rx(/cos\(x\)/), 'expected the derivative of x^2 sin(x)'],
    cooking: [has('4') && has('6') && j.length > 14, 'expected recipe scaled 4 -> 6'],
    diy: [has('5') && has('3') && has('16'), 'expected 5 3/16'],
    money: [num('33', '98'), 'expected 33' + dec + '98 per person'],
    private: [has('7') && has('8'), 'expected 7/8 result'],
    cookingHalve: [has('4') && has('2') && j.length > 14, 'expected recipe scaled 4 -> 2'],
    diyRound: [has('3') && has('16'), 'expected 3/16'],
    school: [has('5') && has('6'), 'expected 5/6'],
    schoolDenominator: [has('7') && has('20'), 'expected 7/20'],
    moneyDiscount: [num('12', '50') && num('40', '49'), 'expected 12' + dec + '50 / 40' + dec + '49'],
    labDigits: [new RegExp('1[.' + escRe(dec) + ']41421356').test(text.replace(/\s/g, '')), 'expected sqrt2 digits'],
    labMatrix: [has('6'), 'expected determinant 6'],
  }[slot.key];
  if (!expect) fail(`no check for slot "${slot.key}"`);
  else if (!expect[0]) fail(expect[1]);
  if (slot.pro && L.lab?.locked && text.includes(L.lab.locked)) fail('Lab is locked');
  const title = screenTitle(slot, L, dec);
  if (title && !text.includes(title)) fail(`title "${title}" missing (language not applied?)`);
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
      const dpr = 3 * k * ((DEV.width - 2 * DEV.border) / APP.w);
      const appCtx = await browser.newContext({ viewport: { width: APP.w, height: APP.h }, deviceScaleFactor: dpr, colorScheme: 'light', locale: 'en-US' });
      const app = await appCtx.newPage();
      const errs = [];
      app.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
      for (const slot of slots) {
        const q = new URLSearchParams({ lang: loc, theme: 'paper', colorway: 'zine', ...slot.q(dec) });
        // the calculator's own history, so "pick up" and the copy check have something real to show (app/_layout.tsx reads it)
        if (slot.history) q.set('history', JSON.stringify(slot.history(dec)));
        await app.goto(`http://localhost:${port}/favicon.ico`);
        await app.evaluate(() => localStorage.clear());
        await app.goto(`http://localhost:${port}${slot.route}?${q}`, { waitUntil: 'load' });
        let text = '';
        for (let i = 0; i < 40; i++) {
          await app.waitForTimeout(150);
          text = await app.evaluate('document.body.innerText');
          const ready = slot.route === '/calculator' ? text.includes('AC') : text.includes(screenTitle(slot, L, dec) ?? '');
          if (ready && (!slot.pro || !L.lab?.locked || !text.includes(L.lab.locked)) && text.length > 40) break;
        }
        await app.evaluate('document.fonts.ready');
        await app.waitForTimeout(250);
        text = await app.evaluate('document.body.innerText');
        const lines = text.split('\n').map((x) => x.trim()).filter(Boolean);
        const bad = checks(slot, lines, text, L, dec);
        const appPng = await app.screenshot({ type: 'png' });
        const cap = caps[captionKey(slot)];
        const sub = caps[subKey(slot)];
        const sticker = slot.page === 'default' ? caps[stickerKey(slot)] : '';
        const pro = slot.pro ? caps[PRO_KEY] : '';
        if (!cap || !sub) throw new Error(`${loc}: missing caption for ${slot.id}`);
        const comp = compose.get(sk).page;
        // the extra frames follow the eight default ones. In right-to-left languages the store swipes the other way,
        // so the long picture is laid out from the right
        const count = slot.page === 'default' ? DEFAULT_SLOTS.length : SLOTS.length;
        const pos = isRtl(loc) ? count - slot.order : slot.order - 1;
        const res = await comp.evaluate(fitFn, {
          head: cap.split('\n'), sub, sticker, proText: pro, rtl: isRtl(loc), lang: loc, sys: isSystemHeading(loc), stageH, k,
          img: 'data:image/png;base64,' + appPng.toString('base64'), bg: panorama(pos, count, stageH),
        });
        await comp.waitForTimeout(60);
        const dir = path.join(out, asc, S.dir);
        fs.mkdirSync(dir, { recursive: true });
        const file = path.join(dir, `${slot.id}.png`);
        await comp.screenshot({ path: file, type: 'png' });
        const rec = { locale: loc, asc, size: sk, slot: slot.id, file: path.relative(ROOT, file), caption: cap, fontSize: res.size, lines: res.lines, fits: res.ok, problems: [...bad, ...(res.ok ? [] : ['headline does not fit above the number line'])], pageErrors: errs.length ? [...errs] : undefined, shellText: lines.slice(0, 40) };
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
