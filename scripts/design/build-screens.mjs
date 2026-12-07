// Builds design/screens.html — the 7 key app screens as one self-contained HTML file
// (fonts inlined as base64) — and renders design/screens.png. The same file is what gets
// imported into Figma (each `.screen` becomes a frame).
// Run: node --experimental-strip-types scripts/design/build-screens.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { readFileSync, writeFileSync } from 'node:fs';
import { palette as P } from '../../src/design/tokens.ts';
const root = new URL('../../', import.meta.url).pathname;
const b64 = (f) => readFileSync(root + 'assets/fonts/' + f).toString('base64');
const face = (fam, f, w = 400) => `@font-face{font-family:"${fam}";font-weight:${w};src:url(data:font/ttf;base64,${b64(f)}) format("truetype")}`;
let n = 0;
const mark = () => readFileSync(root + 'assets/brand/mark.svg', 'utf8').replace(/ width="\d+" height="\d+"/, ' width="100%" height="100%"').replace(/lo-ml/g, 'lo-s' + n++);
const K = P.ink, INDIGO = '#5A4E8A';
const fr = (a, b) => `<span class="fr"><i>${a}</i><i>${b}</i></span>`;
const art = (w, h, body, vb) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${vb ?? `0 0 ${w} ${h}`}" fill="none" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;
// ── line art (original drawings) ─────────────────────────────────────────────
const cup = (fill = 0.5, s = 1) => { const y = 90 - 74 * fill, xl = 14 + ((y - 16) / 74) * 6, xr = 84 - ((y - 16) / 74) * 6;
  return art(110 * s, 100 * s, `<path d="M14 16H84L78 90H20Z" fill="${P.paper}" stroke="${K}" stroke-width="2.5"/><path d="M${xl} ${y}H${xr}L78 90H20Z" fill="${P.blueFill}" stroke="${K}" stroke-width="2.5"/><path d="M83 28C106 28 106 68 80 70" stroke="${K}" stroke-width="2.5"/><path d="M22 34h10M23 53h14M24 72h10" stroke="${K}" stroke-width="2"/>`, '0 0 110 100'); };
