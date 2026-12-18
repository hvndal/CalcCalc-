import { GLASS_LIMIT, canAdvance, createGlassSlots, dotWidth, glassTint, shouldRenderGlass, slideX, tabGeometry } from '../glassPlan';

const ok = { platform: 'ios', api: true, liquid: true, reduceTransparency: false };

describe('shouldRenderGlass', () => {
  it('draws glass only when everything agrees', () => {
    expect(shouldRenderGlass(ok)).toBe(true);
  });
  it('is flat on web and android', () => {
    expect(shouldRenderGlass({ ...ok, platform: 'web' })).toBe(false);
    expect(shouldRenderGlass({ ...ok, platform: 'android' })).toBe(false);
  });
  it('is flat when the API check fails or the effect is missing', () => {
    expect(shouldRenderGlass({ ...ok, api: false })).toBe(false);
    expect(shouldRenderGlass({ ...ok, liquid: false })).toBe(false);
  });
  it('is flat when Reduce Transparency is on or still unknown', () => {
    expect(shouldRenderGlass({ ...ok, reduceTransparency: true })).toBe(false);
    expect(shouldRenderGlass({ ...ok, reduceTransparency: null })).toBe(false);
  });
});

describe('createGlassSlots', () => {
  it('stops at the limit and frees a slot on release', () => {
    const s = createGlassSlots();
    for (let i = 0; i < GLASS_LIMIT; i++) expect(s.claim(`a${i}`)).toBe(true);
    expect(s.claim('extra')).toBe(false);
    expect(s.count()).toBe(GLASS_LIMIT);
    s.release('a0');
    expect(s.claim('extra')).toBe(true);
  });
  it('tells subscribers when a slot is taken or freed, and has() reports it', () => {
    const s = createGlassSlots(1);
    const seen: boolean[] = [];
    const off = s.subscribe(() => seen.push(s.has('a')));
    s.claim('a');
    s.release('a');
    s.release('a'); // nothing to free: no event
    off();
    s.claim('a');
    expect(seen).toEqual([true, false]);
  });
  it('claiming twice with the same id does not use a second slot', () => {
    const s = createGlassSlots(2);
    expect(s.claim('x')).toBe(true);
    expect(s.claim('x')).toBe(true);
    expect(s.count()).toBe(1);
  });
});

describe('glassTint', () => {
  it('adds a low alpha to a 6 digit hex', () => {
    expect(glassTint('#5465F6')).toBe('#5465F62E');
    expect(glassTint('#5465f6', 1)).toBe('#5465F6FF');
    expect(glassTint('#5465f6', 0)).toBe('#5465F600');
  });
  it('clamps the strength and refuses other formats', () => {
    expect(glassTint('#5465F6', 5)).toBe('#5465F6FF');
    expect(glassTint('blue')).toBeUndefined();
    expect(glassTint('#abc')).toBeUndefined();
  });
});

describe('tabGeometry and slideX', () => {
  it('splits the width into equal tabs around the rules', () => {
    const g = tabGeometry(302, 2, 2);
    expect(g.tabWidth).toBe(150);
    expect(g.x(0)).toBe(0);
    expect(g.x(1)).toBe(152);
  });
  it('never goes negative or divides by zero', () => {
    expect(tabGeometry(0, 0, 2).tabWidth).toBe(0);
  });
  it('flips direction in right-to-left layouts', () => {
    expect(slideX(1, 20, false)).toBe(20);
    expect(slideX(1, 20, true)).toBe(-20);
    expect(slideX(0.5, 20, false)).toBe(10);
  });
});

describe('onboarding helpers', () => {
  it('makes the active dot wider', () => {
    expect(dotWidth(true)).toBeGreaterThan(dotWidth(false));
  });
  it('needs an answer on the who and level steps only', () => {
    expect(canAdvance(1, { who: null, level: null })).toBe(false);
    expect(canAdvance(1, { who: 'me', level: null })).toBe(true);
    expect(canAdvance(2, { who: 'me', level: null })).toBe(false);
    expect(canAdvance(2, { who: null, level: 'adult' })).toBe(true);
    expect(canAdvance(3, { who: null, level: null })).toBe(true);
    expect(canAdvance(4, { who: null, level: null })).toBe(true);
  });
});
