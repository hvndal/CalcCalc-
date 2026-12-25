#!/usr/bin/env node
// The App Store "creative assets": product page header (21:9, 3840x1646) and search results (3:2, 3840x2560),
// one pair per store language. The people are the repo's art scenes (store/creative/art), the screens come
// from the real web build, and every word is the app's own translation.
//   node scripts/make-creative-assets.mjs [--locales en,de] [--dist <exported web dir>]
// Sizes and safe areas: developer.apple.com/help/app-store-connect/reference/app-information/creative-assets-specifications/
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { ROOT, ASC, APP_LOCALES, BAND, readLocaleJson, isRtl, isSystemHeading } from './shots-config.mjs';

const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? null : process.argv[i + 1]; };
const require = createRequire(ROOT + '/');
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = createRequire('/opt/node-tools/')('playwright')); }
if (!process.env.PLAYWRIGHT_BROWSERS_PATH && fs.existsSync('/opt/pw-browsers')) process.env.PLAYWRIGHT_BROWSERS_PATH = '/opt/pw-browsers';

const ART = JSON.parse(fs.readFileSync(path.join(ROOT, 'store/creative/art/screens.json'), 'utf8'));
const artUrl = (n) => 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, 'store/creative/art', n + '.png')).toString('base64');

// A zine spread: taped prints of people, each with a real screen on the phone. Three show Pro, one the everyday calculator.
// prints: [scene, app shot, left, top, width, tilt, label]. safe = where the art must survive every crop.
const KINDS = {
  header: { file: 'header-21x9.png', w: 3840, h: 1646, safe: { x: 1097, y: 493, w: 1646, h: 661 }, band: BAND[4],
    text: { x: 1850, y: 493, w: 893, h: 661 }, brand: 112, chip: 34, count: 9,
    prints: [['sofa', 'calculator', -110, 110, 1040, -5, 'everyday'], ['workshop', 'matrix', 2890, 130, 1040, 5, 'pro'],
      ['cafe', 'logic', 130, 900, 800, 4, 'pro'], ['study', 'argument', 2900, 880, 1000, -4, 'pro'], ['homework', 'calculus', 1110, 500, 690, -2.5, 'pro']] },
  search: { file: 'search-3x2.png', w: 3840, h: 2560, safe: { x: 836, y: 765, w: 2168, h: 1030 }, band: BAND[0],
    text: { x: 1990, y: 775, w: 1010, h: 1010 }, brand: 138, chip: 40, count: 14,
    prints: [['sofa', 'calculator', 130, 70, 1560, -4, 'everyday'], ['workshop', 'matrix', 2080, 50, 1560, 3.5, 'pro'],
      ['cafe', 'logic', 180, 1790, 940, 4, 'pro'], ['study', 'argument', 2150, 1800, 1450, -3.5, 'pro'],
      ['homework', 'calculus', 850, 870, 1100, -2, 'pro']] },
};
const ROUTES = {
  calculator: '/calculator?expr=1%2F3%20%2B%201%2F6',
  calculus: '/lab?pro=1&section=functions&mode=derivative&expr=' + encodeURIComponent('x^2 sin(x)'),
  logic: '/discrete?pro=1&tab=table',
  matrix: '/lab?pro=1&section=matrix&n=3',
  argument: '/discrete?pro=1&tab=argument',
};
// what Pro holds, by the app's own translated names
const TOOLS = ['home.tile.calc101', 'home.tile.calc102', 'home.tile.calc103', 'lab.f.limit', 'lab.f.series',
  'lab.matrix', 'logic.table', 'lab.primes', 'logic.sets', 'lab.c.chance', 'lab.f.roots', 'lab.p.log', 'logic.argument'];
// the last tag, which never gets dropped. Machine-written, unreviewed.
const MORE = { ca: 'i molt més', cs: 'a mnohem víc', da: 'og meget mere', de: 'und vieles mehr', en: 'many more', es: 'y muchas más', fi: 'ja paljon muuta',
  fr: 'et bien plus', he: 'ועוד הרבה', hr: 'i još puno toga', hu: 'és még sok más', id: 'dan banyak lagi', it: 'e molto altro', ja: 'ほか多数', ko: '그 외 다수',
  ms: 'dan banyak lagi', nb: 'og mye mer', nl: 'en nog veel meer', pl: 'i wiele więcej', pt: 'e muito mais', ro: 'și multe altele', sk: 'a oveľa viac',
  sv: 'och mycket mer', tr: 've daha fazlası', vi: 'và nhiều hơn nữa', 'zh-Hans': '还有更多', 'zh-Hant': '還有更多' };
const APP = { w: 402, h: 820 };

