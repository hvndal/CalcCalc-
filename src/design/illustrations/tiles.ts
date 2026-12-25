/**
 * Small line drawings for tiles, task rows and first-launch answers. Original art, drawn in the
 * app's own look (ink outline, flat pastel fills). Pure functions returning SVG strings:
 * the app renders them with react-native-svg's SvgXml, scripts can drop them into HTML.
 *
 * Every drawing sits on a pastel tile or chip in both themes, so the outline is always the
 * dark ink and never follows the Night theme's light ink.
 */
import { palette as P } from '../tokens';

const K = P.ink;
const W = 2.5;

const art = (body: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 100" fill="none" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;

/** Measuring cup, half full. */
const cup = (): string => {
  const fill = 0.6;
  const y = 90 - 74 * fill;
  const xl = 14 + ((y - 16) / 74) * 6;
  const xr = 84 - ((y - 16) / 74) * 6;
  return art(
    `<path d="M14 16H84L78 90H20Z" fill="${P.paper}" stroke="${K}" stroke-width="${W}"/>` +
    `<path d="M${xl} ${y}H${xr}L78 90H20Z" fill="${P.blueFill}" stroke="${K}" stroke-width="${W}"/>` +
    `<path d="M83 28C106 28 106 68 80 70" stroke="${K}" stroke-width="${W}"/>` +
    `<path d="M22 34h10M23 53h14M24 72h10" stroke="${K}" stroke-width="2"/>`,
  );
};

/** Curve with a tangent line touching it at one point. */
const tangent = (): string => art(
  `<path d="M16 10V86H100" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M16 78C46 78 54 22 98 18" stroke="${P.wood}" stroke-width="${W}"/>` +
  `<path d="M30 76L84 8" stroke="${P.blue}" stroke-width="${W}"/>` +
  `<circle cx="55" cy="45" r="4.5" fill="${P.paper}" stroke="${K}" stroke-width="${W}"/>`,
);

/** Ruler lying across a set square. */
const ruler = (): string => art(
  `<g transform="translate(58 44) rotate(-32)"><rect x="-50" y="-11" width="100" height="22" fill="${P.cream}" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M-40 -11v6M-30 -11v9M-20 -11v6M-10 -11v9M0 -11v6M10 -11v9M20 -11v6M30 -11v9M40 -11v6" stroke="${K}" stroke-width="1.8"/></g>` +
  `<path d="M18 94V50L62 94Z" fill="${P.tan}" stroke="${K}" stroke-width="${W}"/>`,
);

/** Till receipt with a percent sign. */
const receipt = (): string => art(
  `<path d="M28 8H82V92L73 85 64 92 55 85 46 92 37 85 28 92Z" fill="${P.paper}" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M38 26H72M38 40H72M38 54H58" stroke="${K}" stroke-width="2"/>` +
  `<path d="M62 70l10-12" stroke="${P.blue}" stroke-width="${W}"/>` +
  `<circle cx="62" cy="59" r="2.5" stroke="${P.blue}" stroke-width="2"/><circle cx="72" cy="69" r="2.5" stroke="${P.blue}" stroke-width="2"/>`,
);

/** Pie with one third shaded. */
const pie = (): string => art(
  `<circle cx="55" cy="50" r="36" fill="${P.paper}" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M55 50V14A36 36 0 0 1 86.2 68Z" fill="${P.brandRose}" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M55 50L23.8 68" stroke="${K}" stroke-width="${W}"/>`,
);

/** Pocket calculator. */
const keys = (): string => {
  let grid = '';
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    grid += `<rect x="${32 + c * 17}" y="${42 + r * 15}" width="12" height="10" fill="${c === 2 ? P.brandRose : P.cream}" stroke="${K}" stroke-width="1.8"/>`;
  }
  return art(
    `<rect x="24" y="8" width="62" height="84" fill="${P.paper}" stroke="${K}" stroke-width="${W}"/>` +
    `<rect x="32" y="16" width="46" height="18" fill="${P.blueFill}" stroke="${K}" stroke-width="2"/>${grid}`,
  );
};

