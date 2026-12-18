import { LAST_STEP, backStep, counterOf, dotSize, exitLabel, halftoneDots, nextStep, slideOf, startStep, withDefaults } from '../onboardingPlan';
import { renews, trialCopy } from '../paywallOffer';
import type { PlanOffer } from '../../entitlements/types';

const offer = (o: Partial<PlanOffer> & Pick<PlanOffer, 'id'>): PlanOffer => ({ priceString: '$1', price: 1, trialEligible: false, ...o });

describe('onboarding flow', () => {
  it('has three slides and a counter only on them', () => {
    expect([1, 2, 3].map(slideOf)).toEqual(['maths', 'ink', 'calm']);
    expect(slideOf(0)).toBeNull();
    expect(slideOf(4)).toBeNull();
    expect(counterOf(1)).toEqual({ n: 1, total: 3 });
    expect(counterOf(3)).toEqual({ n: 3, total: 3 });
    expect(counterOf(4)).toBeNull();
  });
  it('moves within 1 to the last step', () => {
    expect(nextStep(3)).toBe(4);
    expect(nextStep(LAST_STEP)).toBe(LAST_STEP);
    expect(backStep(1)).toBe(1);
    expect(backStep(4)).toBe(3);
  });
  it('opens at the questions when editing, at the logo otherwise', () => {
    expect(startStep(true)).toBe(4);
    expect(startStep(false)).toBe(0);
  });
  it('labels the exit chip', () => {
    expect(exitLabel(1)).toBe('skip');
    expect(exitLabel(2)).toBe('skip');
    expect(exitLabel(3)).toBe('later');
    expect(exitLabel(4)).toBe('later');
  });
  it('draws dots 30 x 10 lit and 10 x 10 otherwise', () => {
    expect(dotSize(true)).toEqual({ w: 30, h: 10 });
    expect(dotSize(false)).toEqual({ w: 10, h: 10 });
  });
  it('never leaves who or level unset', () => {
    expect(withDefaults({ who: null, level: null })).toEqual({ who: 'me', level: 'adult' });
    expect(withDefaults({ who: 'child', level: 'primary' })).toEqual({ who: 'child', level: 'primary' });
    expect(withDefaults({ who: 'child', level: null })).toEqual({ who: 'child', level: 'adult' });
  });
});

describe('halftone', () => {
  it('stays inside the circle and shrinks toward the rim', () => {
    const dots = halftoneDots(100, 10);
    expect(dots.length).toBeGreaterThan(100);
    expect(dots.every((d) => Math.hypot(d.x, d.y) < 100)).toBe(true);
    const mid = dots.find((d) => d.x === 0 && d.y === 0)!;
    const edge = [...dots].sort((a, b) => Math.hypot(b.x, b.y) - Math.hypot(a.x, a.y))[0];
    expect(mid.r).toBeGreaterThan(edge.r);
  });
});

describe('trial wording', () => {
  it('is hidden without an eligible introductory offer', () => {
    expect(trialCopy(undefined)).toBeNull();
    expect(trialCopy(offer({ id: 'yearly' }))).toBeNull();
    expect(trialCopy(offer({ id: 'lifetime', trialEligible: true }))).toBeNull();
  });
  it('shows for an eligible renewing plan, with the store description when there is one', () => {
    expect(trialCopy(offer({ id: 'yearly', trialEligible: true }))).toEqual({ key: 'paywall.trial', trial: null });
    expect(trialCopy(offer({ id: 'monthly', trialEligible: true, trialDescription: ' 7 days free ' }))).toEqual({ key: 'paywall.trialFor', trial: '7 days free' });
    expect(trialCopy(offer({ id: 'monthly', trialEligible: true, trialDescription: '  ' }))).toEqual({ key: 'paywall.trial', trial: null });
  });
  it('renews for subscriptions only', () => {
    expect(renews('yearly')).toBe(true);
    expect(renews('monthly')).toBe(true);
    expect(renews('lifetime')).toBe(false);
  });
});
