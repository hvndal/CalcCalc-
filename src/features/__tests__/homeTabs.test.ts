import { HOME_TABS, glyphNeedsSymbolFace, glyphOf, indicatorAt, indicatorTargets, isSpaceTab, plusTrial, tabTools, toolCount } from '../homeTabs';
import { MODULES } from '../../modules/registry';
import type { PlanOffer } from '../../entitlements/types';

const offer = (o: Partial<PlanOffer> & Pick<PlanOffer, 'id'>): PlanOffer => ({ priceString: 'x', price: 1, trialEligible: false, ...o });

describe('home tabs', () => {
  it('has the four Figma tabs, spaces first', () => {
    expect(HOME_TABS).toEqual(['everyday', 'study', 'kitchen', 'build']);
    expect(isSpaceTab('study')).toBe(true);
    expect(isSpaceTab('kitchen')).toBe(false);
  });
  it('a space lists what homeTools gave it', () => {
    expect(tabTools('everyday', ['calculator', 'money'], ['calculator', 'money', 'cooking'])).toEqual(['calculator', 'money']);
  });
  it('kitchen and build list their module only when it exists', () => {
    expect(tabTools('kitchen', [], ['cooking', 'build'])).toEqual(['cooking']);
    expect(tabTools('build', [], ['cooking', 'build'])).toEqual(['build']);
    expect(tabTools('kitchen', [], ['build'])).toEqual([]);
  });
  it('every module has a glyph, and symbol glyphs ask for the symbol face', () => {
    for (const m of MODULES) expect(glyphOf(m.id).length).toBeGreaterThan(0);
    expect(glyphNeedsSymbolFace('∫')).toBe(true);
    expect(glyphNeedsSymbolFace('1/2')).toBe(false);
  });
  it('counts never show more than the total', () => {
    expect(toolCount(5, 11)).toEqual({ shown: 5, total: 11 });
    expect(toolCount(6, 4)).toEqual({ shown: 6, total: 6 });
  });
});

describe('indicator', () => {
  it('is ready only when every tab is measured', () => {
    expect(indicatorTargets([]).ready).toBe(false);
    expect(indicatorTargets([{ x: 0, w: 90 }, undefined]).ready).toBe(false);
    expect(indicatorTargets([{ x: 0, w: 90 }, { x: 98, w: 70 }]).ready).toBe(true);
  });
  it('interpolates position and width, clamped to the ends', () => {
    const xs = [0, 100, 200];
    const ws = [90, 70, 80];
    expect(indicatorAt(0, xs, ws)).toEqual({ x: 0, w: 90 });
    expect(indicatorAt(0.5, xs, ws)).toEqual({ x: 50, w: 80 });
    expect(indicatorAt(2, xs, ws)).toEqual({ x: 200, w: 80 });
    expect(indicatorAt(2.3, xs, ws)).toEqual({ x: 200, w: 80 });
    expect(indicatorAt(-0.2, xs, ws)).toEqual({ x: 0, w: 90 });
    expect(indicatorAt(0, [5], [9])).toEqual({ x: 5, w: 9 });
  });
});

describe('plus trial', () => {
  it('shows nothing with no offers', () => {
    expect(plusTrial([])).toEqual({ eligible: false, description: null });
  });
  it('shows nothing when the store says not eligible', () => {
    expect(plusTrial([offer({ id: 'yearly' }), offer({ id: 'monthly', trialEligible: true })])).toEqual({ eligible: false, description: null });
  });
  it('uses the store description when there is one', () => {
    expect(plusTrial([offer({ id: 'yearly', trialEligible: true, trialDescription: ' 7 days free ' })])).toEqual({ eligible: true, description: '7 days free' });
  });
  it('is eligible without inventing a length when the store gave none', () => {
    expect(plusTrial([offer({ id: 'monthly', trialEligible: true })])).toEqual({ eligible: true, description: null });
  });
  it('ignores a lifetime offer', () => {
    expect(plusTrial([offer({ id: 'lifetime', trialEligible: true })]).eligible).toBe(false);
  });
});
