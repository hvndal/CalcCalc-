import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, View, type AccessibilityActionEvent } from 'react-native';
import { useTranslation } from 'react-i18next';
import Svg, { Line, Path } from 'react-native-svg';
import Animated, {
  Easing, ReduceMotion, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import type { Rat } from '../engine/rat';
import type { Precision } from '../features/build';
import {
  betweenTicks, gridUnits, labelStep, pickWindowStart, rulerPlan, snapInches, snapped, stepBuzz, tickDen, tickHeight,
  tickLabel, unitsOf, visibleTicks, windowSteps, type BuzzState,
} from '../features/ruler';
import { motion } from '../design/tokens';
import { feel } from '../feel/feel';
import { useMotionMode } from './Motion';
import { Text } from './Text';
import { useTheme } from './theme';
import { useBox, useLatest } from './useLatest';

// Layout of the ruler, top to bottom (points). The ticks stand on BASE; numbers sit under them; the rounding arrow under that.
const PAD = 14;
const HEIGHT = 146;
const BASE = 100;
const ROW_TOTAL = 22; // top of the total bracket
const ROW_PARTS = 46; // top of the two end-to-end segments
const HIT = 44;
// the drag handler reads the clock here, outside the component, so rendering stays pure
const nowMs = () => Date.now();

interface Props {
  /** The first length, the second with its operator folded in (so total = a + b; null when blank), and the total. */
  a: Rat;
  b: Rat | null;
  total: Rat;
  /** The operator: flipping it replays the slide. */
  op: '+' | '-';
  den: Precision;
  /** The readout in words ("5 ft 3 3/8 in"): what a screen reader says for the cursor. */
  valueText: string;
  /** The cursor was moved (drag or accessibility action) to this snapped length. The screen rewrites its fields. */
  onTarget: (target: Rat) => void;
}

/**
 * The living ruler (brief 7.1). Ticks at 1, 1/2, 1/4 ... 1/32 with taller ticks for larger fractions, only the window
 * around the bracket drawn. The bracket runs from 0 to the total and ends in a cursor you can drag; it snaps to the
 * chosen precision with one selection haptic per tick, at most about 20 a second. Two lengths lie end to end; the second
 * slides to join the first (subtract slides it back over it) and the total lands. Decorative to a screen reader: the
 * readout carries the value, and only the cursor is exposed, as an adjustable.
 *
 * Motion (tier 3 for the draw and the slide, tier 2 for following a change): `full` draws the ticks then the bracket in
 * 300 ms; Reduce Motion fades in with no travel; calm and screenshot builds show the end state. Dragging the cursor
 * is direct tracking and always works. A touch on the ruler finishes any animation at once.
 */
export function Ruler({ a, b, total, op, den, valueText, onTarget }: Props) {
  const { t } = useTranslation();
  const { t: th, accent } = useTheme();
  const mode = useMotionMode();
  const plan = rulerPlan(mode);
  const [width, setWidth] = useState(0);

  const tDen = tickDen(den);
  const steps = windowSteps(den);
  const hasB = b !== null;
  const totalIn = unitsOf(total, 1);
  const aIn = unitsOf(a, 1);
  const bEndIn = hasB ? unitsOf(a.add(b), 1) : aIn;

  // the window: keeps its place while the bracket stays in it, and is frozen while the cursor is dragged
  const [win, setWin] = useState<{ tDen: number; start: number } | null>(null);
  const [freeze, setFreeze] = useState<number | null>(null);
  const points = [unitsOf(total, tDen), ...(hasB ? [unitsOf(a, tDen)] : [])];
  const picked = pickWindowStart(win && win.tDen === tDen ? win.start : null, points, steps);
  const start = freeze ?? picked;
  if (freeze === null && (!win || win.tDen !== tDen || win.start !== picked)) setWin({ tDen, start: picked });

  const usable = Math.max(width - 2 * PAD, 1);
  const ppu = usable / steps; // points per tick step
  const ppi = ppu * tDen; // points per inch
  const px = (units: number) => PAD + (units - start) * ppu;

  // ---- animated values: positions in inches, so a change of precision does not change what they mean
  const draw = useSharedValue(plan.appear === 'none' ? 1 : 0);
  const slide = useSharedValue(plan.slide && hasB ? 0 : 1);
  const zoom = useSharedValue(1);
  const endV = useSharedValue(totalIn);
  const aV = useSharedValue(aIn);
  const bV = useSharedValue(bEndIn);
  const zeroV = useSharedValue(0);

  const [isDragging, setDragging] = useBox(false);
  useEffect(() => { setDragging(freeze !== null); }, [freeze, setDragging]);

  // the bracket follows the total with one settle spring (tier 2); while dragging it tracks the finger
  useEffect(() => {
    const go = (v: SharedValue<number>, to: number) => {
      if (isDragging() || plan.follow === 'jump') { cancelAnimation(v); v.set(to); }
      else v.set(withSpring(to, { mass: motion.settle.mass, stiffness: motion.settle.stiffness, damping: motion.settle.damping }));
    };
    go(endV, totalIn); go(aV, aIn); go(bV, bEndIn);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [totalIn, aIn, bEndIn]);

  // ticks first, then the bracket, in about 300 ms (once, when the ruler appears)
  useEffect(() => {
    if (plan.appear === 'draw') draw.set(withTiming(1, { duration: 300, easing: Easing.out(Easing.cubic) }));
    else if (plan.appear === 'fade') draw.set(withTiming(1, { duration: 150, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.Never }));
    else draw.set(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // the second segment slides to join the first: when it first appears and every time the operator flips (tier 3)
  const slideFirst = useRef(true);
  useEffect(() => {
    const first = slideFirst.current;
    slideFirst.current = false;
    if (!hasB || !plan.slide) { cancelAnimation(slide); slide.set(1); return; }
    slide.set(0);
    slide.set(withDelay(first ? 300 : 0, withSpring(1, { mass: motion.tell.mass, stiffness: motion.tell.stiffness, damping: motion.tell.damping })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasB, op]);

  // a new precision rescales the ticks with a settle spring (tier 2)
  const zoomFirst = useRef(true);
  useEffect(() => {
    if (zoomFirst.current) { zoomFirst.current = false; return; }
    if (plan.follow !== 'spring') { zoom.set(1); return; }
    zoom.set(0);
    zoom.set(withSpring(1, { mass: motion.settle.mass, stiffness: motion.settle.stiffness, damping: motion.settle.damping }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [den]);

  const fade = plan.appear === 'fade';
  const finish = () => { cancelAnimation(draw); draw.set(1); cancelAnimation(slide); slide.set(1); };

  const rootStyle = useAnimatedStyle(() => ({ opacity: fade ? draw.get() : 1, transform: [{ scaleX: 0.94 + 0.06 * Math.min(Math.max(zoom.get(), 0), 1.4) }] }));
  const ticksStyle = useAnimatedStyle(() => ({ opacity: plan.appear === 'draw' ? Math.min(1, draw.get() / 0.4) : 1 }));
  // 0 until the ticks are in, then 1 as the bracket is drawn
  const bracketProgress = (): number => {
    'worklet';
    return plan.appear === 'draw' ? Math.min(1, Math.max(0, (draw.get() - 0.4) / 0.6)) : 1;
  };

  // the total bracket and the cursor appear once the ticks are in and, with two lengths, once the second segment has joined
  const totalProgress = (): number => {
    'worklet';
    return bracketProgress() * (hasB && plan.slide ? Math.min(1, slide.get()) : 1);
  };

  // ---- the cursor
  const getLatest = useLatest({ total, den, ppi, onTarget, start, steps, tDen });
  const [getGrab, setGrab] = useBox(0);
  const [getBuzz, setBuzz] = useBox<BuzzState>({ units: 0, lastMs: -1e9 });
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false, // the scroll view must not steal a drag in progress
    onPanResponderGrant: () => {
      const l = getLatest();
      setGrab(unitsOf(l.total, 1));
      setBuzz({ units: gridUnits(snapped(l.total, l.den), l.den), lastMs: -1e9 });
      setDragging(true);
      setFreeze(l.start);
    },
    onPanResponderMove: (_e, g) => {
      const l = getLatest();
      if (!isDragging()) return;
      // the cursor stays inside the window it was picked up in (frozen, so l.start is that window)
      const lo = l.start / l.tDen;
      const hi = (l.start + l.steps) / l.tDen;
      const x = Math.min(hi, Math.max(lo, getGrab() + g.dx / l.ppi));
      const target = snapInches(x, l.den);
      const units = gridUnits(target, l.den);
      const r = stepBuzz(getBuzz(), units, nowMs());
      setBuzz(r.state);
      if (r.buzz) feel('select');
      if (units !== gridUnits(snapped(l.total, l.den), l.den)) l.onTarget(target);
    },
    onPanResponderRelease: () => { setDragging(false); setFreeze(null); },
    onPanResponderTerminate: () => { setDragging(false); setFreeze(null); },
  }), [getLatest, getGrab, setGrab, getBuzz, setBuzz, isDragging, setDragging]);

  const nudge = (dir: 1 | -1) => {
    const base = snapped(total, den);
    const step = snapInches(1 / den, den); // exactly one tick
    feel('select');
    onTarget(dir === 1 ? base.add(step) : base.sub(step));
  };
  const onAction = (e: AccessibilityActionEvent) => {
    if (e.nativeEvent.actionName === 'increment') nudge(1);
    else if (e.nativeEvent.actionName === 'decrement') nudge(-1);
  };

  // ---- what to draw
  const ticks = width > 0 ? visibleTicks(start, steps, tDen) : [];
  const every = labelStep(tDen, ppu);
  const between = betweenTicks(total, den);
  const snappedTotal = snapped(total, den);
  const xExact = px(unitsOf(total, tDen));
  const xSnap = px(unitsOf(snappedTotal, tDen));
  const cursorX = Math.min(Math.max(xSnap, 0), Math.max(width, 0));
  const startIn = start / tDen;
  const winLoIn = startIn;
  const zeroOff = px(0) < PAD - 1;

  const ink = th.ink;
  return (
    <View
      onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}
      onTouchStart={finish}
      style={{ height: HEIGHT, width: '100%' }}
    >
      {width > 0 ? (
        <>
          {/* decorative to a screen reader: the readout carries the value */}
          <Animated.View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width, height: HEIGHT, overflow: 'hidden' }, rootStyle]}>
            <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width, height: HEIGHT }, ticksStyle]}>
              <Svg width={width} height={HEIGHT}>
                <Line x1={0} x2={width} y1={BASE} y2={BASE} stroke={ink} strokeWidth={2} />
                {ticks.map((k) => (
                  <Line key={k.units} x1={px(k.units)} x2={px(k.units)} y1={BASE} y2={BASE - tickHeight(k.level)} stroke={ink} strokeWidth={k.level === 0 ? 2 : 1.5} />
                ))}
                {zeroOff ? (
                  // zero is off to the left: a small break mark on the bracket's row says so
                  <Path d={`M ${PAD + 2} ${ROW_TOTAL - 4} L ${PAD + 8} ${ROW_TOTAL + 14} M ${PAD + 8} ${ROW_TOTAL - 4} L ${PAD + 14} ${ROW_TOTAL + 14}`} stroke={ink} strokeWidth={2} strokeLinecap="round" fill="none" />
                ) : null}
                {between ? (
                  // a hand-drawn arrow from the rounded-to note up to the tick the value was rounded to
                  <Path
                    d={`M ${arrowFrom(xSnap, width)} ${BASE + 40} Q ${xSnap + (xSnap < width / 2 ? 9 : -9) + 1} ${BASE + 27} ${xSnap + 0.5} ${BASE + 21} M ${xSnap + 0.5} ${BASE + 21} L ${xSnap + (xSnap < width / 2 ? 6 : -6)} ${BASE + 26} M ${xSnap + 0.5} ${BASE + 21} L ${xSnap - 1} ${BASE + 29}`}
                    stroke={ink} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" fill="none"
                  />
                ) : null}
              </Svg>
              {ticks.filter((k) => k.units % every === 0).map((k) => {
                const x = px(k.units);
                if (x < 6 || x > width - 6) return null;
                return (
                  <Text key={k.units} variant="micro" tone="soft" numberOfLines={1} style={{ position: 'absolute', top: BASE + 4, left: x - 30, width: 60, textAlign: 'center' }}>
                    {tickLabel(k.units, tDen)}
                  </Text>
                );
              })}
              {between ? (
                <>
                  {/* the exact value: a small ring between the ticks */}
                  <View style={{ position: 'absolute', left: xExact - 4, top: BASE - 4, width: 8, height: 8, borderRadius: 4, borderWidth: 2, borderColor: ink, backgroundColor: th.surface }} />
                  <Text
                    variant="small"
                    tone="soft"
                    numberOfLines={1}
                    style={xSnap < width / 2
                      ? { position: 'absolute', top: BASE + 30, left: Math.min(xSnap + 14, Math.max(width - 140, 0)) }
                      : { position: 'absolute', top: BASE + 30, right: Math.max(width - xSnap + 14, 0) }}
                  >
                    {t('build.roundedTo', { den })}
                  </Text>
                </>
              ) : null}
            </Animated.View>

            {/* the bracket from 0 to the total, and the segments end to end when there are two lengths */}
            <Span fromV={zeroV} toV={endV} kind="bracket" top={ROW_TOTAL} height={14} color={ink} border={ink} start={start} ppu={ppu} tDen={tDen} pad={PAD} progress={totalProgress} />
            {hasB ? (
              <>
                <Span fromV={zeroV} toV={aV} kind="bar" top={ROW_PARTS} height={14} color={accent} border={ink} start={start} ppu={ppu} tDen={tDen} pad={PAD} progress={bracketProgress} />
                <Span fromV={aV} toV={bV} kind="bar" top={ROW_PARTS} height={14} color={th.surface} border={ink} start={start} ppu={ppu} tDen={tDen} pad={PAD} progress={bracketProgress} slideV={slide} windowLoIn={winLoIn} />
              </>
            ) : null}
            <Cursor endV={endV} top={ROW_TOTAL - 20} base={BASE} color={accent} ink={ink} start={start} ppu={ppu} tDen={tDen} pad={PAD} progress={totalProgress} />
          </Animated.View>

          {/* the one thing a screen reader meets: the cursor, adjustable by swiping up or down */}
          <View
            {...pan.panHandlers}
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel={t('build.cursor')}
            accessibilityHint={t('build.cursorHint', { den })}
            accessibilityValue={{ text: valueText }}
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            onAccessibilityAction={onAction}
            style={{ position: 'absolute', top: 0, height: BASE, width: HIT, left: Math.min(Math.max(cursorX - HIT / 2, 0), Math.max(width - HIT, 0)) }}
          />
        </>
      ) : null}
    </View>
  );
}

