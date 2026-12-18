import { flightOffset, shadowAt, TRAVEL, travelFrame, travelKind } from '../answerTravel';

describe('travelKind', () => {
  it('travels only with full motion', () => {
    expect(travelKind('full')).toBe('tell');
    expect(travelKind('reduced')).toBe('fade');
    expect(travelKind('calm')).toBe('none');
    expect(travelKind('shot')).toBe('none');
  });
});

describe('travelFrame', () => {
  it('starts on the expression line, small and half see-through', () => {
    expect(travelFrame(0, 'tell', -120)).toEqual({ opacity: 0.6, translateY: -120, scale: 0.5 });
  });
  it('lands at 1.08 where the flight ends', () => {
    const f = travelFrame(1, 'tell', -120);
    expect(f.scale).toBeCloseTo(1.08, 10);
    expect(f.translateY).toBeCloseTo(0, 10);
    expect(f.opacity).toBe(1);
  });
  it('settles to exactly 1 at rest', () => {
    expect(travelFrame(TRAVEL.rest, 'tell', -120)).toEqual({ opacity: 1, translateY: 0, scale: 1 });
  });
  it('moves forward through the flight: bigger, lower, more solid', () => {
    const a = travelFrame(0.25, 'tell', -100);
    const b = travelFrame(0.75, 'tell', -100);
    expect(b.scale).toBeGreaterThan(a.scale);
    expect(b.translateY).toBeGreaterThan(a.translateY);
    expect(b.opacity).toBeGreaterThan(a.opacity);
  });
  it('a spring that overshoots the rest stays near 1', () => {
    expect(travelFrame(2.05, 'tell', -100).scale).toBeCloseTo(0.996, 3);
  });
  it('Reduce Motion fades only: no scale, no travel', () => {
    for (const v of [0, 0.5, 1, 1.5, 2]) {
      const f = travelFrame(v, 'fade', -100);
      expect(f.scale).toBe(1);
      expect(f.translateY).toBe(0);
    }
    expect(travelFrame(0, 'fade', -100).opacity).toBeCloseTo(0.2, 10);
    expect(travelFrame(2, 'fade', -100).opacity).toBe(1);
  });
  it('with motion off the end state is the only state', () => {
    for (const v of [0, 1, 2]) expect(travelFrame(v, 'none', -100)).toEqual({ opacity: 1, translateY: 0, scale: 1 });
  });
  it('matches the storyboard numbers', () => {
    expect(TRAVEL.fromScale).toBe(0.5);
    expect(TRAVEL.overshoot).toBe(1.08);
    expect(TRAVEL.fadeMs).toBe(120);
    expect(TRAVEL.flightMs).toBeLessThan(250);
  });
});

describe('shadowAt', () => {
  it('grows 0 to 5 during the flight and stays', () => {
    expect(shadowAt(0, 'tell')).toBe(0);
    expect(shadowAt(0.5, 'tell')).toBe(2.5);
    expect(shadowAt(1, 'tell')).toBe(5);
    expect(shadowAt(2, 'tell')).toBe(5);
    expect(shadowAt(1.6, 'tell')).toBe(5);
  });
  it('is the resting 5 without travel', () => {
    expect(shadowAt(0, 'fade')).toBe(5);
    expect(shadowAt(0, 'none')).toBe(5);
  });
});

describe('flightOffset', () => {
  const o = { lineY: 0, lineH: 40, cardY: 52, cardPad: 16, labelH: 44, childH: 60 };
  it('starts the answer on the expression line (negative = above its rest)', () => {
    // line centre 20, answer centre 52 + 16 + 44 + 30 = 142
    expect(flightOffset(o)).toBe(-122);
  });
  it('is never positive and never absurd', () => {
    expect(flightOffset({ ...o, lineY: 500 })).toBe(0);
    expect(flightOffset({ ...o, cardY: 5000 })).toBe(-320);
  });
});
