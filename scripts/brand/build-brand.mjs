// Generates the CalcCalc logo + app-icon SVGs (pure code → deterministic, recolourable).
// Run: node --experimental-strip-types scripts/brand/build-brand.mjs
// Output: assets/brand/{icon,icon-dark,icon-tinted,mark,mark-dark}.svg
//
// The mark: a pink "c" hugging a blue "C" (c's top arm in front, bottom arm behind),
// flat fills with a retro inline stripe, ink outline, hard ink shadow, tilted a touch,
// and one cream card with a calculus plot (curve, tangent, shaded integral) behind.
// Icon = mark on plain paper (no strip).
import { mkdirSync, writeFileSync } from 'node:fs';
import { palette } from '../../src/design/tokens.ts';

const OUT = new URL('../../assets/brand/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

/** Annular sector opening to the right: a geometric "C". */
const sector = (cx, cy, ro, ri, a = 42) => {
  const t = (a * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t), f = (n) => n.toFixed(1);
  return `M${f(cx + ro * c)} ${f(cy - ro * s)}A${ro} ${ro} 0 1 0 ${f(cx + ro * c)} ${f(cy + ro * s)}L${f(cx + ri * c)} ${f(cy + ri * s)}A${ri} ${ri} 0 1 1 ${f(cx + ri * c)} ${f(cy - ri * s)}Z`;
};

/** Calculus card art: axes, a curve, the shaded area under it (∫), its tangent line and point. */
function calculus(p) {
  return `<path d="M150 214V96C170 84 196 78 226 76V214Z" fill="${p.area}" stroke="${p.line}" stroke-width="5" stroke-linejoin="round"/>
    <g fill="none" stroke="${p.line}" stroke-width="7" stroke-linecap="round"><path d="M40 40V214H232"/><path d="M40 204C104 204 104 82 226 76" stroke="${p.curve}"/></g>
    <path d="M70 196L170 52" stroke="${p.tangent}" stroke-width="7" stroke-linecap="round"/><circle cx="113" cy="134" r="13" fill="${p.frame}" stroke="${p.line}" stroke-width="6"/>
    <path d="M214 40c-9-9-19-4-19 10v40c0 14-10 19-19 10" transform="translate(-118 -4)" fill="none" stroke="${p.line}" stroke-width="7" stroke-linecap="round"/>`;
}

/** The mark in a 1024 box (no background). `id` keeps clip ids unique when inlined twice. */
export function mark(p, id = 'm') {
  const card = `<g transform="translate(660 96) rotate(7)"><rect x="16" y="16" width="270" height="320" fill="${p.shadow}"/><rect width="270" height="320" fill="${p.card}" stroke="${p.line}" stroke-width="8"/>${calculus(p)}</g>`;
  const C = sector(640, 505, 190, 112), c = sector(430, 560, 135, 78);
  // retro inline stripe running through each letter
  const Ci = sector(640, 505, 158, 144, 50), ci = sector(430, 560, 112, 101, 52);
  const st = `stroke="${p.line}" stroke-width="13" stroke-linejoin="round"`;
  const big = `<path d="${C}" fill="${p.bigC}" ${st}/><path d="${Ci}" fill="${p.inline}"/>`;
  const small = `<path d="${c}" fill="${p.smallC}" ${st}/><path d="${ci}" fill="${p.inline}"/>`;
  const letters = `<clipPath id="lo-${id}"><rect x="380" y="560" width="200" height="200"/></clipPath>
    <g transform="translate(12 12)" fill="${p.shadow}" stroke="${p.shadow}" stroke-width="13" stroke-linejoin="round"><path d="${C}"/><path d="${c}"/></g>
    ${big}${small}<g clip-path="url(#lo-${id})">${big}</g>`;
  return card + `<g transform="translate(-58 40) rotate(-5 540 540) translate(540 540) scale(1.22) translate(-540 -540)">${letters}</g>`;
}

export const PAL = {
  light: {
    bg: palette.paper, line: palette.ink, shadow: palette.ink,
    bigC: palette.blue, smallC: palette.brandRose, card: palette.cream, frame: palette.paper,
    area: palette.rose, curve: palette.wood, tangent: palette.blue, inline: palette.paper,
  },
  dark: {
    bg: '#232226', line: '#0B0B0D', shadow: '#0B0B0D',
    bigC: '#6A79FF', smallC: '#EE7DA0', card: '#E9E1BF', frame: '#F2EFE9',
    area: '#E8B7C5', curve: palette.wood, tangent: '#4A5AE8', inline: '#F2EFE9',
  },
  tinted: {
    bg: '#0E0E0E', line: '#0E0E0E', shadow: '#000000',
    bigC: '#FFFFFF', smallC: '#B4B4B4', card: '#6E6E6E', frame: '#D8D8D8',
    area: '#9A9A9A', curve: '#2A2A2A', tangent: '#FFFFFF', inline: '#0E0E0E',
  },
};

const svg = (body, vb = '0 0 1024 1024', w = 1024, h = 1024) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${vb}">${body}</svg>`;
export const icon = (p, id) => svg(`<rect width="1024" height="1024" fill="${p.bg}"/>${mark(p, id)}`);
/** Transparent mark, cropped to its artwork (830×800). */
export const markSvg = (p, id) => svg(mark(p, id), '150 70 830 830', 830, 830);

writeFileSync(OUT + 'icon.svg', icon(PAL.light, 'i'));
writeFileSync(OUT + 'icon-dark.svg', icon(PAL.dark, 'd'));
writeFileSync(OUT + 'icon-tinted.svg', icon(PAL.tinted, 't'));
writeFileSync(OUT + 'mark.svg', markSvg(PAL.light, 'ml'));
writeFileSync(OUT + 'mark-dark.svg', markSvg(PAL.dark, 'md'));
console.log('wrote', OUT);