/** Area under a curve, with an integral sign. */
const area = (): string => art(
  `<path d="M44 86V40C58 28 74 22 92 20V86Z" fill="${P.blueFill}" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M14 10V86H100" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M14 80C46 80 50 26 92 20" stroke="${P.wood}" stroke-width="${W}"/>` +
  `<path d="M36 12c-5-5-10-2-10 5v22c0 7-5 10-10 5" transform="translate(8 2)" stroke="${K}" stroke-width="${W}"/>`,
);

/** A bar cut in four, three parts filled. */
const bar = (): string => art(
  `<rect x="12" y="34" width="86" height="32" fill="${P.paper}" stroke="${K}" stroke-width="${W}"/>` +
  `<rect x="12" y="34" width="64.5" height="32" fill="${P.blue}" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M33.5 34V66M55 34V66M76.5 34V66" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M12 78H76.5" stroke="${K}" stroke-width="2"/><path d="M12 74v8M76.5 74v8" stroke="${K}" stroke-width="2"/>`,
);

/** "If this, then that": two boxes joined by an arrow, the second one ticked. */
const follows = (): string => art(
  `<rect x="8" y="30" width="34" height="34" fill="${P.cream}" stroke="${K}" stroke-width="${W}"/>` +
  `<rect x="68" y="30" width="34" height="34" fill="${P.blueFill}" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M46 47H62M56 41l7 6-7 6" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M17 47h16" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M76 48l6 6 12-14" stroke="${P.blue}" stroke-width="3"/>` +
  `<path d="M8 80H102" stroke="${K}" stroke-width="2" stroke-dasharray="1 7"/>`,
);

/** Hill drawn as contour rings, with an arrow pointing uphill. */
const contours = (): string => art(
  `<ellipse cx="52" cy="54" rx="42" ry="32" fill="${P.paper}" stroke="${K}" stroke-width="${W}"/>` +
  `<ellipse cx="56" cy="50" rx="27" ry="20" fill="${P.cream}" stroke="${K}" stroke-width="${W}"/>` +
  `<ellipse cx="60" cy="46" rx="12" ry="9" fill="${P.brandRose}" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M18 82L46 58M46 58l-10 1M46 58l-1 10" stroke="${P.blue}" stroke-width="3"/>`,
);

/** Flask, part full. */
const flask = (): string => art(
  `<path d="M46 10H64M49 10V38L24 82a5 5 0 0 0 4 8H82a5 5 0 0 0 4-8L61 38V10" fill="${P.paper}" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M36 61H74L86 82a5 5 0 0 1-4 8H28a5 5 0 0 1-4-8Z" fill="${P.blueFill}" stroke="${K}" stroke-width="${W}"/>` +
  `<circle cx="48" cy="76" r="3" stroke="${K}" stroke-width="2"/><circle cx="62" cy="70" r="2" stroke="${K}" stroke-width="2"/>`,
);

/** Open exercise book. */
const book = (): string => art(
  `<path d="M55 22C44 14 26 14 12 18V84C26 80 44 80 55 88C66 80 84 80 98 84V18C84 14 66 14 55 22Z" fill="${P.paper}" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M55 22V88" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M22 34C30 32 38 32 46 35M22 48C30 46 38 46 46 49M22 62C30 60 38 60 46 63" stroke="${K}" stroke-width="2"/>` +
  `<path d="M66 40l8 8 14-16" stroke="${P.blue}" stroke-width="3"/>`,
);

/** Shopping basket: everyday sums. */
const basket = (): string => art(
  `<path d="M14 40H96L88 88H22Z" fill="${P.cream}" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M34 40L48 14M76 40L62 14" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M36 52V76M55 52V76M74 52V76" stroke="${K}" stroke-width="2"/>` +
  `<circle cx="80" cy="30" r="9" fill="${P.brandRose}" stroke="${K}" stroke-width="${W}"/>`,
);

