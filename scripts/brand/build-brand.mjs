// Generates the CalcCalc logo + app-icon SVGs (pure code → deterministic, recolourable).
// Run: node --experimental-strip-types scripts/brand/build-brand.mjs
// Output: assets/brand/{icon,icon-dark,icon-tinted,mark}.svg   (+ mark-dark.svg)
import { mkdirSync, writeFileSync } from 'node:fs';
import { palette } from '../../src/design/tokens.ts';

const OUT = new URL('../../assets/brand/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

// ── pixel monogram "cC" ───────────────────────────────────────────────────────
const C_BIG = [
  '..####..',
  '.######.',
  '##....##',
  '##......',
  '##......',
  '##......',
  '##......',
  '##....##',
  '.######.',
  '..####..',
];
const C_SMALL = [
  '..###..',
  '.#####.',
  '##...##',
  '##.....',
  '##...##',
  '.#####.',
  '..###..',
];

function cells() {
  const out = [];
  C_SMALL.forEach((row, r) => [...row].forEach((ch, c) => ch === '#' && out.push([c, r + 3])));
  C_BIG.forEach((row, r) => [...row].forEach((ch, c) => ch === '#' && out.push([c + 8, r])));
  return out; // grid 16 × 10
}
const GRID_W = 16;
const GRID_H = 10;

// ── tools drawn behind the monogram ──────────────────────────────────────────
function ruler(p, stroke) {
  let ticks = '';
  for (let i = -19; i <= 19; i++) {
    const x = i * 21;
    const len = i % 5 === 0 ? 46 : 26;
    ticks += `<line x1="${x}" y1="-62" x2="${x}" y2="${-62 + len}" stroke="${p.toolInk}" stroke-width="7"/>`;
  }
  return `<g transform="translate(585 575) rotate(-33)">
    <rect x="-440" y="-66" width="880" height="132" fill="${p.ruler}" stroke="${p.toolInk}" stroke-width="${stroke}" stroke-linejoin="miter"/>
    ${ticks}
  </g>`;
}

function protractor(p, stroke) {
  const R = 215;
  let ticks = '';
  for (let a = 0; a <= 180; a += 10) {
    const rad = (Math.PI * a) / 180;
    const long = a % 30 === 0;
    const r1 = R - 12;
    const r2 = R - (long ? 46 : 30);
    ticks += `<line x1="${(-Math.cos(rad) * r1).toFixed(1)}" y1="${(-Math.sin(rad) * r1).toFixed(1)}" x2="${(-Math.cos(rad) * r2).toFixed(1)}" y2="${(-Math.sin(rad) * r2).toFixed(1)}" stroke="${p.toolInk}" stroke-width="7"/>`;
  }
  return `<g transform="translate(262 400) rotate(-14)">
    <path d="M ${-R} 0 A ${R} ${R} 0 0 1 ${R} 0 Z" fill="${p.protractor}" stroke="${p.toolInk}" stroke-width="${stroke}" stroke-linejoin="miter"/>
    ${ticks}
    <path d="M -92 0 A 92 92 0 0 1 92 0 Z" fill="none" stroke="${p.toolInk}" stroke-width="7"/>
    <line x1="0" y1="0" x2="0" y2="-22" stroke="${p.toolInk}" stroke-width="7"/>
  </g>`;
}

function setSquare(p, stroke) {
  // right angle bottom-right; hollow centre
  const outer = '930,972 930,612 570,972';
  const inner = '880,918 880,712 674,918';
  return `<g>
    <polygon points="${outer}" fill="${p.square}" stroke="${p.toolInk}" stroke-width="${stroke}" stroke-linejoin="miter"/>
    <polygon points="${inner}" fill="${p.bg}" stroke="${p.toolInk}" stroke-width="7" stroke-linejoin="miter"/>
  </g>`;
}

function compass(p, stroke) {
  // hinge top-right, needle + pencil legs
  return `<g transform="translate(830 232)">
    <line x1="0" y1="0" x2="-104" y2="214" stroke="${p.toolInk}" stroke-width="${stroke + 6}" stroke-linecap="square"/>
    <line x1="0" y1="0" x2="-104" y2="214" stroke="${p.compass}" stroke-width="${stroke - 8}" stroke-linecap="square"/>
    <line x1="0" y1="0" x2="86" y2="214" stroke="${p.toolInk}" stroke-width="${stroke + 6}" stroke-linecap="square"/>
    <line x1="0" y1="0" x2="86" y2="214" stroke="${p.compass}" stroke-width="${stroke - 8}" stroke-linecap="square"/>
    <polygon points="-120,214 -88,214 -104,262" fill="${p.toolInk}"/>
    <polygon points="68,214 104,214 86,266" fill="${p.toolInk}"/>
    <circle cx="0" cy="0" r="30" fill="${p.hinge}" stroke="${p.toolInk}" stroke-width="${stroke - 2}"/>
  </g>`;
}

function monogram(p, s, x0, y0) {
  const cs = cells();
  const halo = 10; // sticker outline
  const off = 22; // hard shadow offset
  const rect = (c, r, grow, dx = 0, dy = 0) =>
    `<rect x="${x0 + c * s - grow + dx}" y="${y0 + r * s - grow + dy}" width="${s + grow * 2}" height="${s + grow * 2}"/>`;
  return `
  <g fill="${p.shadow}">${cs.map(([c, r]) => rect(c, r, halo, off, off)).join('')}</g>
  <g fill="${p.halo}">${cs.map(([c, r]) => rect(c, r, halo)).join('')}</g>
  <g fill="${p.letter}">${cs.map(([c, r]) => rect(c, r, 0)).join('')}</g>`;
}

function strip(p, h = 92, cell = 92, w = 1024) {
  let out = `<rect x="0" y="0" width="${w}" height="${h}" fill="${p.strip2}"/>`;
  for (let i = 0; i * cell < w; i += 2) out += `<rect x="${i * cell}" y="0" width="${cell}" height="${h}" fill="${p.strip1}"/>`;
  return out;
}

// ── palettes per variant ─────────────────────────────────────────────────────
const PAL = {
  light: {
    bg: palette.blue, strip1: palette.ink, strip2: palette.blueFill,
    toolInk: palette.ink, ruler: palette.cream, protractor: palette.paper, square: palette.mint, compass: palette.blueFill, hinge: palette.cream,
    letter: palette.ink, halo: palette.paper, shadow: palette.ink,
  },
  dark: {
    bg: '#161A44', strip1: '#0B0C1F', strip2: '#3A44A8',
    toolInk: '#0B0C1F', ruler: '#5D5A45', protractor: '#4A4F9A', square: '#3E6B55', compass: '#5465F6', hinge: '#5D5A45',
    letter: '#F2EFE9', halo: '#0B0C1F', shadow: '#5465F6',
  },
  tinted: {
    bg: '#0E0E0E', strip1: '#FFFFFF', strip2: '#3A3A3A',
    toolInk: '#0E0E0E', ruler: '#BDBDBD', protractor: '#E6E6E6', square: '#8C8C8C', compass: '#A8A8A8', hinge: '#E6E6E6',
    letter: '#FFFFFF', halo: '#0E0E0E', shadow: '#7A7A7A',
  },
};

function icon(p) {
  const S = 46;
  const x0 = Math.round((1024 - GRID_W * S) / 2);
  const y0 = Math.round((1024 - GRID_H * S) / 2) + 36;
  const stroke = 16;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <rect width="1024" height="1024" fill="${p.bg}"/>
  ${strip(p)}
  ${protractor(p, stroke)}
  ${ruler(p, stroke)}
  ${setSquare(p, stroke)}
  ${monogram(p, S, x0, y0)}
</svg>`;
}

// transparent "mark" for in-app use (splash, onboarding): no bg, no strip
function mark(p) {
  const S = 46;
  const x0 = Math.round((1024 - GRID_W * S) / 2);
  const y0 = Math.round((1024 - GRID_H * S) / 2) + 36;
  const stroke = 16;
  const q = { ...p, bg: 'none' };
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  ${protractor(q, stroke)}
  ${ruler(q, stroke)}
  ${setSquare({ ...q, bg: 'none' }, stroke)}
  ${monogram(q, S, x0, y0)}
</svg>`;
}

writeFileSync(OUT + 'icon.svg', icon(PAL.light));
writeFileSync(OUT + 'icon-dark.svg', icon(PAL.dark));
writeFileSync(OUT + 'icon-tinted.svg', icon(PAL.tinted));
writeFileSync(OUT + 'mark.svg', mark(PAL.light));
writeFileSync(OUT + 'mark-dark.svg', mark(PAL.dark));
console.log('wrote', OUT);