let dist = arg('dist');
if (!dist) {
  dist = fs.mkdtempSync(path.join(os.tmpdir(), 'calccalc-creative-'));
  const r = spawnSync('npx', ['expo', 'export', '-p', 'web', '--output-dir', dist], { cwd: ROOT, stdio: 'inherit', env: { ...process.env, EXPO_PUBLIC_SHOT: '1', CI: '1' } });
  if (r.status !== 0) throw new Error('expo export failed');
}
dist = path.resolve(dist);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.ttf': 'font/ttf', '.ico': 'image/x-icon' };
const server = http.createServer((q, r) => {
  let f = path.join(dist, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(dist, 'index.html');
  r.setHeader('content-type', MIME[path.extname(f)] || 'application/octet-stream');
  fs.createReadStream(f).pipe(r);
}).listen(0);

const font = (f) => fs.readFileSync(path.join(ROOT, 'assets/fonts', f)).toString('base64');
const face = (n, f) => `@font-face{font-family:'${n}';src:url(data:font/ttf;base64,${font(f)}) format('truetype')}`;
const SYS = `-apple-system,'Inter','DejaVu Sans',sans-serif`;
const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

function numberLine(w, y) {
  const S = 150; let d = `<path d="M0 ${y}H${w}" stroke="#1C1B1A" stroke-width="8"/>`;
  for (let j = 0, x = 60; x < w; j++, x += S) {
    d += `<path d="M${x} ${y - 18}V${y + 20}" stroke="#1C1B1A" stroke-width="7"/>`;
    if (j % 3 === 0) d += `<path d="M${x} ${y - 20}Q${x + S * 1.5} ${y - 130} ${x + S * 3} ${y - 20}" fill="none" stroke="#3F4FE0" stroke-width="9" stroke-dasharray="22 18"/><circle cx="${x + S * 3}" cy="${y - 20}" r="17" fill="#3F4FE0" stroke="#1C1B1A" stroke-width="5"/>`;
  }
  return d;
}

function print(p, shots, L) {
  const [scene, shot, x, y, w, tilt, tag] = p; const A = ART[scene]; const k = w / A.w; const [sx, sy, sw, sh] = A.screen.map((v) => v * k);
  const label = tag === 'pro' ? 'calcCalc Pro' : L.home.space.everyday;
  return `<div class="print" style="left:${x}px;top:${y}px;width:${w + 40}px;transform:rotate(${tilt}deg)">
<div class="scene" style="width:${w}px;height:${A.h * k}px"><div class="screen" style="left:${sx}px;top:${sy}px;width:${sw}px;height:${sh}px;border-radius:${sw * 0.1}px"><img src="${shots[shot]}"></div><img class="art" src="${artUrl(scene)}"></div>
<i class="tape"></i><b class="tag ${tag}">${esc(label)}</b></div>`;
}

function page(kind, loc, L, shots) {
  const K = KINDS[kind]; const t = K.text; const sys = isSystemHeading(loc); const rtl = isRtl(loc);
  const names = TOOLS.map((key) => key.split('.').reduce((o, k) => o?.[k], L)).filter((v) => typeof v === 'string');
  const chips = [...new Set(names)].slice(0, K.count).map((n, i) => `<span style="background:${BAND[(i + 1) % BAND.length]}">${esc(n)}</span>`).join('')
    + `<span class="more">+ ${esc(MORE[loc] ?? MORE[loc.split('-')[0]] ?? MORE.en)}</span>`;
  return `<!doctype html><html lang="${loc}"><head><meta charset="utf-8"><style>
${face('Pix', 'PixelifySans_400Regular.ttf')}${face('Cour', 'CourierPrime_700Bold.ttf')}
*{box-sizing:border-box;margin:0;padding:0}html,body{width:${K.w}px;height:${K.h}px;overflow:hidden;background:${K.band};color:#1C1B1A}
body{background-image:radial-gradient(#1C1B1A1f 5px,transparent 6px);background-size:46px 46px}
svg{position:absolute;left:0;top:0}
.print{position:absolute;background:#F9F8F4;border:7px solid #1C1B1A;padding:13px 13px 22px;box-shadow:22px 22px 0 #1C1B1A}
.scene{position:relative;background:#F9F8F4}
.scene .art{position:absolute;left:0;top:0;width:100%;height:100%}
.screen{position:absolute;overflow:hidden;background:#F9F8F4;padding-top:5%}
.screen img{display:block;width:100%}
.tape{position:absolute;left:38%;top:-34px;width:24%;height:62px;background:#F7E08AcC;transform:rotate(-3deg)}
.tag{position:absolute;right:-24px;bottom:-30px;border:5px solid #1C1B1A;border-radius:99px;padding:8px 36px;font:700 ${K.chip + 8}px/1.3 ${sys ? SYS : "'Cour',monospace"};box-shadow:8px 8px 0 #1C1B1A;transform:rotate(-3deg);white-space:nowrap}
.tag.pro{background:#1C1B1A;color:#F9F8F4}.tag.everyday{background:#F9F8F4}
#box{position:absolute;left:${t.x}px;top:${t.y}px;width:${t.w}px;height:${t.h}px;display:flex;flex-direction:column;justify-content:center;direction:${rtl ? 'rtl' : 'ltr'}}
h1{font:400 ${K.brand}px/1 'Pix',monospace;white-space:nowrap;direction:ltr;align-self:flex-start;background:#F9F8F4;border:7px solid #1C1B1A;box-shadow:16px 16px 0 #2B37B8;padding:14px 28px 26px;transform:rotate(-1.5deg)}
h1 em{font-style:normal;color:#2B37B8}
#chips{display:flex;flex-wrap:wrap;gap:20px 18px;margin-top:52px}
span{border:4px solid #1C1B1A;border-radius:99px;box-shadow:6px 6px 0 #1C1B1A;padding:6px 26px;font:700 ${K.chip}px/1.35 ${sys ? SYS : "'Cour',monospace"};white-space:nowrap}
span.more{background:#1C1B1A;color:#F9F8F4}
</style></head><body><svg width="${K.w}" height="${K.h}">${numberLine(K.w, K.h - 150)}</svg>${K.prints.map((p) => print(p, shots, L)).join('')}
<div id="box"><h1>calcCalc <em>Pro</em></h1><div id="chips">${chips}</div></div></body></html>`;
}

// drop tool names (last first) until the block sits inside the safe box; report what is left
const fit = () => {
  const box = document.getElementById('box'); const h = box.querySelector('h1'); const chips = document.getElementById('chips');
  const tall = () => h.offsetHeight + chips.offsetHeight + parseFloat(getComputedStyle(chips).marginTop) > box.clientHeight - 16;
  while (tall() && chips.children.length > 5) chips.lastElementChild.previousElementSibling.remove();
  return tall() || h.offsetWidth > box.clientWidth ? 0 : chips.children.length - 1;
};

const only = arg('locales');
const locales = only ? only.split(',') : APP_LOCALES.filter((l) => ASC[l]);
const out = path.join(ROOT, 'store/creative');
const browser = await chromium.launch();
let problems = 0;
for (const loc of locales) {
  const appCtx = await browser.newContext({ viewport: { width: APP.w, height: APP.h }, deviceScaleFactor: 2.3, colorScheme: 'light' });
  const app = await appCtx.newPage();
  const shots = {};
  for (const [name, route] of Object.entries(ROUTES)) {
    await app.goto(`http://localhost:${server.address().port}/favicon.ico`);
    await app.evaluate(() => localStorage.clear());
    const sep = route.includes('?') ? '&' : '?';
        await app.goto(`http://localhost:${server.address().port}${route}${sep}lang=${loc}&theme=paper&colorway=zine`, { waitUntil: 'load' });
    await app.waitForFunction(() => document.body.innerText.length > 40, null, { timeout: 15000 });
    await app.evaluate('document.fonts.ready');
    await app.waitForTimeout(700);
    shots[name] = 'data:image/png;base64,' + (await app.screenshot()).toString('base64');
  }
  await appCtx.close();
  const L = readLocaleJson(loc);
  fs.mkdirSync(path.join(out, ASC[loc]), { recursive: true });
  for (const [kind, K] of Object.entries(KINDS)) {
    const ctx = await browser.newContext({ viewport: { width: K.w, height: K.h }, deviceScaleFactor: 1 });
    const p = await ctx.newPage();
    await p.setContent(page(kind, loc, L, shots), { waitUntil: 'load' });
    await p.evaluate('document.fonts.ready');
    const size = await p.evaluate(fit);
    if (!size) problems++;
    await p.screenshot({ path: path.join(out, ASC[loc], K.file) });
    console.log(`${size ? 'ok  ' : 'WARN'} ${ASC[loc].padEnd(8)} ${kind} tools=${size}`);
    await ctx.close();
  }
}
await browser.close();
server.close();
if (spawnSync('python3', ['scripts/shrink-creative.py'], { cwd: ROOT, stdio: 'inherit' }).status !== 0) throw new Error('shrinking failed (needs Pillow)');
console.log(`${locales.length * 2} images, ${problems} with problems`);
process.exit(problems ? 2 : 0);