/** House with a coin: loans and mortgages. */
const house = (): string => art(
  `<path d="M14 50L50 18L86 50V90H14Z" fill="${P.cream}" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M8 54L50 14L92 54" stroke="${K}" stroke-width="${W}"/>` +
  `<rect x="38" y="62" width="20" height="28" fill="${P.paper}" stroke="${K}" stroke-width="2"/>` +
  `<circle cx="84" cy="68" r="17" fill="${P.brandRose}" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M84 59V77M79 64.5c0-3 10-3 10 0s-10 4-10 8 10 3 10 0" stroke="${K}" stroke-width="2"/>`,
);

/** Wall calendar with a ringed day. */
const calendar = (): string => art(
  `<rect x="14" y="16" width="82" height="74" fill="${P.paper}" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M14 36H96" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M34 8V24M76 8V24" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M28 48h6M44 48h6M60 48h6M76 48h6M28 62h6M44 62h6M76 62h6M28 76h6M44 76h6" stroke="${K}" stroke-width="2.5"/>` +
  `<circle cx="63" cy="62" r="9" fill="${P.blueFill}" stroke="${K}" stroke-width="${W}"/>`,
);

/** Heart with a pulse line. */
const heart = (): string => art(
  `<path d="M55 90C20 66 10 46 18 30C26 16 46 18 55 32C64 18 84 16 92 30C100 46 90 66 55 90Z" fill="${P.brandRose}" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M22 52H42L48 40L58 64L64 52H88" stroke="${K}" stroke-width="${W}"/>`,
);

/** Report card with a tick and a grade. */
const report = (): string => art(
  `<rect x="22" y="8" width="66" height="84" fill="${P.paper}" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M34 26H76M34 40H76M34 54H58" stroke="${K}" stroke-width="2"/>` +
  `<circle cx="70" cy="68" r="14" fill="${P.blueFill}" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M63 69l5 5 9-11" stroke="${K}" stroke-width="2.5"/>`,
);

/* The lab's workbenches, one drawing each. */

/** An integral sign beside the slope of a line. */
const functions = (): string => art(
  `<path d="M46 12c-7-7-15-3-15 7v58c0 10-8 14-15 7" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M54 84H98V36Z" fill="${P.cream}" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M54 84L98 36" stroke="${P.blue}" stroke-width="3"/>`,
);

/** A small sieve: the primes stay, the rest are crossed out. */
const primes = (): string => {
  const prime = new Set(['0,0', '0,1', '1,0', '1,2']);
  let grid = '';
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    const x = 19 + c * 25;
    const y = 14 + r * 25;
    const isPrime = prime.has(`${r},${c}`);
    grid += `<rect x="${x}" y="${y}" width="22" height="22" fill="${isPrime ? P.blueFill : P.paper}" stroke="${K}" stroke-width="2"/>`;
    if (!isPrime) grid += `<path d="M${x + 5} ${y + 17}L${x + 17} ${y + 5}" stroke="${K}" stroke-width="2"/>`;
  }
  return art(grid);
};

/** A circle, a square and a tape of digits. */
const digits = (): string => art(
  `<circle cx="32" cy="30" r="19" fill="${P.cream}" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M13 30H51" stroke="${K}" stroke-width="2"/>` +
  `<rect x="62" y="12" width="34" height="34" fill="${P.blueFill}" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M62 46L96 12" stroke="${K}" stroke-width="2"/>` +
  `<rect x="10" y="62" width="90" height="26" fill="${P.paper}" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M20 71v8M28 69v12M36 73v4M44 69v12M52 71v8M60 73v4M68 69v12M76 71v8M84 73v4M92 71v8" stroke="${K}" stroke-width="2"/>`,
);

