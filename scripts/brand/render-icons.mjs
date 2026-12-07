// Rasterizes assets/brand/*.svg → PNGs with Playwright (chromium), then flattens the
// app-icon PNGs to RGB (NO alpha channel — App Store requirement) with Pillow.
// Run: node scripts/brand/render-icons.mjs [outDir]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'); // CJS require honours NODE_PATH (global playwright)
import { readFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const brand = new URL('../../assets/brand/', import.meta.url).pathname;
const out = process.argv[2] ?? brand;
mkdirSync(out, { recursive: true });

const jobs = [
  { svg: 'icon.svg', png: 'icon-1024.png', size: 1024, opaque: true },
  { svg: 'icon-dark.svg', png: 'icon-dark-1024.png', size: 1024, opaque: true },
  { svg: 'icon-tinted.svg', png: 'icon-tinted-1024.png', size: 1024, opaque: true },
  { svg: 'mark.svg', png: 'mark-512.png', size: 512, opaque: false },
];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1024, height: 1024 }, deviceScaleFactor: 1 });
for (const j of jobs) {
  const svg = readFileSync(brand + j.svg, 'utf8');
  await page.setViewportSize({ width: j.size, height: j.size });
  await page.setContent(
    `<html><body style="margin:0;background:${j.opaque ? '#fff' : 'transparent'}"><div style="width:${j.size}px;height:${j.size}px">${svg.replace(
      /width="1024" height="1024"/,
      `width="${j.size}" height="${j.size}"`,
    )}</div></body></html>`,
  );
  await page.screenshot({ path: out + j.png, omitBackground: !j.opaque });
  if (j.opaque) {
    execFileSync('python3', ['-c', `from PIL import Image; im=Image.open(${JSON.stringify(out + j.png)}).convert('RGB'); im.save(${JSON.stringify(out + j.png)}); print('${j.png}', im.mode, im.size)`], { stdio: 'inherit' });
  }
}
await browser.close();
