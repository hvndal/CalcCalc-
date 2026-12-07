// Rasterizes assets/brand/*.svg → PNGs with Playwright (chromium), flattens the app-icon
// PNGs to RGB (NO alpha channel — App Store requirement) with Pillow, and renders the
// logo lockup (mark + "calcCalc" + subtitle) and a preview contact sheet.
// Run: node --experimental-strip-types scripts/brand/build-brand.mjs && node scripts/brand/render-icons.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'); // CJS require honours NODE_PATH (global playwright)
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const brand = new URL('../../assets/brand/', import.meta.url).pathname;
const fonts = new URL('../../assets/fonts/', import.meta.url).pathname;
const read = (f) => readFileSync(brand + f, 'utf8').replace(/ width="\d+" height="\d+"/, ' width="100%" height="100%"');
const face = `<style>@font-face{font-family:Px;src:url(file://${fonts}PixelifySans_500Medium.ttf)}@font-face{font-family:Cp;src:url(file://${fonts}CourierPrime_400Regular.ttf)}body{margin:0}</style>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1024, height: 1024 }, deviceScaleFactor: 1 });
const shot = async (html, w, h, file, opaque) => {
  writeFileSync(brand + '.tmp.html', `<html><head>${face}</head><body style="background:${opaque ? '#fff' : 'transparent'}">${html}</body></html>`);
  await page.setViewportSize({ width: w, height: h });
  await page.goto('file://' + brand + '.tmp.html');
  await page.waitForTimeout(250);
  await page.screenshot({ path: brand + file, omitBackground: !opaque });
};

for (const [svg, png] of [['icon.svg', 'icon-1024.png'], ['icon-dark.svg', 'icon-dark-1024.png'], ['icon-tinted.svg', 'icon-tinted-1024.png']]) {
  await shot(`<div style="width:1024px;height:1024px">${read(svg)}</div>`, 1024, 1024, png, true);
  execFileSync('python3', ['-c', `from PIL import Image; p=${JSON.stringify(brand + png)}; im=Image.open(p).convert('RGB'); im.save(p); print('${png}', im.mode, im.size)`], { stdio: 'inherit' });
}
await shot(`<div style="width:830px;height:800px">${read('mark.svg')}</div>`, 830, 800, 'mark.png', false);

const lockup = (mark, ink, bg) => `<div style="background:${bg};padding:40px 52px;display:inline-flex;align-items:center;gap:40px"><div style="width:290px;height:280px">${read(mark)}</div>
  <div><div style="font:140px/0.9 Px;color:${ink}">calcCalc</div><div style="font:32px Cp;color:${ink};margin-top:22px">fractions stay fractions.</div></div></div>`;
await shot(lockup('mark.svg', '#1C1B1A', 'transparent'), 1210, 360, 'lockup.png', false);

const row = (svg) => `<div style="display:flex;gap:22px;align-items:flex-end;margin-bottom:26px">${[300, 120, 60, 40].map((z) => `<div style="width:${z}px;height:${z}px;border-radius:22.4%;overflow:hidden;box-shadow:0 0 0 1px #0002;flex:none">${read(svg)}</div>`).join('')}</div>`;
await shot(`<div style="padding:28px;width:1260px">${row('icon.svg')}${row('icon-dark.svg')}${row('icon-tinted.svg')}<div style="display:flex;gap:0"><div style="background:#F9F8F4">${lockup('mark.svg', '#1C1B1A', '#F9F8F4')}</div></div></div>`, 1320, 1420, 'preview-sheet.png', true);
execFileSync('rm', ['-f', brand + '.tmp.html']);
await browser.close();
