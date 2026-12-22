import {
  KEY_HIGHLIGHT_HEIGHT, OAT, RAW_GRADIENTS, WHISPER_ALPHA, angleToPoints, background, backgroundWorstColors, equals, equalsText, hairline,
  heroNumberColor, keyHighlight, mix, opKey, over, paywallHero, pillFill, rawGradient, resultSheen, softSpecs, textPairings, tile, toLinearProps, worstContrast,
  type LinearSpec,
} from '../gradients';
import { colorways, palette, themes, type ColorwayId } from '../tokens';
import { contrast } from '../../ui/paywallPlan';

const CWS = Object.keys(colorways) as ColorwayId[];

function hue(hex: string): { h: number; s: number } {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  const s = mx === 0 ? 0 : d / mx; // chroma over value: near-whites count as unsaturated
  let h = 0;
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s };
}
const hueGap = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

describe('angleToPoints', () => {
  it('maps the angles the specs use to the box corners and edges', () => {
    expect(angleToPoints(90)).toEqual({ start: { x: 0, y: 0.5 }, end: { x: 1, y: 0.5 } });
    expect(angleToPoints(180)).toEqual({ start: { x: 0.5, y: 0 }, end: { x: 0.5, y: 1 } });
    expect(angleToPoints(135)).toEqual({ start: { x: 0, y: 0 }, end: { x: 1, y: 1 } });
    expect(angleToPoints(0)).toEqual({ start: { x: 0.5, y: 1 }, end: { x: 0.5, y: 0 } });
    expect(angleToPoints(270)).toEqual({ start: { x: 1, y: 0.5 }, end: { x: 0, y: 0.5 } });
  });
  it('never returns -0', () => {
    for (const a of [0, 45, 90, 135, 180, 225, 270, 315]) {
      const { start, end } = angleToPoints(a);
      for (const v of [start.x, start.y, end.x, end.y]) expect(Object.is(v, -0)).toBe(false);
    }
  });
  it('gives the same direction as the Figma handle of every JSON entry that states one (vectors, not anchors)', () => {
    const withSvg = RAW_GRADIENTS.filter((g) => g.svg && g.angleDeg !== undefined);
    expect(withSvg.length).toBeGreaterThan(10);
    for (const g of withSvg) {
      const { start, end } = angleToPoints(g.angleDeg!);
      expect(end.x - start.x).toBeCloseTo(g.svg!.x2 - g.svg!.x1, 1);
      expect(end.y - start.y).toBeCloseTo(g.svg!.y2 - g.svg!.y1, 1);
    }
  });
  it('turns a spec into expo-linear-gradient props with matching colours and locations', () => {
    const spec = resultSheen('zine');
    const p = toLinearProps(spec);
    expect(p.colors).toHaveLength(spec.stops.length);
    expect(p.locations).toEqual(spec.stops.map((s) => s.pos));
    expect(p.start.y).toBeLessThan(p.end.y);
  });
  it('keeps alpha stops as rgba', () => {
    expect(toLinearProps(keyHighlight('paper')).colors).toEqual(['rgba(255,255,255,0.55)', 'rgba(255,255,255,0)']);
  });
});

