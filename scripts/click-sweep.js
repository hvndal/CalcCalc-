// Opens every screen of a screenshot web export and taps everything that can be tapped,
// in several setups, and reports any console error or blank screen.
// The export must be a screenshot build: EXPO_PUBLIC_SHOT=1 npx expo export -p web --output-dir <dir>
//
//   node scripts/click-sweep.js <export-dir> [--port 8095] [--only name,name]
//
// Prints one line per screen to stderr and the list of problems (empty when all is well) to stdout.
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
const port = Number(opt('port', 8095));
const only = opt('only', '');
const ROOT = args[0] && path.resolve(args[0]);
if (!ROOT) { console.error('usage: node scripts/click-sweep.js <export-dir> [--port n] [--only name,name]'); process.exit(2); }

const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.ttf': 'font/ttf', '.json': 'application/json', '.wasm': 'application/wasm' };
const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(ROOT, 'index.html'); r.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(port);
const B = 'http://localhost:' + port;

// each setup states everything, so nothing leaks from the one before
const MODES = [
  ['everyday', 'lang=en&theme=paper&colorway=zine&space=everyday&pro=0'],
  ['study-calm-night-pro', 'lang=en&theme=carbon&colorway=zine&space=study&assist=1&pro=1'],
  ['german-pro', 'lang=de&theme=paper&colorway=mint&space=everyday&pro=1'],
  ['finnish', 'lang=fi&theme=paper&colorway=zine&space=everyday&pro=0'],
  ['japanese-study', 'lang=ja&theme=paper&colorway=zine&space=study&pro=1'],
  ['polish', 'lang=pl&theme=paper&colorway=zine&space=everyday&pro=1'],
  ['hebrew-study', 'lang=he&theme=paper&colorway=zine&space=study&pro=1'],
].filter(([name]) => !only || only.split(',').includes(name));
const ROUTES = ['/', '/calculator?expr=2%20%2B%203%20%C3%97%204', '/cooking', '/build', '/money', '/money?mode=discount', '/school', '/lab', '/discrete', '/discrete?tab=table', '/settings', '/paywall', '/onboarding'];
const SEL = '[role=button],[role=tab],[role=switch],[role=link],[role=radio]';

(async () => {
  const b = await chromium.launch(); const out = []; let total = 0;
  for (const [mname, q] of MODES) {
    const ctx = await b.newContext({ viewport: { width: 440, height: 956 } }); const p = await ctx.newPage();
    let errs = []; p.on('pageerror', (e) => errs.push('PAGEERROR ' + String(e).slice(0, 240)));
    p.on('console', (m) => { if (m.type() === 'error' && !/wasm|ArrayBuffer/.test(m.text())) errs.push(m.text().slice(0, 240)); });
    for (const r of ROUTES) {
      const url = B + r + (r.includes('?') ? '&' : '?') + q + (r === '/onboarding' ? '' : '&onb=1');
      const open = async () => { await p.goto(url); await p.waitForTimeout(700); };
      await open(); const n = await p.locator(SEL).count(); let clicks = 0;
      if (errs.length) { out.push({ mode: mname, route: r, at: 'load', errs }); errs = []; }
      for (let i = 0; i < n; i++) {
        const el = p.locator(SEL).nth(i);
        let label = ''; try { label = ((await el.getAttribute('aria-label', { timeout: 500 })) || (await el.innerText({ timeout: 500 })) || '').replace(/\n/g, ' ').slice(0, 40); } catch { /* gone */ }
        try { await el.click({ timeout: 1200 }); clicks++; } catch { continue; }
        await p.waitForTimeout(260);
        // a screen is empty for a moment while the next one loads: only an empty screen that stays empty counts
        let txt = 0;
        for (let waited = 0; waited <= 2400; waited += 300) { txt = await p.evaluate(() => document.body.innerText.length); if (txt >= 15) break; await p.waitForTimeout(300); }
        if (errs.length || txt < 15) { out.push({ mode: mname, route: r, clicked: label, blank: txt < 15, errs }); errs = []; }
        // anything that left the page, opened a sheet or changed the element count: start again from a clean page
        if (!p.url().startsWith(B + r.split('?')[0] + '?') || (await p.locator(SEL).count()) !== n) await open();
      }
      total += clicks;
      console.error(mname, r, 'targets', n, 'tapped', clicks);
    }
    await ctx.close();
  }
  console.error('taps in all:', total, 'problems:', out.length);
  console.log(JSON.stringify(out, null, 1)); await b.close(); srv.close();
  process.exit(out.length ? 1 : 0);
})();
