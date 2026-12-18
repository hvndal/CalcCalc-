import { COIN_CAP, coinCount, coinDelayMs, coinOverflow, printDelayMs, zigzagLine, zigzagPath } from '../receiptPlan';

describe('receiptPlan', () => {
  it('draws one coin per person up to the cap', () => {
    expect(coinCount(1)).toBe(1);
    expect(coinCount(3)).toBe(3);
    expect(coinCount(COIN_CAP)).toBe(COIN_CAP);
    expect(coinCount(99)).toBe(COIN_CAP);
    expect(coinCount(0)).toBe(0);
    expect(coinCount(-2)).toBe(0);
    expect(coinCount(NaN)).toBe(0);
    expect(coinCount(2.9)).toBe(2);
  });

  it('counts the people the coins do not show', () => {
    expect(coinOverflow(3)).toBe(0);
    expect(coinOverflow(COIN_CAP)).toBe(0);
    expect(coinOverflow(COIN_CAP + 5)).toBe(5);
    expect(coinOverflow(NaN)).toBe(0);
  });

  it('prints a line every 45 ms and stops growing at the cap of the enter token', () => {
    expect(printDelayMs(0)).toBe(0);
    expect(printDelayMs(1)).toBe(45);
    expect(printDelayMs(3)).toBe(135);
    expect(printDelayMs(8)).toBe(360);
    expect(printDelayMs(40)).toBe(360);
    expect(printDelayMs(-1)).toBe(0);
  });

  it('drops coins 45 ms apart', () => {
    expect(coinDelayMs(0)).toBe(0);
    expect(coinDelayMs(2)).toBe(90);
    expect(coinDelayMs(100)).toBe(45 * (COIN_CAP - 1));
  });

  it('makes a zigzag edge that ends on a point at both sides', () => {
    const z = zigzagPath(100, 10, 6);
    expect(z.teeth).toBe(10);
    expect(z.d.startsWith('M0 0 L100 0')).toBe(true);
    expect(z.d.endsWith('Z')).toBe(true);
    expect(z.d).toContain('L95 6');
    expect(z.d).toContain('L0 0');
    const line = zigzagLine(100, 10, 6);
    expect(line.startsWith('M0 0 L5 6 L10 0')).toBe(true);
    expect(line.endsWith('L100 0')).toBe(true);
  });

  it('never makes a zigzag with no teeth', () => {
    expect(zigzagPath(3, 10, 6).teeth).toBe(1);
    expect(zigzagPath(50, 0, 6).teeth).toBe(50);
  });
});