describe('soft light rules', () => {
  const all = (): { name: string; spec: LinearSpec }[] => softSpecs();
  it('lists every spec for every colourway', () => {
    expect(all().length).toBeGreaterThanOrEqual(CWS.length * 7);
  });
  it('has at least three stops everywhere (so nothing steps), except the 4 pt key highlight band', () => {
    for (const { name, spec } of all()) expect([name, spec.stops.length >= 3]).toEqual([name, true]);
  });
  it('stops are ordered, 0 to 1', () => {
    for (const { name, spec } of all()) {
      expect(spec.stops[0].pos).toBe(0);
      expect(spec.stops[spec.stops.length - 1].pos).toBe(1);
      spec.stops.forEach((s, i) => { if (i) expect([name, s.pos > spec.stops[i - 1].pos]).toEqual([name, true]); });
    }
  });
  it('is one hue per gradient: no two saturated stops more than 30 degrees apart (no pink-to-blue); the = key may sweep 60', () => {
    for (const { name, spec } of all()) {
      const hs = spec.stops.filter((s) => s.alpha > 0).map((s) => hue(s.hex)).filter((x) => x.s > 0.1);
      // the = key is the one colourful gradient: it may sweep through about 55 degrees of neighbouring hues
      const limit = /\/equals/.test(name) ? 60 : 30;
      for (const a of hs) for (const b of hs) expect([name, hueGap(a.h, b.h) <= limit]).toEqual([name, true]);
    }
  });
  it('the page is mostly white: the glow is white, the vignette is oat, the whisper is at most 12%', () => {
    for (const cw of CWS) {
      const b = background(cw, 'paper');
      expect(b.base).toBe(palette.paper);
      expect(b.glow.stops[0].hex).toBe('#FFFFFF');
      expect(b.glow.stops[0].alpha).toBe(0.6);
      expect(b.vignette.stops[3].hex).toBe(OAT);
      expect(b.whisper.alpha).toBeLessThanOrEqual(0.12);
      expect(b.whisper.hex).toBe(colorways[cw].fill);
      expect(b.glow.stops.length).toBeGreaterThanOrEqual(3);
      expect(b.vignette.stops.length).toBeGreaterThanOrEqual(3);
      // paper to a slightly deeper oat, never far from paper: the vignette's strongest colour stays within a few units of paper
      const strongest = over(OAT, b.vignette.stops[3].alpha, palette.paper);
      expect(contrast(strongest, palette.paper)).toBeLessThan(1.15);
    }
    expect(WHISPER_ALPHA.paper).toBe(0.1);
  });
  it('the = key is the colourful one: a sweep through neighbouring hues of the accent (zine: azure, blue, violet), never pink', () => {
    const e = equals('zine', 'paper');
    expect(e.stops).toHaveLength(3);
    const hues = e.stops.map((s) => hue(s.hex).h);
    expect(hueGap(hues[0], hues[2])).toBeGreaterThan(30);
    for (const h of hues) expect(hueGap(h, hue(palette.blue).h)).toBeLessThan(60);
  });
  it('the selected pill is the fill into a slightly lighter fill', () => {
    const p = pillFill(colorways.zine.fill);
    expect(p.stops[0].hex).toBe(colorways.zine.fill);
    expect(contrast(p.stops[0].hex, p.stops[2].hex)).toBeLessThan(1.25);
  });
  it('the result card is near-white paper into a barely warmer paper', () => {
    const s = resultSheen('zine');
    expect(s.stops[0].hex).toBe(palette.paperLift);
    expect(contrast(s.stops[0].hex, s.stops[s.stops.length - 1].hex)).toBeLessThan(1.3);
  });
  it('key highlight is the 4 pt white band from 55% to 0, quieter in night, and the JSON entry is untouched', () => {
    expect(KEY_HIGHLIGHT_HEIGHT).toBe(4);
    expect(keyHighlight('paper').stops.map((s) => s.alpha)).toEqual([0.55, 0]);
    expect(keyHighlight('carbon').stops[0].alpha).toBeLessThan(0.55);
    expect(rawGradient('key/highlight').stops![0].alpha).toBe(0.55);
  });
});

describe('colourways follow', () => {
  it('every spec differs between colourways that differ', () => {
    expect(opKey(colorways.mint.fill)).not.toEqual(opKey(colorways.zine.fill));
    expect(equals('butter', 'paper')).not.toEqual(equals('zine', 'paper'));
    expect(resultSheen('slate')).not.toEqual(resultSheen('zine'));
    expect(paywallHero('mint')).not.toEqual(paywallHero('zine'));
    expect(hairline('slate')).not.toEqual(hairline('zine'));
    expect(background('mint', 'paper').whisper.hex).not.toBe(background('zine', 'paper').whisper.hex);
    expect(tile('#FAD4B4')).not.toEqual(tile('#C5E3F6'));
  });
});

