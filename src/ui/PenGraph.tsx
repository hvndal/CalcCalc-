import React, { useEffect, useMemo } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, ClipPath, Defs, G, Line, Path, Rect } from 'react-native-svg';
import { geometry } from '../design/tokens';
import { useMotionMode } from './Motion';
import { useTheme } from './theme';
import { areaPath, curvePath, dashFor, evalCoeffs, plotWindow, toScreenX, toScreenY } from './penPath';

const APath = Animated.createAnimatedComponent(Path);
const W = 320;
const H = 180;
const BOX = { w: W, h: H };
const DRAW_MS = 600;

export interface PenCurve {
  /** Polynomial coefficients, lowest power first. */
  coeffs: readonly number[];
  /** 'ink' is the main curve; 'accent' is the second one (the derivative, the integral, the tangent) drawn beneath it. */
  tone: 'ink' | 'accent';
  /** Wait this long before drawing (ms). */
  delayMs?: number;
}

interface Props {
  curves: readonly PenCurve[];
  /** Shade the area under the first curve between these x values; it fades in after the curve is drawn. */
  area?: { lo: number; hi: number };
  /** Mark the point on the first curve at this x (the tangent point). */
  point?: number;
  /** x values the picture must include (tangent point, integral limits). */
  anchors?: readonly number[];
  /** The graph is drawn again whenever this changes. Give it something that settles (see useSettled). */
  drawKey: string;
  accessibilityLabel: string;
}

/** 0 = not drawn yet, 1 = drawn. `stop` (1) shows the end state at once. */
function useDraw(drawKey: string, delayMs: number, durationMs: number, animate: boolean, stop: SharedValue<number>) {
  const v = useSharedValue(animate ? 0 : 1);
  useEffect(() => {
    stop.set(0);
    if (!animate) { v.set(1); return; }
    v.set(0);
    v.set(withDelay(delayMs, withTiming(1, { duration: durationMs, easing: Easing.out(Easing.cubic) })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawKey, animate]);
  return v;
}

function Stroke({ d, length, color, drawKey, delayMs, animate, stop, width }: {
  d: string; length: number; color: string; drawKey: string; delayMs: number; animate: boolean; stop: SharedValue<number>; width: number;
}) {
  const dash = dashFor(length);
  const v = useDraw(drawKey, delayMs, DRAW_MS, animate, stop);
  // the dash pattern is one dash and one gap, each longer than the path: sliding it reveals the line from its start like a pen
  const props = useAnimatedProps(() => ({ strokeDashoffset: dash * (1 - (stop.get() === 1 ? 1 : v.get())) }));
  return (
    <APath
      d={d}
      fill="none"
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray={[dash, dash]}
      animatedProps={props}
    />
  );
}

function Shade({ d, color, drawKey, delayMs, animate, stop }: { d: string; color: string; drawKey: string; delayMs: number; animate: boolean; stop: SharedValue<number> }) {
  const v = useDraw(drawKey, delayMs, 300, animate, stop);
  const props = useAnimatedProps(() => ({ fillOpacity: 0.28 * (stop.get() === 1 ? 1 : v.get()) }));
  return <APath d={d} fill={color} animatedProps={props} />;
}

/**
 * A plotted polynomial, drawn like a pen stroke over 600 ms (strokeDashoffset on an SVG path). The second curve (the
 * derivative, the integral or the tangent) is drawn in the accent colour a moment after the first; an area fades in
 * last. A touch anywhere on the graph finishes it at once. With Reduce Motion, calm or in a screenshot build the graph
 * is simply the finished picture. The picture is a drawing of numbers already written below it, so it is one labelled image.
 */
export function PenGraph({ curves, area, point, anchors = [], drawKey, accessibilityLabel }: Props) {
  const { t, accent } = useTheme();
  const mode = useMotionMode();
  const animate = mode === 'full';
  const stop = useSharedValue(0);
  const first = curves[0]?.coeffs;
  const main = useMemo(() => first ?? [0], [first]);
  const anchorKey = anchors.join(',');
  const win = useMemo(() => plotWindow(main, anchors), [main, anchorKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const paths = useMemo(() => curves.map((c) => curvePath(c.coeffs, win, BOX)), [curves, win]);
  const y0 = toScreenY(0, win, BOX);
  const x0 = toScreenX(0, win, BOX);
  const shade = useMemo(() => (area ? areaPath(main, area.lo, area.hi, win, BOX) : null), [area, main, win]);
  const dot = point !== undefined && Number.isFinite(point)
    ? { x: toScreenX(point, win, BOX), y: toScreenY(evalCoeffs(main, point), win, BOX) }
    : null;
  const lastDelay = curves.reduce((m, c) => Math.max(m, (c.delayMs ?? 0) + DRAW_MS), 0);
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      onTouchStart={() => stop.set(1)}
      style={{ borderWidth: geometry.border, borderColor: t.border, backgroundColor: t.surface, aspectRatio: W / H, width: '100%' }}
    >
      <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>
        <Defs>
          <ClipPath id="penClip"><Rect x={0} y={0} width={W} height={H} /></ClipPath>
        </Defs>
        {/* the axes, thin and quiet */}
        {y0 >= 0 && y0 <= H ? <Line x1={0} y1={y0} x2={W} y2={y0} stroke={t.inkSoft} strokeWidth={1} opacity={0.6} /> : null}
        {x0 >= 0 && x0 <= W ? <Line x1={x0} y1={0} x2={x0} y2={H} stroke={t.inkSoft} strokeWidth={1} opacity={0.6} /> : null}
        {/* a curve that runs off the picture is cut at its edge */}
        <G clipPath="url(#penClip)">
        {shade ? <Shade d={shade} color={accent} drawKey={drawKey} delayMs={lastDelay} animate={animate} stop={stop} /> : null}
        {/* the accent curves go under the main one */}
        {curves.map((c, i) => (c.tone === 'accent'
          ? <Stroke key={`a${i}`} d={paths[i].d} length={paths[i].length} color={accent} drawKey={drawKey} delayMs={c.delayMs ?? 0} animate={animate} stop={stop} width={3} />
          : null))}
        {curves.map((c, i) => (c.tone === 'ink'
          ? <Stroke key={`k${i}`} d={paths[i].d} length={paths[i].length} color={t.ink} drawKey={drawKey} delayMs={c.delayMs ?? 0} animate={animate} stop={stop} width={3.5} />
          : null))}
        </G>
        {dot ? <Circle cx={dot.x} cy={dot.y} r={5} fill={accent} stroke={t.border} strokeWidth={geometry.borderThin} /> : null}
      </Svg>
    </View>
  );
}
