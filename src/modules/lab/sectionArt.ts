/**
 * The drawings on the Lab's section cards: ink outline, flat pastel fills, same grammar as
 * design/illustrations/tiles (they sit on a pastel chip, so the outline is always the dark ink).
 */
import { tileArt } from '../../design/illustrations/tiles';
import { palette as P } from '../../design/tokens';
import type { Section } from './sections';

const K = P.ink;
const W = 2.5;
const body110 = (b: string): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 100" fill="none" stroke-linejoin="round" stroke-linecap="round">${b}</svg>`;
const dot = (x: number, y: number, r = 3): string => `<circle cx="${x}" cy="${y}" r="${r}" fill="${K}"/>`;

const functions = () => body110(
  `<path d="M46 12c-7-7-15-3-15 7v58c0 10-8 14-15 7" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M54 84H98V36Z" fill="${P.cream}" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M54 84L98 36" stroke="${P.blue}" stroke-width="3"/>`,
);
const primes = () => {
  let g = '';
  const prime = new Set(['0,0', '0,1', '1,0', '1,2']);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    const x = 19 + c * 25, y = 14 + r * 25, isP = prime.has(`${r},${c}`);
    g += `<rect x="${x}" y="${y}" width="22" height="22" fill="${isP ? P.blueFill : P.paper}" stroke="${K}" stroke-width="2"/>`;
    if (!isP) g += `<path d="M${x + 5} ${y + 17}L${x + 17} ${y + 5}" stroke="${K}" stroke-width="2"/>`;
  }
  return body110(g);
};
const digits = () => body110(
  `<circle cx="32" cy="30" r="19" fill="${P.cream}" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M13 30H51" stroke="${K}" stroke-width="2"/>` +
  `<rect x="62" y="12" width="34" height="34" fill="${P.blueFill}" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M62 46L96 12" stroke="${K}" stroke-width="2"/>` +
  `<rect x="10" y="62" width="90" height="26" fill="${P.paper}" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M20 71v8M28 69v12M36 73v4M44 69v12M52 71v8M60 73v4M68 69v12M76 71v8M84 73v4M92 71v8" stroke="${K}" stroke-width="2"/>`,
);
const matrix = () => body110(
  `<path d="M30 12H18V88H30M80 12H92V88H80" stroke="${K}" stroke-width="${W}"/>` +
  `<rect x="33" y="22" width="19" height="24" fill="${P.cream}" stroke="${K}" stroke-width="2"/>` +
  `<rect x="58" y="22" width="19" height="24" fill="${P.blueFill}" stroke="${K}" stroke-width="2"/>` +
  `<rect x="33" y="54" width="19" height="24" fill="${P.blueFill}" stroke="${K}" stroke-width="2"/>` +
  `<rect x="58" y="54" width="19" height="24" fill="${P.cream}" stroke="${K}" stroke-width="2"/>`,
);
const numbers = () => body110(
  `<path d="M49 26L36 42M61 26L74 42M76 59L69 73M84 59L91 73" stroke="${K}" stroke-width="2"/>` +
  `<circle cx="55" cy="18" r="10" fill="${P.cream}" stroke="${K}" stroke-width="${W}"/>` +
  `<circle cx="30" cy="50" r="10" fill="${P.brandRose}" stroke="${K}" stroke-width="${W}"/>` +
  `<circle cx="80" cy="50" r="10" fill="${P.cream}" stroke="${K}" stroke-width="${W}"/>` +
  `<circle cx="66" cy="82" r="9" fill="${P.brandRose}" stroke="${K}" stroke-width="${W}"/>` +
  `<circle cx="94" cy="82" r="9" fill="${P.blueFill}" stroke="${K}" stroke-width="${W}"/>`,
);
const powers = () => body110(
  `<rect x="14" y="72" width="22" height="16" fill="${P.cream}" stroke="${K}" stroke-width="${W}"/>` +
  `<rect x="44" y="56" width="22" height="32" fill="${P.blueFill}" stroke="${K}" stroke-width="${W}"/>` +
  `<rect x="74" y="24" width="22" height="64" fill="${P.brandRose}" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M8 88H102" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M14 60C40 58 58 40 70 12" stroke="${P.blue}" stroke-width="3" stroke-dasharray="1 7"/>`,
);
const counting = () => body110(
  `<rect x="12" y="40" width="46" height="46" fill="${P.paper}" stroke="${K}" stroke-width="${W}"/>` +
  dot(24, 52) + dot(46, 52) + dot(35, 63) + dot(24, 74) + dot(46, 74) +
  `<g transform="rotate(14 80 34)"><rect x="62" y="16" width="36" height="36" fill="${P.blueFill}" stroke="${K}" stroke-width="${W}"/>${dot(72, 26)}${dot(88, 42)}</g>`,
);

const DRAW: Record<Section, () => string> = {
  calculus: () => tileArt('calc101'), functions, primes, digits, matrix, numbers, powers, counting,
};

export const sectionArt = (s: Section): string => DRAW[s]();
