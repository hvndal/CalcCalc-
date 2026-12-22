import { fractionOf, nudgeValue, snapValue, tickValues, valueAtX } from '../dragBarMath';

describe('drag bar maths', () => {
  test('snapping rounds to the step and stays on the track', () => {
    expect(snapValue(17.4, 0, 40, 1)).toBe(17);
    expect(snapValue(17.5, 0, 40, 1)).toBe(18);
    expect(snapValue(-5, 0, 40, 1)).toBe(0);
    expect(snapValue(99, 0, 40, 1)).toBe(40);
    expect(snapValue(0.3, 0, 1, 0.1)).toBe(0.3);
    expect(snapValue(7.26, 0, 20, 0.25)).toBe(7.25);
    expect(snapValue(5, 0, 0, 1)).toBe(0);
  });
  test('fraction and position', () => {
    expect(fractionOf(10, 0, 40)).toBe(0.25);
    expect(fractionOf(-1, 0, 40)).toBe(0);
    expect(fractionOf(50, 0, 40)).toBe(1);
    expect(valueAtX(100, 200, 0, 40, 1)).toBe(20);
    expect(valueAtX(-30, 200, 0, 40, 1)).toBe(0);
    expect(valueAtX(900, 200, 0, 40, 1)).toBe(40);
    expect(valueAtX(10, 0, 0, 40, 1)).toBe(0);
  });
  test('nudging keeps to the ends', () => {
    expect(nudgeValue(18, 1, 0, 40, 1)).toBe(19);
    expect(nudgeValue(0, -1, 0, 40, 1)).toBe(0);
    expect(nudgeValue(40, 1, 0, 40, 5)).toBe(40);
  });
  test('ticks', () => {
    expect(tickValues(0, 40, 10)).toEqual([0, 10, 20, 30, 40]);
    expect(tickValues(0, 1, 0.25)).toEqual([0, 0.25, 0.5, 0.75, 1]);
    expect(tickValues(0, 1000, 1)).toHaveLength(40);
    expect(tickValues(5, 5, 1)).toEqual([]);
  });
});
