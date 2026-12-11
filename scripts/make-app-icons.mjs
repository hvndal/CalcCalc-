// Draws the Pro app icons: the main icon's drawing, recoloured once per colourway.
// Each gets a light and a dark picture (1024 px, no alpha) and a small preview for Settings.
// The tinted picture is the main icon's, since a tinted icon has no colour of its own.
//
//   node scripts/make-app-icons.mjs
//
// Needs Playwright's Chromium (already on the build machine) and python3 with Pillow.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'assets/brand/icons');
const previews = join(root, 'assets/icons');

const PAPER = '#F9F8F4';
const light = { ink: '#1C1B1A', card: PAPER, hi: PAPER, dot: PAPER, curve: '#BD7848' };
const dark = { bg: '#232226', ink: '#0B0B0D', card: '#E9E1BF', hi: '#F2EFE9', dot: '#F2EFE9', curve: '#BD7848' };

/** bg, area (the shaded part of the little chart), line, big C, small c. */
export const ICONS = {
  Blueprint: {
    light: { ...light, bg: '#5465F6', area: '#C9D1FA', line: '#5465F6', big: PAPER, small: '#C9D1FA', hi: '#C9D1FA' },
    dark: { ...dark, area: '#C9D1FA', line: '#4A5AE8', big: '#6A79FF', small: '#C9D1FA' },
  },
  Strawberry: {
    light: { ...light, bg: '#ECC7D1', area: '#ECC7D1', line: '#D9577A', big: '#D9577A', small: PAPER },
    dark: { ...dark, area: '#ECC7D1', line: '#D9577A', big: '#E0668A', small: '#ECC7D1' },
  },
  Mint: {
    light: { ...light, bg: '#D4E7D9', area: '#D4E7D9', line: '#3E9A6B', big: '#3E9A6B', small: '#F9F2D3' },
    dark: { ...dark, area: '#D4E7D9', line: '#3E9A6B', big: '#4DAE7C', small: '#D4E7D9' },
  },
  Butter: {
    light: { ...light, bg: '#F7E08A', area: '#F7E08A', line: '#E5A000', big: '#E5A000', small: PAPER },
    dark: { ...dark, area: '#F7E08A', line: '#E5A000', big: '#F0B21E', small: '#F9F2D3' },
  },
  Slate: {
    light: { ...light, bg: '#D9DEE4', area: '#D9DEE4', line: '#5B6B7F', big: '#5B6B7F', small: PAPER },
    dark: { ...dark, area: '#D9DEE4', line: '#5B6B7F', big: '#7C8DA3', small: '#D9DEE4' },
  },
};

const BIG = 'M781.2 377.9A190 190 0 1 0 781.2 632.1L723.2 579.9A112 112 0 1 1 723.2 430.1Z';
const BIG_HI = 'M741.6 384.0A158 158 0 1 0 741.6 626.0L732.6 615.3A144 144 0 1 1 732.6 394.7Z';
const SMALL = 'M530.3 469.7A135 135 0 1 0 530.3 650.3L488.0 612.2A78 78 0 1 1 488.0 507.8Z';
const SMALL_HI = 'M499.0 471.7A112 112 0 1 0 499.0 648.3L492.2 639.6A101 101 0 1 1 492.2 480.4Z';

/** The same drawing as assets/brand/icon.svg, with the colours as parameters. */
export function svg(c) {
  const edge = `stroke="${c.ink}" stroke-width="13" stroke-linejoin="round"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><rect width="1024" height="1024" fill="${c.bg}"/>
<g transform="translate(660 96) rotate(7)"><rect x="16" y="16" width="270" height="320" fill="${c.ink}"/><rect width="270" height="320" fill="${c.card}" stroke="${c.ink}" stroke-width="8"/><path d="M150 214V96C170 84 196 78 226 76V214Z" fill="${c.area}" stroke="${c.ink}" stroke-width="5" stroke-linejoin="round"/>
<g fill="none" stroke="${c.ink}" stroke-width="7" stroke-linecap="round"><path d="M40 40V214H232"/><path d="M40 204C104 204 104 82 226 76" stroke="${c.curve}"/></g>
<path d="M70 196L170 52" stroke="${c.line}" stroke-width="7" stroke-linecap="round"/><circle cx="113" cy="134" r="13" fill="${c.dot}" stroke="${c.ink}" stroke-width="6"/>
<path d="M214 40c-9-9-19-4-19 10v40c0 14-10 19-19 10" transform="translate(-118 -4)" fill="none" stroke="${c.ink}" stroke-width="7" stroke-linecap="round"/></g>
<g transform="translate(-58 40) rotate(-5 540 540) translate(540 540) scale(1.22) translate(-540 -540)"><clipPath id="lo"><rect x="380" y="560" width="200" height="200"/></clipPath>
<g transform="translate(12 12)" fill="${c.ink}" ${edge}><path d="${BIG}"/><path d="${SMALL}"/></g>
<path d="${BIG}" fill="${c.big}" ${edge}/><path d="${BIG_HI}" fill="${c.hi}"/><path d="${SMALL}" fill="${c.small}" ${edge}/><path d="${SMALL_HI}" fill="${c.hi === c.small ? c.card : c.hi}"/>
<g clip-path="url(#lo)"><path d="${BIG}" fill="${c.big}" ${edge}/><path d="${BIG_HI}" fill="${c.hi}"/></g></g></svg>`;
}

function loadPlaywright() {
  for (const t of [root + '/', '/opt/node-tools/', '/usr/lib/node_modules/', '/usr/local/lib/node_modules/']) {
    try { return createRequire(t)('playwright'); } catch { /* next */ }
  }
  throw new Error('playwright not found (npm i -D playwright, or set NODE_PATH)');
}

async function main() {
  const { chromium } = loadPlaywright();
  mkdirSync(out, { recursive: true });
  mkdirSync(previews, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1024, height: 1024 }, deviceScaleFactor: 1 });
  const made = [];
  for (const [name, looks] of Object.entries(ICONS)) {
    for (const [look, colours] of Object.entries(looks)) {
      const base = `${name.toLowerCase()}${look === 'dark' ? '-dark' : ''}`;
      const text = svg(colours);
      writeFileSync(join(out, `${base}.svg`), text);
      await page.setContent(`<body style="margin:0">${text}</body>`);
      await page.screenshot({ path: join(out, `${base}.png`), clip: { x: 0, y: 0, width: 1024, height: 1024 } });
      made.push(join(out, `${base}.png`));
    }
  }
  await browser.close();
  // Store icons must not carry an alpha channel; the previews are 180 px copies of the light pictures.
  const py = `
import sys
from PIL import Image
out, previews, files = sys.argv[1], sys.argv[2], sys.argv[3:]
for f in files:
    im = Image.open(f).convert('RGB')
    assert im.size == (1024, 1024), f
    im.save(f, optimize=True)
    if not f.endswith('-dark.png'):
        im.resize((180, 180), Image.LANCZOS).save(previews + '/' + f.split('/')[-1], optimize=True)
Image.open(out + '/../icon-1024.png').convert('RGB').resize((180, 180), Image.LANCZOS).save(previews + '/zine.png', optimize=True)
`;
  execFileSync('python3', ['-c', py, out, previews, ...made], { stdio: 'inherit' });
  console.log(`made ${made.length} icons in assets/brand/icons and ${Object.keys(ICONS).length + 1} previews in assets/icons`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
