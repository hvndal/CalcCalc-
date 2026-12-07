// Generates the CalcCalc logo + app-icon SVGs (pure code → deterministic, recolourable).
// Run: node --experimental-strip-types scripts/brand/build-brand.mjs
// Output: assets/brand/{icon,icon-dark,icon-tinted,mark,mark-dark}.svg
//
// The mark: a pink "c" hugging a blue "C" (c's top arm in front, bottom arm behind),
// flat fills, ink outline, hard ink shadow, and one tilted cream card with an abacus
// peeking out behind. Icon = mark on paper under the pink/ink checker strip.
import { mkdirSync, writeFileSync } from 'node:fs';
import { palette } from '../../src/design/tokens.ts';

const OUT = new URL('../../assets/brand/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

/** Annular sector opening to the right: a geometric "C". */
const sector = (cx, cy, ro, ri, a = 42) => {
  const t = (a * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t), f = (n) => n.toFixed(1);
  return `M${f(cx + ro * c)} ${f(cy - ro * s)}A${ro} ${ro} 0 1 0 ${f(cx + ro * c)} ${f(cy + ro * s)}L${f(cx + ri * c)} ${f(cy + ri * s)}A${ri} ${ri} 0 1 1 ${f(cx + ri * c)} ${f(cy - ri * s)}Z`;
};

function strip(p, w = 1024, h = 92, cell = 92) {
  let s = `<rect width="${w}" height="${h}" fill="${p.strip2}"/>`;
  for (let i = 0; i * cell < w; i += 2) s += `<rect x="${i * cell}" width="${cell}" height="${h}" fill="${p.strip1}"/>`;
  return s;
}

function abacus(p) {
  const rows = [[56, 84, 180], [60, 150, 178], [58, 86, 114]];
  return `<rect x="34" y="50" width="182" height="200" fill="${p.frame}" stroke="${p.line}" stroke-width="7"/>` +
    [92, 150, 208].map((y, r) => `<path d="M34 ${y}H216" stroke="${p.line}" stroke-width="5"/>` +
      rows[r].map((x) => `<circle cx="${x}" cy="${y}" r="17" fill="${p.beads[r]}" stroke="${p.line}" stroke-width="6"/>`).join('')).join('');
}

/** The mark in a 1024 box (no background). `id` keeps clip ids unique when inlined twice. */
export function mark(p, id = 'm') {
  const card = `<g transform="translate(672 150) rotate(7)"><rect x="16" y="16" width="250" height="300" fill="${p.shadow}"/><rect width="250" height="300" fill="${p.card}" stroke="${p.line}" stroke-width="8"/>${abacus(p)}</g>`;
  const C = sector(640, 505, 190, 112), c = sector(430, 560, 135, 78);
  const st = `stroke="${p.line}" stroke-width="13" stroke-linejoin="round"`;
  const letters = `<clipPath id="lo-${id}"><rect x="380" y="560" width="200" height="200"/></clipPath>
    <g transform="translate(12 12)" fill="${p.shadow}" stroke="${p.shadow}" stroke-width="13" stroke-linejoin="round"><path d="${C}"/><path d="${c}"/></g>
    <path d="${C}" fill="${p.bigC}" ${st}/><path d="${c}" fill="${p.smallC}" ${st}/>
    <g clip-path="url(#lo-${id})"><path d="${C}" fill="${p.bigC}" ${st}/></g>`;
  return card + `<g transform="translate(-58 62) translate(540 540) scale(1.22) translate(-540 -540)">${letters}</g>`;
}

export const PAL = {
  light: {
    bg: palette.paper, strip1: palette.ink, strip2: palette.rose, line: palette.ink, shadow: palette.ink,
    bigC: palette.blue, smallC: palette.brandRose, card: palette.cream, frame: palette.paper,
    beads: [palette.brandRose, palette.tan, palette.blue],
  },
  dark: {
    bg: '#232226', strip1: '#0B0B0D', strip2: '#B98A99', line: '#0B0B0D', shadow: '#0B0B0D',
    bigC: '#6A79FF', smallC: '#EE7DA0', card: '#E9E1BF', frame: '#F2EFE9',
    beads: ['#EE7DA0', palette.tan, '#6A79FF'],
  },
  tinted: {
    bg: '#0E0E0E', strip1: '#FFFFFF', strip2: '#3A3A3A', line: '#0E0E0E', shadow: '#000000',
    bigC: '#FFFFFF', smallC: '#B4B4B4', card: '#6E6E6E', frame: '#D8D8D8',
    beads: ['#B4B4B4', '#8C8C8C', '#FFFFFF'],
  },
};

const svg = (body, vb = '0 0 1024 1024', w = 1024, h = 1024) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${vb}">${body}</svg>`;
export const icon = (p, id) => svg(`<rect width="1024" height="1024" fill="${p.bg}"/>${strip(p)}${mark(p, id)}`);
/** Transparent mark, cropped to its artwork (830×800). */
export const markSvg = (p, id) => svg(mark(p, id), '150 110 830 800', 830, 800);

writeFileSync(OUT + 'icon.svg', icon(PAL.light, 'i'));
writeFileSync(OUT + 'icon-dark.svg', icon(PAL.dark, 'd'));
writeFileSync(OUT + 'icon-tinted.svg', icon(PAL.tinted, 't'));
writeFileSync(OUT + 'mark.svg', markSvg(PAL.light, 'ml'));
writeFileSync(OUT + 'mark-dark.svg', markSvg(PAL.dark, 'md'));
console.log('wrote', OUT);
