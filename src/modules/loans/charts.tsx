import React, { useEffect, useMemo } from 'react';
import { View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedProps, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { geometry, motion } from '../../design/tokens';
import { Text, useMotionMode, useTheme } from '../../ui';
import { pathOf, seriesPoints, stackWidths, type Pt } from './plan';
import type { Cents } from '../../engine/loans';

const ARect = Animated.createAnimatedComponent(Rect);

/** The rect that hides the part of a chart not drawn yet. It slides off to the right; at 1 it has no width. */
function coverProps(v: SharedValue<number>, w: number) {
  return () => {
    'worklet';
    const k = Math.min(Math.max(v.get(), 0), 1);
    return { x: k * w, width: w - k * w };
  };
}

/**
 * 0 = nothing drawn, 1 = drawn. Tier 3 (tell): one spring that may overshoot a little, so callers clamp it. It runs only
 * when motion is fully on; with Reduce Motion, calm or in a screenshot build the value is 1 from the first frame, and
 * that finished picture is the same one the spring ends on. `drawKey` draws it again. A touch finishes it (`finish`).
 */
function useReveal(drawKey: string) {
  const animate = useMotionMode() === 'full';
  const v = useSharedValue(animate ? 0 : 1);
  useEffect(() => {
    cancelAnimation(v);
    if (!animate) { v.set(1); return; }
    v.set(0);
    v.set(withSpring(1, { mass: motion.tell.mass, stiffness: motion.tell.stiffness, damping: motion.tell.damping }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawKey, animate]);
  const finish = () => { cancelAnimation(v); v.set(1); };
  return { v, finish };
}

const BAR_W = 320;
const BAR_H = 30;

/**
 * Principal against interest as one bar. The two parts are always drawn at their final width; a cover the colour of the card
 * slides off them from the left, so the end state of the animation is exactly the static picture (the cover has no width).
 * The numbers are in words and in the legend below.
 */
export function StackBar({ principal, interest, drawKey, label }: { principal: Cents; interest: Cents; drawKey: string; label: string }) {
  const { t, fill } = useTheme();
  const { v, finish } = useReveal(drawKey);
  const inner = BAR_W - 2 * geometry.border;
  const w = useMemo(() => stackWidths(principal, interest, inner), [principal, interest, inner]);
  const cover = useAnimatedProps(coverProps(v, BAR_W));
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      onTouchStart={finish}
      style={{ width: '100%', aspectRatio: BAR_W / BAR_H }}
    >
      <Svg width="100%" height="100%" viewBox={`0 0 ${BAR_W} ${BAR_H}`}>
        <Rect x={geometry.border} y={geometry.border} width={w.p} height={BAR_H - 2 * geometry.border} fill={fill} />
        <Rect x={geometry.border + w.p} y={geometry.border} width={w.i} height={BAR_H - 2 * geometry.border} fill={t.ink} />
        <ARect y={0} height={BAR_H} fill={fill} animatedProps={cover} />
        <Rect x={geometry.border / 2} y={geometry.border / 2} width={BAR_W - geometry.border} height={BAR_H - geometry.border} fill="none" stroke={t.border} strokeWidth={geometry.border} />
      </Svg>
    </View>
  );
}

/** The small key under a chart: a sample of each line or block, then its words. */
export function Swatch({ kind, text }: { kind: 'fill' | 'ink' | 'solid' | 'dashed'; text: string }) {
  const { t, fill, accent } = useTheme();
  return (
    <View accessible accessibilityLabel={text} style={{ flexDirection: 'row', alignItems: 'center', marginEnd: 14, minHeight: 28 }}>
      <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {kind === 'fill' || kind === 'ink' ? (
          <View style={{ width: 16, height: 16, borderWidth: geometry.borderThin, borderColor: t.border, backgroundColor: kind === 'fill' ? fill : t.ink }} />
        ) : (
          <Svg width={26} height={10}>
            <Line x1={1} y1={5} x2={25} y2={5} stroke={kind === 'dashed' ? accent : t.ink} strokeWidth={3} strokeDasharray={kind === 'dashed' ? '6 4' : undefined} />
          </Svg>
        )}
      </View>
      <Text variant="small" style={{ marginStart: 6 }}>{text}</Text>
    </View>
  );
}

const LINE_W = 320;
const LINE_H = 170;
const PAD = 14;

/**
 * Two lines over the years on one scale: a solid one and a dashed one (they differ by more than colour). An optional dot
 * on the solid line at `markYear`, with a thin vertical rule. Drawn left to right: both lines are always at full length
 * and a cover the colour of the chart slides off them, so the finished picture is the same without motion. One year is
 * one dot each.
 */
export function TwoLines({ solid, dashed, markYear, drawKey, label }: {
  solid: readonly number[]; dashed: readonly number[]; markYear: number | null; drawKey: string; label: string;
}) {
  const { t, accent } = useTheme();
  const { v, finish } = useReveal(drawKey);
  const [a, b] = useMemo(() => seriesPoints([solid, dashed], LINE_W, LINE_H, PAD), [solid, dashed]);
  const mark: Pt | null = markYear !== null && a[markYear - 1] ? a[markYear - 1] : null;
  const cover = useAnimatedProps(coverProps(v, LINE_W));
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      onTouchStart={finish}
      style={{ borderWidth: geometry.border, borderColor: t.border, backgroundColor: t.surface, aspectRatio: LINE_W / LINE_H, width: '100%' }}
    >
      <Svg width="100%" height="100%" viewBox={`0 0 ${LINE_W} ${LINE_H}`}>
        {mark ? <Line x1={mark.x} y1={0} x2={mark.x} y2={LINE_H} stroke={t.inkSoft} strokeWidth={1} opacity={0.6} /> : null}
        {b.length > 1 ? <Path d={pathOf(b)} fill="none" stroke={accent} strokeWidth={3.5} strokeDasharray="7 5" strokeLinejoin="round" /> : null}
        {a.length > 1 ? <Path d={pathOf(a)} fill="none" stroke={t.ink} strokeWidth={3.5} strokeLinejoin="round" /> : null}
        {a.length === 1 ? <Circle cx={a[0].x} cy={a[0].y} r={5} fill={t.ink} /> : null}
        {b.length === 1 ? <Circle cx={b[0].x} cy={b[0].y} r={5} fill={accent} stroke={t.border} strokeWidth={geometry.borderThin} /> : null}
        {mark && a.length > 1 ? <Circle cx={mark.x} cy={mark.y} r={5.5} fill={accent} stroke={t.border} strokeWidth={geometry.borderThin} /> : null}
        <ARect y={0} height={LINE_H} fill={t.surface} animatedProps={cover} />
      </Svg>
    </View>
  );
}