/** Brackets round four cells. */
const matrix = (): string => art(
  `<path d="M30 12H18V88H30M80 12H92V88H80" stroke="${K}" stroke-width="${W}"/>` +
  `<rect x="33" y="22" width="19" height="24" fill="${P.cream}" stroke="${K}" stroke-width="2"/>` +
  `<rect x="58" y="22" width="19" height="24" fill="${P.blueFill}" stroke="${K}" stroke-width="2"/>` +
  `<rect x="33" y="54" width="19" height="24" fill="${P.blueFill}" stroke="${K}" stroke-width="2"/>` +
  `<rect x="58" y="54" width="19" height="24" fill="${P.cream}" stroke="${K}" stroke-width="2"/>`,
);

/** A factor tree. */
const numbers = (): string => art(
  `<path d="M49 26L36 42M61 26L74 42M76 59L69 73M84 59L91 73" stroke="${K}" stroke-width="2"/>` +
  `<circle cx="55" cy="18" r="10" fill="${P.cream}" stroke="${K}" stroke-width="${W}"/>` +
  `<circle cx="30" cy="50" r="10" fill="${P.brandRose}" stroke="${K}" stroke-width="${W}"/>` +
  `<circle cx="80" cy="50" r="10" fill="${P.cream}" stroke="${K}" stroke-width="${W}"/>` +
  `<circle cx="66" cy="82" r="9" fill="${P.brandRose}" stroke="${K}" stroke-width="${W}"/>` +
  `<circle cx="94" cy="82" r="9" fill="${P.blueFill}" stroke="${K}" stroke-width="${W}"/>`,
);

/** Bars that grow faster and faster. */
const powers = (): string => art(
  `<rect x="14" y="72" width="22" height="16" fill="${P.cream}" stroke="${K}" stroke-width="${W}"/>` +
  `<rect x="44" y="56" width="22" height="32" fill="${P.blueFill}" stroke="${K}" stroke-width="${W}"/>` +
  `<rect x="74" y="24" width="22" height="64" fill="${P.brandRose}" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M8 88H102" stroke="${K}" stroke-width="${W}"/>` +
  `<path d="M14 60C40 58 58 40 70 12" stroke="${P.blue}" stroke-width="3" stroke-dasharray="1 7"/>`,
);

/** Two dice. */
const counting = (): string => {
  const dot = (x: number, y: number) => `<circle cx="${x}" cy="${y}" r="3" fill="${K}"/>`;
  return art(
    `<rect x="12" y="40" width="46" height="46" fill="${P.paper}" stroke="${K}" stroke-width="${W}"/>` +
    dot(24, 52) + dot(46, 52) + dot(35, 63) + dot(24, 74) + dot(46, 74) +
    `<g transform="rotate(14 80 34)"><rect x="62" y="16" width="36" height="36" fill="${P.blueFill}" stroke="${K}" stroke-width="${W}"/>${dot(72, 26)}${dot(88, 42)}</g>`,
  );
};

const ART = {
  calculator: keys,
  cooking: cup,
  build: ruler,
  money: receipt,
  loans: house,
  dates: calendar,
  health: heart,
  grades: report,
  school: pie,
  fractions: bar,
  lab: flask,
  discrete: follows,
  calc101: tangent,
  calc102: area,
  calc103: contours,
  // lab workbenches (calculus uses calc101)
  functions,
  primes,
  digits,
  matrix,
  numbers,
  powers,
  counting,
  // first-launch answers
  everyday: basket,
  homework: book,
  college: follows,
  teaching: pie,
} as const;

export type ArtKind = keyof typeof ART;
export const ART_KINDS = Object.keys(ART) as ArtKind[];

/** SVG string for a tool, course or first-launch answer. Unknown kinds get the calculator. */
export function tileArt(kind: string): string {
  return (ART[kind as ArtKind] ?? keys)();
}