describe('docs/design/gradients.json version 2', () => {
  it('states version 2 and carries the soft specs, equal to what the code produces', () => {
    const raw = require('../../../docs/design/gradients.json');
    expect(raw.version).toBe(2);
    const soft = raw.soft as { name: string; angleDeg?: number; stops?: { hex: string; alpha: number; pos: number }[] }[];
    for (const { name, spec } of softSpecs()) {
      const j = soft.find((e) => e.name === name);
      expect([name, !!j]).toEqual([name, true]);
      expect(j!.angleDeg).toBe(spec.angleDeg);
      expect(j!.stops).toEqual(spec.stops);
    }
  });
  it('marks the pink-to-blue riso, aurora, old sheen, old hero and old equals entries superseded', () => {
    for (const g of RAW_GRADIENTS.filter((x) => /^(riso\/|aurora\/|result-card\/sheen|key\/equals|paywall\/hero|hairline\/zine|inline\/mint\/(pro-card|result-card-sheen|key-face-dark|calm-switch-stroke)|mint\/key-equals)/.test(x.name))) {
      expect([g.name, (g as { superseded?: boolean }).superseded]).toEqual([g.name, true]);
    }
    expect((rawGradient('key/highlight') as { superseded?: boolean }).superseded).toBeUndefined();
  });
});

describe('JSON contrast claims (all entries, superseded ones included: they are still true of their own colours)', () => {
  const claims = RAW_GRADIENTS.flatMap((g) => (g.contrast ?? []).map((c) => ({ g: g.name, c }))).filter(({ g, c }) => g !== 'glass/tint' && c.text && c.backdropStops?.length && c.required !== undefined);
  it('has claims to check', () => expect(claims.length).toBeGreaterThan(30));
  it.each(claims.map(({ g, c }) => [`${g}: ${c.on}`, c] as const))('%s', (_n, c) => {
    const worst = worstContrast(c.text!, c.backdropStops!);
    expect(worst).toBeGreaterThanOrEqual(c.required! - 0.005);
    if (c.worstRatio !== undefined) expect(Math.abs(worst - c.worstRatio)).toBeLessThan(0.02);
  });
});

describe('glass tint (alpha composited)', () => {
  it('ink on the 55% and 70% lift over every backdrop in the JSON passes 4.5', () => {
    const g = rawGradient('glass/tint');
    for (const c of g.contrast!) {
      const alpha = c.on.includes('70') ? 0.7 : 0.55;
      for (const b of c.backdropStops!) expect(contrast(palette.ink, over(palette.paperLift, alpha, b))).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('every text-on-gradient pairing the app draws passes against its worst stop', () => {
  const pairs = textPairings();
  it('covers all six colourways in both themes', () => {
    expect(pairs.length).toBeGreaterThan(300);
    for (const cw of CWS) for (const th of ['paper', 'carbon']) expect(pairs.some((p) => p.name.startsWith(`${cw}/${th}: label on equals`))).toBe(true);
  });
  it('passes (4.5:1 text, 3:1 graphics; 7:1 for ink)', () => {
    const failing = pairs.map((p) => ({ p, r: worstContrast(p.fg, p.backdrop) })).filter(({ p, r }) => r < p.min);
    expect(failing.map(({ p, r }) => `${p.name} ${r.toFixed(2)} < ${p.min}`)).toEqual([]);
  });
  it('the equals text colour is the theme\'s own onAccent, so the key needs no new text rule', () => {
    expect(equalsText('paper')).toBe(themes.paper.onAccent);
    expect(equalsText('carbon')).toBe(themes.carbon.onAccent);
  });
  it('the page worst colours include the strongest glow, vignette and whisper', () => {
    expect(backgroundWorstColors(background('zine', 'paper'))).toHaveLength(6);
    for (const cw of CWS) for (const c of backgroundWorstColors(background(cw, 'paper'))) expect(contrast(palette.ink, c)).toBeGreaterThanOrEqual(7);
  });
  it('the hero number colour is the deep ink', () => expect(heroNumberColor('zine')).toBe('#2B37B8'));
  it('mix and over behave', () => {
    expect(mix('#000000', '#FFFFFF', 0.5)).toBe('#808080');
    expect(over('#FFFFFF', 0, '#102030')).toBe('#102030');
    expect(over('#FFFFFF', 1, '#102030')).toBe('#FFFFFF');
    expect(tile('#FAD4B4').stops[2].hex).toBe('#FAD4B4');
  });
});

describe('the bundled copy of gradients.json', () => {
  it('is identical to the documented one (the app imports src/design, the design docs live in docs/design)', () => {
    expect(require('../gradients.json')).toEqual(require('../../../docs/design/gradients.json'));
  });
});
