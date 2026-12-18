import { motion } from '../../design/tokens';
import { backdropAlpha, dragOffset, faceShift, landPlan, liftOffset, motionMode, pressPlan, sheetStyle, shouldDismiss, visibleOffset } from '../motionPlan';

describe('motion mode', () => {
  it('screenshots hold still, then Reduce Motion, then calm, else full', () => {
    expect(motionMode({ reduced: true, calm: true, shot: true })).toBe('shot');
    expect(motionMode({ reduced: true, calm: true, shot: false })).toBe('reduced');
    expect(motionMode({ reduced: false, calm: true, shot: false })).toBe('calm');
    expect(motionMode({ reduced: false, calm: false, shot: false })).toBe('full');
  });
});

describe('press plan', () => {
  it('keys (tier 1) never spring, in any mode', () => {
    for (const m of ['full', 'calm', 'reduced', 'shot'] as const) expect(pressPlan(m, 1).up).not.toBe('spring');
  });
  it('other controls (tier 2) settle with one spring only at full motion', () => {
    expect(pressPlan('full', 2)).toEqual({ down: 'timing', up: 'spring' });
    expect(pressPlan('calm', 2).up).toBe('timing');
  });
  it('Reduce Motion and screenshots jump, so the pressed state is still shown', () => {
    expect(pressPlan('reduced', 1)).toEqual({ down: 'instant', up: 'instant' });
    expect(pressPlan('shot', 2)).toEqual({ down: 'instant', up: 'instant' });
  });
});

describe('hard shadow offset', () => {
  const { rest, lift } = motion.shadow;
  it('a key rests at 3 and closes to 0 when pressed', () => {
    expect(visibleOffset(rest.key, lift.key, 0, 0)).toBe(3);
    expect(visibleOffset(rest.key, lift.key, 1, 0)).toBe(0);
    expect(faceShift(rest.key, lift.key, 1, 0)).toBe(motion.tier1.translate);
  });
  it('a card rests at 5 and opens to 8 when lifted', () => {
    expect(visibleOffset(rest.card, lift.card, 0, 0)).toBe(5);
    expect(visibleOffset(rest.card, lift.card, 0, 1)).toBe(8);
    expect(liftOffset('card')).toBe(8);
  });
  it('the face never moves when nothing is pressed or lifted', () => {
    expect(faceShift(5, 8, 0, 0)).toBe(0);
  });
  it('tier 1 keeps the existing 3 pt in 50 ms', () => {
    expect(motion.tier1).toEqual({ translate: 3, durationMs: 50 });
    expect(motion.press.translate).toBe(motion.tier1.translate);
    expect(motion.press.durationMs).toBe(motion.tier1.durationMs);
  });
  it('the springs stay inside the brief (bounce at most 0.15 settle, 0.3 tell)', () => {
    expect(motion.settle.bounce).toBeLessThanOrEqual(0.15);
    expect(motion.tell.bounce).toBeLessThanOrEqual(0.3);
  });
});

describe('result landing', () => {
  it('travels only at full motion, fades under Reduce Motion, otherwise shows it', () => {
    expect(landPlan('full').kind).toBe('spring');
    expect(landPlan('reduced').kind).toBe('fade');
    expect(landPlan('reduced').fromY).toBe(0);
    expect(landPlan('calm')).toEqual({ kind: 'none', fromY: 0, fromOpacity: 1 });
    expect(landPlan('shot').kind).toBe('none');
  });
});

describe('sheet', () => {
  it('slides at full motion and fades otherwise', () => {
    expect(sheetStyle('full')).toBe('slide');
    for (const m of ['calm', 'reduced', 'shot'] as const) expect(sheetStyle(m)).toBe('fade');
  });
  it('ignores dragging up', () => {
    expect(dragOffset(-30)).toBe(0);
    expect(dragOffset(40)).toBe(40);
  });
  it('dismisses on a long drag or a quick flick, not a small slow one', () => {
    expect(shouldDismiss(200, 0)).toBe(true);
    expect(shouldDismiss(40, 1.5)).toBe(true);
    expect(shouldDismiss(40, 0.2)).toBe(false);
    expect(shouldDismiss(10, 3)).toBe(false);
  });
  it('the page behind dims with how much of the sheet is in view', () => {
    expect(backdropAlpha(0, 800, 1)).toBeCloseTo(0.45);
    expect(backdropAlpha(800, 800, 1)).toBe(0);
    expect(backdropAlpha(400, 800, 1)).toBeCloseTo(0.225);
    expect(backdropAlpha(0, 800, 0)).toBe(0);
    expect(backdropAlpha(2000, 800, 1)).toBe(0);
  });
});