/** Where the rounding arrow's tail starts: a little to the side of the tick, toward the room there is. */
function arrowFrom(x: number, width: number): number {
  return x < width / 2 ? x + 22 : x - 22;
}

interface SpanProps {
  fromV: SharedValue<number>;
  toV: SharedValue<number>;
  kind: 'bracket' | 'bar';
  top: number;
  height: number;
  color: string;
  border: string;
  start: number;
  ppu: number;
  tDen: number;
  pad: number;
  /** 0..1: how much of the span is drawn (the bracket growing out of zero). */
  progress: () => number;
  /** The second segment: while below 1 it sits at the window's left edge and slides to its place. */
  slideV?: SharedValue<number>;
  windowLoIn?: number;
}

/** A stretch of the ruler between two lengths (in inches): a bracket (open at the top) or a filled bar. */
function Span({ fromV, toV, kind, top, height, color, border, start, ppu, tDen, pad, progress, slideV, windowLoIn }: SpanProps) {
  const st = useAnimatedStyle(() => {
    let f = fromV.get();
    let e = toV.get();
    if (slideV) {
      const lo0 = Math.min(f, e);
      const off = (1 - Math.min(1, slideV.get())) * ((windowLoIn ?? 0) - lo0);
      f += off; e += off;
    }
    const lo = Math.min(f, e);
    const hi = Math.max(f, e);
    const x0 = pad + (lo * tDen - start) * ppu;
    const w = (hi - lo) * tDen * ppu * progress();
    return { left: x0, width: Math.max(w, 0) };
  });
  const base = { position: 'absolute' as const, top, height };
  return kind === 'bracket'
    ? <Animated.View style={[base, { borderColor: border, borderLeftWidth: 2, borderRightWidth: 2, borderBottomWidth: 2 }, st]} />
    : <Animated.View style={[base, { backgroundColor: color, borderColor: border, borderWidth: 2 }, st]} />;
}

interface CursorProps {
  endV: SharedValue<number>;
  top: number;
  base: number;
  color: string;
  ink: string;
  start: number;
  ppu: number;
  tDen: number;
  pad: number;
  progress: () => number;
}

/** The end of the bracket: a hairline down to the ticks with a square knob on top. */
function Cursor({ endV, top, base, color, ink, start, ppu, tDen, pad, progress }: CursorProps) {
  const st = useAnimatedStyle(() => ({
    left: pad + (endV.get() * tDen - start) * ppu - 8,
    opacity: progress(),
  }));
  return (
    <Animated.View style={[{ position: 'absolute', top, width: 16, height: base - top }, st]}>
      <View style={{ width: 16, height: 16, backgroundColor: color, borderColor: ink, borderWidth: 2 }} />
      <View style={{ width: 2, flex: 1, marginStart: 7, backgroundColor: ink }} />
    </Animated.View>
  );
}