const graph = (s = 1) => art(110 * s, 100 * s, `<path d="M16 10V86H100" stroke="${K}" stroke-width="2.5"/><path d="M16 78C46 78 54 22 98 18" stroke="${P.wood}" stroke-width="2.5"/><path d="M30 76L84 8" stroke="${P.blue}" stroke-width="2.5"/><circle cx="55" cy="45" r="4.5" fill="${P.paper}" stroke="${K}" stroke-width="2.5"/>`, '0 0 110 100');
const tools = (s = 1) => art(110 * s, 100 * s, `<g transform="translate(58 44) rotate(-32)"><rect x="-50" y="-11" width="100" height="22" fill="${P.cream}" stroke="${K}" stroke-width="2.5"/><path d="M-40 -11v6M-30 -11v9M-20 -11v6M-10 -11v9M0 -11v6M10 -11v9M20 -11v6M30 -11v9M40 -11v6" stroke="${K}" stroke-width="1.8"/></g><path d="M18 94V50L62 94Z" fill="${P.tan}" stroke="${K}" stroke-width="2.5"/>`, '0 0 110 100');
const receipt = (s = 1) => art(110 * s, 100 * s, `<path d="M28 8H82V92L73 85 64 92 55 85 46 92 37 85 28 92Z" fill="${P.paper}" stroke="${K}" stroke-width="2.5"/><path d="M38 26H72M38 40H72M38 54H58" stroke="${K}" stroke-width="2"/><path d="M62 70l10-12" stroke="${P.blue}" stroke-width="2.5"/><circle cx="62" cy="59" r="2.5" stroke="${P.blue}" stroke-width="2"/><circle cx="72" cy="69" r="2.5" stroke="${P.blue}" stroke-width="2"/>`, '0 0 110 100');
const pie = (s = 1) => art(110 * s, 100 * s, `<circle cx="55" cy="50" r="36" fill="${P.paper}" stroke="${K}" stroke-width="2.5"/><path d="M55 50V14A36 36 0 0 1 86.2 68Z" fill="${P.rose}" stroke="${K}" stroke-width="2.5"/><path d="M55 50L23.8 68" stroke="${K}" stroke-width="2.5"/>`, '0 0 110 100');
const keys = (s = 1) => art(110 * s, 100 * s, `<rect x="24" y="8" width="62" height="84" fill="${P.paper}" stroke="${K}" stroke-width="2.5"/><rect x="32" y="16" width="46" height="18" fill="${P.blueFill}" stroke="${K}" stroke-width="2"/>${[0,1,2].map(r=>[0,1,2].map(c=>`<rect x="${32+c*17}" y="${42+r*15}" width="12" height="10" fill="${c===2?P.rose:P.cream}" stroke="${K}" stroke-width="1.8"/>`).join('')).join('')}`, '0 0 110 100');
const integral = (s = 1) => art(110 * s, 100 * s, `<path d="M44 86V40C58 28 74 22 92 20V86Z" fill="${P.mint}" stroke="${K}" stroke-width="2.5"/><path d="M14 10V86H100" stroke="${K}" stroke-width="2.5"/><path d="M14 80C46 80 50 26 92 20" stroke="${P.wood}" stroke-width="2.5"/><path d="M36 12c-5-5-10-2-10 5v22c0 7-5 10-10 5" transform="translate(8 2)" stroke="${K}" stroke-width="2.5"/>`, '0 0 110 100');
const arrow = `<svg width="30" height="16" viewBox="0 0 30 16" fill="none"><path d="M2 8h24m-8-6 8 6-8 6" stroke="${INDIGO}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const status = `<div class="status"><span>9:41</span></div>`;
// the checker strip is off on app screens (owner's call); pass true to bring it back
const top = (strip = false) => status + (strip ? `<div class="strip"></div>` : '');
const dots = (i, t = 5) => `<div class="dots">${Array.from({ length: t }, (_, k) => `<b class="${k === i ? 'on' : ''}"></b>`).join('')}</div>`;

const onboarding = `<section class="screen" data-name="01 Onboarding">${top()}
  <div class="pad" style="padding-top:34px"><h1 class="hero">calcCalc</h1>
  <p class="lead">fractions stay fractions:<br>cooking, building, money, school.</p>
  <div class="trio"><div class="card pink">${cup(0.5)}<small>cook</small></div><div class="card cream">${graph()}<small>solve</small></div><div class="card mint">${tools()}<small>build</small></div></div>
  <div class="script" style="text-align:right;margin-top:26px">swipe ${arrow}</div></div>
  <div class="foot"><span class="blob"></span>calccalc<span style="flex:1"></span>1 / 5</div>${dots(0)}</section>`;

const langs = [['English', 'English (US)'], ['English', 'English (UK)', 'maths'], ['Português', 'Brasil', 'calculadora'], ['Español', 'México'], ['Deutsch', 'Deutschland'], ['हिन्दी', 'भारत']];
const language = `<section class="screen" data-name="02 Language">${top()}
  <div class="pad"><span class="pill mint">step 2 of 5</span><h1>pick your language</h1><p class="body">numbers, units and cup sizes follow your region. change it any time.</p>
  <div class="list">${langs.map(([a, b, c], i) => `<div class="row ${i === 2 ? 'sel' : ''}"><div><b>${a}</b><span>${b}${c ? ` · “${c}”` : ''}</span></div><i class="radio"></i></div>`).join('')}</div>
  <div class="script" style="margin:10px 0 0 4px">39 more below ${arrow}</div>
  <button class="cta">continue</button></div>${dots(1)}</section>`;

const tiles = [['calculator', keys(0.62), 'pink', 'fractions, tape'], ['cooking', cup(0.66, 0.62), 'cream', 'scale a recipe'], ['build', tools(0.62), 'mint', 'feet & inches'], ['money', receipt(0.62), 'cream', 'tip, split, %'], ['school', pie(0.62), 'mint', 'show the steps'], ['lab', integral(0.62), 'pink', 'calculus, π, matrices', 1]];
const home = `<section class="screen" data-name="03 Toolbox">${top()}
  <div class="pad"><div class="brand"><div class="mk">${mark()}</div><div><h2 style="margin:0">calcCalc</h2><span class="tiny">fractions stay fractions.</span></div></div>
  <div class="card paperlift quick"><span class="tiny">last answer</span><div class="big">${fr(7, 12)} <span class="approx">≈ 0.5833</span></div></div>
  <h3>toolbox</h3><div class="grid">${tiles.map(([t, a, c, s, pro]) => `<div class="card tile ${c}">${pro ? '<span class="pill pro">pro</span>' : ''}${a}<b>${t}</b><span>${s}</span></div>`).join('')}</div></div></section>`;

const K5 = [['C', 'danger'], ['⌫', 'op'], ['a/b', 'op'], ['÷', 'op'], ['7'], ['8'], ['9'], ['×', 'op'], ['4'], ['5'], ['6'], ['−', 'op'], ['1'], ['2'], ['3'], ['+', 'op'], ['0'], ['.'], ['( )', 'op'], ['=', 'eq']];
const calculator = `<section class="screen" data-name="04 Calculator">${top()}
  <div class="pad"><div class="between"><span class="pill pink">calculator</span><span class="tiny">tape ↑</span></div>
  <div class="card paperlift display"><div class="expr">${fr(1, 3)} + ${fr(1, 4)}</div><div class="result">${fr(7, 12)}</div><div class="approx">≈ 0.583333…</div></div>
  <div class="script" style="margin:12px 0 10px 4px">tap the answer to flip fraction ⇄ decimal</div>
  <div class="keys">${K5.map(([k, c]) => `<div class="key ${c ?? ''}">${k}</div>`).join('')}</div></div></section>`;

const ing = [['flour', ['1', fr(1, 2), 'cup'], ['2', fr(1, 4), 'cup']], ['milk', ['', fr(2, 3), 'cup'], ['1', '', 'cup']], ['butter', ['3', '', 'tbsp'], ['4', fr(1, 2), 'tbsp']], ['sugar', ['', fr(1, 4), 'cup'], ['', fr(3, 8), 'cup']]];
const q = ([w, f, u]) => `${w}${w && f ? '&#8201;' : ''}${f} ${u}`;
const cooking = `<section class="screen" data-name="05 Cooking">${top()}
  <div class="pad"><span class="pill cream">cooking</span><h1>scale a recipe</h1>
  <div class="card cream scaler"><div><span class="tiny">serves</span><div class="step"><div class="key sm">−</div><b>4</b><span class="tiny">→</span><b class="blue">6</b><div class="key sm">+</div></div><span class="tiny">× 1${fr(1, 2)}</span></div><div class="cupbox">${cup(0.75, 1.05)}<span class="tiny">${fr(3, 4)} full · 1 cup</span></div></div>
  <div class="list tight">${ing.map(([name, a, b], i) => `<div class="row"><div><b>${name}</b><span class="was">${q(a)}</span></div><div class="now">${q(b)}</div></div>`).join('')}</div>
  <div class="script" style="margin:12px 0 0 4px">tap a line to see it in the cup ${arrow}</div></div></section>`;

const feats = ['lab: calculus, π &amp; e digits, matrices', 'step-by-step working for school', 'save recipes and build lists', 'every colourway'];
const paywall = `<section class="screen" data-name="06 Paywall">${top()}
  <div class="pad"><div class="between"><span class="pill pink">calcCalc pro</span><span class="tiny">close ✕</span></div><h1>everything in the toolbox</h1>
  <div class="list tight feats">${feats.map((f) => `<div class="row"><div><b>✓ ${f}</b></div></div>`).join('')}</div>
  <div class="plans"><div class="card mint plan sel"><span class="tiny">yearly</span><div class="price">$24.99<em> /year</em></div><span class="sub">$2.08 / month · save 48%</span></div>
  <div class="card paperlift plan"><span class="tiny">monthly</span><div class="price">$3.99<em> /month</em></div><span class="sub">&nbsp;</span></div></div>
  <button class="cta">start 7-day free trial</button>
  <p class="legal">then $24.99 per year. renews automatically until you cancel.</p>
  <p class="links">restore purchases · terms of use · privacy policy</p></div></section>`;

const ways = [['zine', P.rose, P.blue, 1], ['blueprint', P.blueFill, P.blue], ['mint', P.mint, '#3E9A6B'], ['butter', P.cream, '#E5A000'], ['slate', '#D9DEE4', '#5B6B7F']];
const settings = `<section class="screen" data-name="07 Look and feel">${top()}
  <div class="pad"><span class="pill mint">settings</span><h1>look &amp; feel</h1>
  <h3>colourway</h3><div class="ways">${ways.map(([nm, f, a, on]) => `<div class="way"><div class="sw ${on ? 'on' : ''}" style="background:${f}"><i style="background:${a}"></i></div><span class="tiny">${nm}${on ? '' : ' · pro'}</span></div>`).join('')}</div>
  <h3>theme</h3><div class="seg"><div class="on">paper</div><div>night</div><div>auto</div></div>
  <div class="list tight" style="margin-top:22px">${[['language', 'Português (Brasil)'], ['region &amp; units', 'metric · 240 ml cup'], ['haptics', 'on'], ['restore purchases', ''], ['support id', 'cc-4f2a…91']].map(([a, b]) => `<div class="row"><div><b>${a}</b></div><div class="now sm">${b} ›</div></div>`).join('')}</div></div></section>`;

const css = `${face('Pixelify Sans', 'PixelifySans_500Medium.ttf', 500)}${face('Pixelify Sans', 'PixelifySans_700Bold.ttf', 700)}${face('Courier Prime', 'CourierPrime_400Regular.ttf')}${face('Courier Prime', 'CourierPrime_700Bold.ttf', 700)}${face('Caveat', 'Caveat_500Medium.ttf', 500)}
*{box-sizing:border-box}body{margin:0;padding:32px;background:#E7E5DF;display:flex;flex-wrap:wrap;gap:32px;font-family:"Courier Prime",monospace;color:${K}}
.screen{width:390px;height:844px;background:${P.paper};position:relative;overflow:hidden;flex:none}
.status{height:44px;display:flex;align-items:flex-end;padding:0 28px 8px;font:700 15px "Courier Prime"}
.strip{height:16px;background:repeating-linear-gradient(90deg,${K} 0 20px,${P.rose} 20px 40px)}
.pad{padding:22px 24px 0}
h1{font:500 34px/1.05 "Pixelify Sans";margin:14px 0 10px}h2{font:500 26px/1 "Pixelify Sans"}h3{font:500 20px/1 "Pixelify Sans";margin:24px 0 12px}
.hero{font-size:68px;margin:0 0 16px}.lead{font-size:16px;line-height:1.5;margin:0 0 30px}.body{font-size:14px;line-height:1.5;margin:0 0 16px}
.tiny{font-size:12px}.blue{color:${P.blueInk}}
.pill{display:inline-block;border:1.5px solid ${K};border-radius:999px;padding:4px 12px;font-size:12px}.pill.pro{position:absolute;top:8px;right:8px;background:${P.blue};color:${P.paper};padding:2px 8px;font-size:11px}
.pink{background:${P.rose}}.cream{background:${P.cream}}.mint{background:${P.mint}}.paperlift{background:${P.paperLift}}
.card{border:2px solid ${K};box-shadow:5px 5px 0 ${K};position:relative}
.trio{display:flex;gap:12px}.trio .card{flex:1;height:300px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px}.trio svg{width:88px;height:80px}.trio small{font-size:12px}
.script{font:500 24px/1 "Caveat";color:${INDIGO}}
.foot{position:absolute;left:24px;right:24px;bottom:58px;display:flex;align-items:center;gap:8px;font-size:13px}.blob{width:12px;height:12px;border-radius:50%;background:${K}}
.dots{position:absolute;bottom:26px;left:0;right:0;display:flex;justify-content:center;gap:8px}.dots b{width:8px;height:8px;border-radius:50%;background:${P.dotInactive}}.dots b.on{background:${P.blue}}
.list{display:flex;flex-direction:column;gap:10px}.list.tight{gap:0;border:2px solid ${K};box-shadow:5px 5px 0 ${K};background:${P.paperLift};margin-top:18px}
.row{display:flex;align-items:center;justify-content:space-between;border:2px solid ${K};background:${P.paperLift};padding:10px 14px;min-height:52px}.tight .row{border:0;border-bottom:1.5px solid ${K}}.tight .row:last-child{border-bottom:0}
.row b{display:block;font-size:15px}.row span{font-size:12px}.row.sel{background:${P.rose};box-shadow:3px 3px 0 ${K}}
.radio{width:18px;height:18px;border:2px solid ${K};border-radius:50%;background:${P.paper}}.sel .radio{background:${P.blue};box-shadow:inset 0 0 0 3px ${P.paper}}
.cta{display:block;width:100%;margin-top:20px;height:56px;border:2px solid ${K};box-shadow:5px 5px 0 ${K};background:${P.blue};color:${P.paper};font:700 22px "Pixelify Sans"}
.brand{display:flex;align-items:center;gap:12px}.mk{width:64px;height:64px}
.quick{padding:12px 16px;margin-top:18px}.big{font:700 34px "Courier Prime";display:flex;align-items:center;gap:14px}.approx{font:400 15px "Courier Prime";color:${P.inkSoft}}
.grid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:14px}.tile{padding:12px 6px 10px;display:flex;flex-direction:column;align-items:center;text-align:center;gap:4px;height:136px}.tile b{font:500 17px "Pixelify Sans"}.tile span{font-size:10.5px;line-height:1.2}
.fr{display:inline-flex;flex-direction:column;align-items:center;vertical-align:middle;font-size:.82em;line-height:1.05}.fr i{font-style:normal;padding:0 .18em}.fr i:first-child{border-bottom:.09em solid currentColor}
.between{display:flex;justify-content:space-between;align-items:center}
.display{margin-top:16px;padding:16px 18px;text-align:right;height:196px;display:flex;flex-direction:column;justify-content:flex-end}.expr{font-size:24px;color:${P.inkSoft}}.result{font:700 62px "Courier Prime";margin:6px 0 2px}
.keys{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}.key{height:62px;border:2px solid ${K};box-shadow:3px 3px 0 ${K};background:${P.paperLift};display:flex;align-items:center;justify-content:center;font:700 24px "Pixelify Sans"}
.key.op{background:${P.cream}}.key.eq{background:${P.blue};color:${P.paper}}.key.danger{background:${P.coral}}.key.sm{width:40px;height:40px;font-size:20px}
.scaler{display:flex;justify-content:space-between;align-items:center;padding:14px 16px;margin-top:6px}.step{display:flex;align-items:center;gap:10px;margin:8px 0}.step b{font:700 30px "Courier Prime"}.cupbox{display:flex;flex-direction:column;align-items:center;gap:4px}
.was{color:${P.inkSoft};text-decoration:line-through}.now{font:700 19px "Courier Prime";color:${P.blueInk}}.now.sm{font:400 13px "Courier Prime";color:${P.inkSoft}}
.feats .row{min-height:44px}.feats b{font-weight:400;font-size:14px}
.plans{display:flex;gap:14px;margin-top:22px}.plan{flex:1;padding:12px}.plan.sel{box-shadow:5px 5px 0 ${P.blue};border-color:${K}}.price{font:700 26px "Courier Prime";margin:4px 0;white-space:nowrap}.price em{font:400 12px "Courier Prime";font-style:normal}.sub{font-size:11px;color:${P.inkSoft}}
.legal{font-size:12px;line-height:1.4;margin:16px 0 0;text-align:center}.links{font-size:12px;text-align:center;text-decoration:underline;margin:12px 0 0}
.ways{display:flex;gap:12px}.way{display:flex;flex-direction:column;align-items:center;gap:8px;flex:1}.sw{width:54px;height:54px;border:2px solid ${K};box-shadow:3px 3px 0 ${K};display:flex;align-items:flex-end;justify-content:flex-end;padding:5px}.sw i{width:16px;height:16px;border-radius:50%;border:1.5px solid ${K}}.sw.on{outline:3px solid ${P.blue};outline-offset:3px}
.seg{display:flex;border:2px solid ${K};box-shadow:3px 3px 0 ${K}}.seg div{flex:1;text-align:center;padding:10px 0;font-size:14px;border-right:1.5px solid ${K};background:${P.paperLift}}.seg div:last-child{border:0}.seg .on{background:${P.rose};font-weight:700}`;
const html = `<!doctype html><html><head><meta charset="utf-8"><title>calcCalc screens</title><style>${css}</style></head><body>${[onboarding, language, home, calculator, cooking, paywall, settings].join('\n')}</body></html>`;
writeFileSync(root + 'design/screens.html', html);
const br = await chromium.launch(); const pg = await br.newPage({ viewport: { width: 1750, height: 1000 }, deviceScaleFactor: 1 });
await pg.goto('file://' + root + 'design/screens.html'); await pg.waitForTimeout(500); await pg.screenshot({ path: root + 'design/screens.png', fullPage: true }); await br.close();
console.log('screens.html', (html.length / 1024 | 0) + ' KB');
