import { colorways, palette } from '../../design/tokens';
import { buyCopy, contrast, initialPreview, parseColorway, PIXEL_P, pixelRects, proColorways, readableOn, sealPoints } from '../paywallPlan';

describe('proColorways', () => {
  it('lists the five Pro colourways and not the free one', () => {
    const ids = proColorways();
    expect(ids).toHaveLength(5);
    expect(ids).not.toContain('zine');
    for (const id of ids) expect(colorways[id].pro).toBe(true);
  });
});

describe('parseColorway / initialPreview', () => {
  it('accepts a known id, a one-item list, and rejects the rest', () => {
    expect(parseColorway('mint', 'zine')).toBe('mint');
    expect(parseColorway(['slate', 'mint'], 'zine')).toBe('slate');
    expect(parseColorway('toString', 'zine')).toBe('zine');
    expect(parseColorway(undefined, 'zine')).toBe('zine');
    expect(parseColorway(7, 'zine')).toBe('zine');
  });
  it('previews the tapped Pro colourway, else the saved Pro one, else the first Pro one', () => {
    expect(initialPreview('butter', 'zine')).toBe('butter');
    expect(initialPreview(undefined, 'mint')).toBe('mint');
    expect(initialPreview(undefined, 'zine')).toBe(proColorways()[0]);
    expect(initialPreview('zine', 'zine')).toBe(proColorways()[0]);
  });
});

describe('contrast', () => {
  it('matches the known ratios', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 0);
    expect(contrast(palette.ink, palette.paper)).toBeGreaterThan(15);
  });
  it('picks the text colour that reads better on every Pro accent', () => {
    for (const id of proColorways()) {
      const bg = colorways[id].accent;
      const pick = readableOn(bg);
      const other = pick === palette.paper ? palette.ink : palette.paper;
      expect(contrast(pick, bg)).toBeGreaterThanOrEqual(contrast(other, bg));
    }
    // the butter accent is light: paper text on it would be hard to read
    expect(readableOn(colorways.butter.accent)).toBe(palette.ink);
  });
});

describe('buyCopy', () => {
  it('names plan and period for subscriptions, and plan only for the one-time offer', () => {
    expect(buyCopy('yearly')).toEqual({ key: 'paywall.buy', planKey: 'paywall.yearly', periodKey: 'paywall.perYear' });
    expect(buyCopy('monthly')).toEqual({ key: 'paywall.buy', planKey: 'paywall.monthly', periodKey: 'paywall.perMonth' });
    expect(buyCopy('lifetime')).toEqual({ key: 'paywall.buyOnce', planKey: 'paywall.lifetime', periodKey: null });
  });
});

describe('seal', () => {
  it('has two points per tooth, all inside the radius', () => {
    const pts = sealPoints(12, 11, 8.6, 12, 12).split(' ');
    expect(pts).toHaveLength(24);
    for (const p of pts) {
      const [x, y] = p.split(',').map(Number);
      expect(Math.hypot(x - 12, y - 12)).toBeLessThanOrEqual(11.01);
    }
  });
  it('draws the pixel P from one square per filled cell', () => {
    const filled = PIXEL_P.join('').split('').filter((c) => c === 'X').length;
    const rects = pixelRects(PIXEL_P, 2, 1, 1);
    expect(rects).toHaveLength(filled);
    expect(rects[0]).toEqual({ x: 1, y: 1, w: 2, h: 2 });
  });
});
