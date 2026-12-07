// Icon exploration: 3 directions (trio cards + calculus graphs + geometric cC). Output: assets/brand/explore/
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { writeFileSync } from 'node:fs';
const OUT = new URL('../../assets/brand/explore/', import.meta.url).pathname;
const FONTS = '/tmp/claude-0/s/476380885630/scratchpad/preview/fonts/';
const K = '#1C1B1A', PAPER = '#F9F8F4', PINK = '#ECC7D1', CREAM = '#F9F2D3', MINT = '#D4E7D9', BF = '#C9D1FA', BLUE = '#5465F6';

const arc = (cx, cy, r, a = 40) => {
  const t = (a * Math.PI) / 180, x = cx + r * Math.cos(t), y1 = cy - r * Math.sin(t), y2 = cy + r * Math.sin(t);
  return `M${x.toFixed(1)} ${y1.toFixed(1)} A${r} ${r} 0 1 0 ${x.toFixed(1)} ${y2.toFixed(1)}`;
};
function letters(p) {
  const yb = 640, parts = [[352, yb - 104, 80, 46], [650, yb - 160, 128, 62]];
  const draw = (dx, dy, col, extra, cap) => parts.map(([cx, cy, r, w]) =>
    `<path d="${arc(cx + dx, cy + dy, r)}" stroke="${col}" stroke-width="${w + extra}" stroke-linecap="${cap}" fill="none"/>`).join('');
  return draw(16, 16, p.shadow, 20, 'square') + draw(0, 0, p.halo, 20, 'square') + draw(0, 0, p.letter, 0, 'butt');
}
function card(x, y, w, h, fill, inner, p) {
  return `<rect x="${x + 20}" y="${y + 20}" width="${w}" height="${h}" fill="${K}"/>
  <g transform="translate(${x} ${y})"><rect width="${w}" height="${h}" fill="${fill}" stroke="${K}" stroke-width="8"/>${inner}</g>`;
}
const axes = `<path d="M34 70V566H206" stroke="${K}" stroke-width="6" fill="none"/>` +
  [150, 250, 350, 450].map(v => `<path d="M34 ${v}h14" stroke="${K}" stroke-width="5"/>`).join('') +
  [90, 140, 190].map(v => `<path d="M${v} 566v-14" stroke="${K}" stroke-width="5"/>`).join('');
const g1 = axes + `<path d="M34 560Q120 20 210 560" stroke="${K}" stroke-width="7" fill="none"/>
  <path d="M15 537L135 177" stroke="${BLUE}" stroke-width="7" fill="none"/><circle cx="75" cy="357" r="13" fill="${PAPER}" stroke="${K}" stroke-width="6"/>`;
const g2 = axes + `<path d="M34 566C64 566 84 200 130 200S186 566 206 566Z" fill="${BF}" stroke="${K}" stroke-width="7"/>` +
  [70, 100, 130, 160, 190].map(v => `<path d="M${v} 566V${v < 100 || v > 160 ? 470 : 260}" stroke="${K}" stroke-width="3" opacity=".5"/>`).join('');
const g3 = axes + `<path d="M34 540C120 530 175 470 206 110" stroke="${K}" stroke-width="7" fill="none"/>
  <path d="M34 548H206" stroke="${BLUE}" stroke-width="5" stroke-dasharray="12 10"/><circle cx="206" cy="110" r="13" fill="${PAPER}" stroke="${K}" stroke-width="6"/>`;

function icon({ bg, strip, cards, p }) {
  const [c1, c2, c3] = cards, y = 180;
  let s = `<rect width="1024" height="1024" fill="${bg}"/>`;
  if (strip) { s += `<rect width="1024" height="92" fill="${strip[1]}"/>`; for (let i = 0; i * 92 < 1024; i += 2) s += `<rect x="${i * 92}" width="92" height="92" fill="${strip[0]}"/>`; }
  s += card(128, y, 232, 640, c1, g1, p) + card(396, y, 232, 640, c2, g2, p) + card(664, y, 232, 640, c3, g3, p);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="100%" height="100%">${s}${letters(p)}</svg>`;
}
const P = { letter: K, halo: PAPER, shadow: K };
const dirs = [
  { name: 'A  paper + strip (closest to the post)', svg: icon({ bg: PAPER, strip: [K, PINK], cards: [PINK, CREAM, MINT], p: P }) },
  { name: 'B  pink, no strip', svg: icon({ bg: '#E6B3C3', cards: [CREAM, MINT, BF], p: P }) },
  { name: 'C  blue, no strip', svg: icon({ bg: BLUE, cards: [PINK, CREAM, MINT], p: P }) },
];
dirs.forEach((d, i) => writeFileSync(OUT + `dir-${'ABC'[i]}.svg`, d.svg));
const sizes = [300, 120, 60, 40];
const row = d => `<div class="r"><h3>${d.name}</h3><div class="s">${sizes.map(z => `<div class="i" style="width:${z}px;height:${z}px">${d.svg}</div>`).join('')}</div></div>`;
const html = `<html><head><style>
@font-face{font-family:Px;src:url(file://${FONTS}PixelifySans_700Bold.ttf)}@font-face{font-family:Cp;src:url(file://${FONTS}CourierPrime_700Bold.ttf)}
body{margin:0;padding:24px;background:#fff;font-family:Cp;width:1000px}h3{margin:0 0 8px;font:14px Cp}
.s{display:flex;gap:24px;align-items:flex-end}.i{border-radius:22.4%;overflow:hidden;flex:none;box-shadow:0 0 0 1px #0002}.r{margin-bottom:22px}
.t{display:flex;gap:40px;margin-top:10px}.t div{font-size:44px;line-height:1.05;color:${K}}</style></head><body>
${dirs.map(row).join('')}
<h3>Headline face: pixel (reference) vs non-pixel</h3><div class="t"><div style="font-family:Px">1/3 cup + 2 tbsp<br><small style="font:16px Cp">fractions stay fractions.</small></div><div style="font-family:Cp;font-weight:700">1/3 cup + 2 tbsp<br><small style="font:16px Cp">fractions stay fractions.</small></div></div>
</body></html>`;
const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1050, height: 1100 }, deviceScaleFactor: 1 });
writeFileSync(OUT+'sheet.html',html); await pg.goto('file://'+OUT+'sheet.html'); await pg.waitForTimeout(400); await pg.screenshot({ path: OUT + 'sheet.png', fullPage: true }); await b.close();
