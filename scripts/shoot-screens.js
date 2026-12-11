// Photographs app screens from a web export, one job at a time, and reports console errors.
// The export must be a screenshot build: EXPO_PUBLIC_SHOT=1 npx expo export -p web --output-dir <dir>
//
//   node scripts/shoot-screens.js <export-dir> <jobs.json> [--out docs/screens] [--port 8096]
//
// A job: { name, url, vw?, vh?, click?: [text], clickLast?: [text], hold?: text, text?: true, walk?: [text] }
//   name   file name without .png, relative to --out
//   url    route and state, e.g. "/money?lang=de&pro=1&mode=split" (see app/_layout.tsx for the state it reads)
//   click  texts to tap in order (first match); clickLast taps the last match instead
//   hold   a text to press and hold; text: also print what the screen says; walk: tap each text from a fresh load
const http = require('http'), fs = require('fs'), path = require('path');
const { createRequire } = require('module');

function loadPlaywright() {
  for (const t of [path.join(__dirname, '..') + '/', '/opt/node-tools/', '/usr/lib/node_modules/', '/usr/local/lib/node_modules/']) {
    try { return createRequire(t)('playwright'); } catch { /* next */ }
  }
  throw new Error('playwright not found (npm i -D playwright, or set NODE_PATH)');
}
const { chromium } = loadPlaywright();

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : args.splice(i, 2)[1]; };
const out = path.resolve(opt('out', path.join(__dirname, '../docs/screens')));
const port = Number(opt('port', 8096));
const [ROOT, jobsFile] = args.map((a) => path.resolve(a));
if (!ROOT || !jobsFile) { console.error('usage: node scripts/shoot-screens.js <export-dir> <jobs.json> [--out dir] [--port n]'); process.exit(2); }

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.ttf': 'font/ttf', '.json': 'application/json', '.ico': 'image/x-icon', '.wasm': 'application/wasm' };
const srv = http.createServer((req, res) => {
  let f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(ROOT, 'index.html');
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(port);
const origin = 'http://localhost:' + port;
// every url states language, theme and colourway, so nothing leaks from the shot before it
const full = (u) => { let x = u + (u.includes('?') ? '&' : '?') + 'onb=1'; for (const [k, v] of [['lang', 'en'], ['theme', 'paper'], ['colorway', 'zine']]) if (!new RegExp(k + '=').test(x)) x += `&${k}=${v}`; return x; };

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 440, height: 956 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  p.on('pageerror', (e) => errs.push('PAGEERROR ' + String(e).slice(0, 300)));
  const go = async (url, wait = 2200) => { await p.goto(origin + full(url)); await p.waitForTimeout(wait); await p.evaluate(() => document.fonts.ready); };
  const says = (n) => p.evaluate((len) => document.body.innerText.replace(/\n+/g, ' | ').slice(0, len), n);
  const jobs = JSON.parse(fs.readFileSync(jobsFile, 'utf8'));
  const info = {};
  for (const j of jobs) {
    await p.setViewportSize({ width: j.vw || 440, height: j.vh || 956 });
    await go(j.url);
    for (const c of j.click || []) { await p.getByText(c, { exact: j.exact !== false }).first().click(); await p.waitForTimeout(500); }
    for (const c of j.clickLast || []) { await p.getByText(c, { exact: j.exact !== false }).last().click(); await p.waitForTimeout(500); }
    if (j.hold) { const box = await p.getByText(j.hold, { exact: true }).first().boundingBox(); await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await p.mouse.down(); await p.waitForTimeout(900); await p.mouse.up(); await p.waitForTimeout(500); }
    if (j.text) info[j.name] = await says(j.textLength || 600);
    if (j.walk) {
      const res = [];
      for (const title of j.walk) { await go(j.url); await p.getByText(title, { exact: true }).first().click(); await p.waitForTimeout(900); res.push({ title, at: p.url().replace(origin, '').split('?')[0], sees: await says(260) }); }
      info[j.name + ':walk'] = res; await go(j.url);
    }
    const file = path.join(out, j.name + '.png');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await p.screenshot({ path: file });
  }
  console.log(JSON.stringify({ info, errs }, null, 1));
  await b.close(); srv.close();
})();
