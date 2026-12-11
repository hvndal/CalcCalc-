// Builds design/poster.html — a 1080×1350 promo poster (fixed canvas, Google-hosted fonts) for Adobe Express.
// Run: node --experimental-strip-types scripts/design/build-poster.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { readFileSync, writeFileSync } from 'node:fs';
import { palette as P } from '../../src/design/tokens.ts';
const root = new URL('../../', import.meta.url).pathname, K = P.ink;
const markSrc = readFileSync(root + 'assets/brand/mark.svg', 'utf8').replace(/\s*\n\s*/g, '');
const lettersGroup = markSrc.slice(markSrc.indexOf('<g transform="translate(-58 40)'), markSrc.lastIndexOf('</svg>'));

// Adobe Express mis-sizes SVG groups that carry a transform, so the poster draws the tilted
// card and ruler with the rotation already applied to every point (no group transforms).
const aff = (deg, tx, ty) => { const r = (deg * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r); return (x, y) => `${(x * c - y * s + tx).toFixed(1)} ${(x * s + y * c + ty).toFixed(1)}`; };
const flatPath = (t, cmds) => cmds.map(([k, ...n]) => k === 'Z' ? 'Z' : k + Array.from({ length: n.length / 2 }, (_, i) => t(n[2 * i], n[2 * i + 1])).join(' ')).join('');
const rectPts = (t, x, y, w, h) => `M${t(x, y)}L${t(x + w, y)}L${t(x + w, y + h)}L${t(x, y + h)}Z`;
function flatCard() {
  const t = aff(7, 660, 96), st = (w) => `stroke="${K}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
  const [cx, cy] = t(113, 134).split(' ');
  return `<path d="${rectPts(t, 16, 16, 270, 320)}" fill="${K}"/><path d="${rectPts(t, 0, 0, 270, 320)}" fill="${P.cream}" ${st(8)}/>` +
    `<path d="${flatPath(t, [['M', 150, 214], ['L', 150, 96], ['C', 170, 84, 196, 78, 226, 76], ['L', 226, 214], ['Z']])}" fill="${P.rose}" ${st(5)}/>` +
    `<path d="${flatPath(t, [['M', 40, 40], ['L', 40, 214], ['L', 232, 214]])}" fill="none" ${st(7)}/>` +
    `<path d="${flatPath(t, [['M', 40, 204], ['C', 104, 204, 104, 82, 226, 76]])}" fill="none" stroke="${P.wood}" stroke-width="7" stroke-linecap="round"/>` +
    `<path d="${flatPath(t, [['M', 70, 196], ['L', 170, 52]])}" fill="none" stroke="${P.blue}" stroke-width="7" stroke-linecap="round"/>` +
    `<circle cx="${cx}" cy="${cy}" r="13" fill="${P.paper}" stroke="${K}" stroke-width="6"/>` +
    `<path d="${flatPath(t, [['M', 96, 36], ['C', 87, 27, 77, 32, 77, 46], ['L', 77, 86], ['C', 77, 100, 67, 105, 58, 96]])}" fill="none" ${st(7)}/>`;
}
function flatRuler() {
  const t = aff(-32, 58, 44); let ticks = '';
  for (let i = -4; i <= 4; i++) ticks += flatPath(t, [['M', i * 10, -11], ['L', i * 10, i % 2 ? -2 : -5]]);
  return `<path d="${rectPts(t, -50, -11, 100, 22)}" fill="${P.cream}" stroke="${K}" stroke-width="2.5"/><path d="${ticks}" stroke="${K}" stroke-width="1.8"/>`;
}
const art = (b) => `<svg xmlns="http://www.w3.org/2000/svg" width="176" height="160" viewBox="0 0 110 100" fill="none" stroke-linejoin="round" stroke-linecap="round">${b}</svg>`;
const cup = art(`<path d="M14 16H84L78 90H20Z" fill="${P.paper}" stroke="${K}" stroke-width="2.5"/><path d="M17 53H81L78 90H20Z" fill="${P.blueFill}" stroke="${K}" stroke-width="2.5"/><path d="M83 28C106 28 106 68 80 70" stroke="${K}" stroke-width="2.5"/><path d="M22 34h10M23 53h14M24 72h10" stroke="${K}" stroke-width="2"/>`);
const graph = art(`<path d="M16 10V86H100" stroke="${K}" stroke-width="2.5"/><path d="M16 78C46 78 54 22 98 18" stroke="${P.wood}" stroke-width="2.5"/><path d="M30 76L84 8" stroke="${P.blue}" stroke-width="2.5"/><circle cx="55" cy="45" r="4.5" fill="${P.paper}" stroke="${K}" stroke-width="2.5"/>`);
const mark = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="150 70 830 830">${flatCard()}${lettersGroup}</svg>`;
const tools = art(`${flatRuler()}<path d="M18 94V50L62 94Z" fill="${P.tan}" stroke="${K}" stroke-width="2.5"/>`);
const card = (x, bg, a, label) => `<div style="position:absolute;left:${x + 12}px;top:702px;width:296px;height:440px;background:${K}"></div><div style="position:absolute;left:${x}px;top:690px;width:296px;height:440px;background:${bg};border:4px solid ${K};box-sizing:border-box"></div><div style="position:absolute;left:${x + 60}px;top:800px;width:176px;height:160px">${a}</div><div style="position:absolute;left:${x}px;top:1010px;width:296px;text-align:center;font-family:'Courier Prime',monospace;font-size:26px;color:${K}">${label}</div>`;
const html = `<!doctype html><html><head><meta charset="utf-8"><title>calcCalc poster</title><meta name="hz:slide-selector" content=".slide"><meta name="hz:canvas-width" content="1080"><meta name="hz:canvas-height" content="1350">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Pixelify+Sans:wght@500&family=Courier+Prime&family=Caveat:wght@500&display=swap">
<style>body{margin:0}.slide{position:relative;width:1080px;height:1350px;background:${P.paper};overflow:hidden}</style></head><body>
<div class="slide" data-canvas-width="1080" data-canvas-height="1350">
<div style="position:absolute;left:60px;top:70px;width:300px;height:300px">${mark}</div>
<div style="position:absolute;left:400px;top:120px;width:640px;font-family:'Pixelify Sans',sans-serif;font-weight:500;font-size:150px;line-height:150px;color:${K}">calcCalc</div>
<div style="position:absolute;left:406px;top:290px;width:640px;font-family:'Courier Prime',monospace;font-size:34px;line-height:44px;color:${K}">fractions stay fractions.</div>
<div style="position:absolute;left:72px;top:470px;width:940px;font-family:'Courier Prime',monospace;font-size:38px;line-height:56px;color:${K}">one calculator for cooking, building,<br>money, school and calculus.</div>
${card(72, P.rose, cup, 'cook')}${card(392, P.cream, graph, 'solve')}${card(712, P.mint, tools, 'build')}
<div style="position:absolute;left:72px;top:1232px;width:500px;font-family:'Courier Prime',monospace;font-size:28px;color:${K}">● calccalc for iPhone</div>
<div style="position:absolute;left:640px;top:1212px;width:368px;text-align:right;font-family:'Caveat',cursive;font-weight:500;font-size:56px;color:#5A4E8A">exact answers →</div>
</div></body></html>`;
writeFileSync(root + 'design/poster.html', html);
// Adobe Express variant: Adobe Fonts kit (Pixelify Sans + Courier Std), and each multi-part drawing wrapped in one group so the importer keeps it whole.
const express = html
  .replace('<link rel="stylesheet" href="https://fonts.googleapis.com', '<link rel="stylesheet" href="https://use.typekit.net/sqp2voc.css"><link rel="stylesheet" href="https://fonts.googleapis.com')
  .replaceAll("'Pixelify Sans',sans-serif", "'pixelify-sans','Pixelify Sans',sans-serif").replaceAll("'Courier Prime',monospace", "'courier-std','Courier Prime',monospace");
writeFileSync(root + 'design/poster-express.html', express);
const br = await chromium.launch(); const pg = await br.newPage({ viewport: { width: 1080, height: 1350 } });
const f = (n, file, w) => `@font-face{font-family:"${n}";font-weight:${w};src:url(file://${root}assets/fonts/${file})}`;
await pg.setContent(html.replace(/<link[^>]+>/, `<style>${f('Pixelify Sans', 'PixelifySans_500Medium.ttf', 500)}${f('Courier Prime', 'CourierPrime_400Regular.ttf', 400)}${f('Caveat', 'Caveat_500Medium.ttf', 500)}</style>`));
await pg.goto('about:blank'); writeFileSync(root + 'design/.p.html', html.replace(/<link[^>]+>/, `<style>${f('Pixelify Sans', 'PixelifySans_500Medium.ttf', 500)}${f('Courier Prime', 'CourierPrime_400Regular.ttf', 400)}${f('Caveat', 'Caveat_500Medium.ttf', 500)}</style>`));
await pg.goto('file://' + root + 'design/.p.html'); await pg.waitForTimeout(400); await pg.screenshot({ path: root + 'design/poster.png' }); await br.close();
console.log('poster.html', html.length, 'bytes');
