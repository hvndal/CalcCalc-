import React, { useContext, useEffect, useId } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedProps, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { ClipPath, Defs, Ellipse, Path, Rect } from 'react-native-svg';
import { geometry, motion, palette } from '../design/tokens';
import { useMotionMode } from './Motion';
import { OnFill } from './Text';
import { useTheme } from './theme';
import { cupPlan, type CupKind } from './cupLevel';

const ARect = Animated.createAnimatedComponent(Rect);

// Drawn in a 28 by 32 box. The inside of the cup runs from y 6 (brim) to y 28 (bottom); the spoon's bowl from 4 to 18.
const CUP = { top: 6, bottom: 28, body: 'M4 6 L24 6 L22 28 L6 28 Z', handle: 'M24 10 Q31 10 30 17 Q29 22 23 22' };
const SPOON = { top: 4, bottom: 18 };

/**
 * One measuring cup or spoon, drawn in SVG, filled to `level` (0..1). When the level changes the liquid rises or falls
 * with one settle spring (tier 2). With Reduce Motion, calm or in a screenshot build it jumps to the level. The
 * picture is decoration: the amount is always written beside it, so it is hidden from screen readers.
 */
export function Cup({ kind, level, size = 30 }: { kind: CupKind; level: number; size?: number }) {
  const { t, accent } = useTheme();
  const mode = useMotionMode();
  const onFill = useContext(OnFill);
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const lv = Math.min(1, Math.max(0, level));
  const v = useSharedValue(lv);
  useEffect(() => {
    v.set(mode === 'full'
      ? withSpring(lv, { mass: motion.settle.mass, stiffness: motion.settle.stiffness, damping: motion.settle.damping })
      : lv);
  }, [lv, mode, v]);
  const span = kind === 'cup' ? CUP : SPOON;
  const room = span.bottom - span.top;
  // a spring that overshoots 1 or dips under 0 would draw outside the cup: clamp the liquid to the inside
  const liquid = useAnimatedProps(() => {
    const p = Math.min(1, Math.max(0, v.get()));
    return { y: span.bottom - room * p, height: room * p + 0.5 };
  });
  const ink = onFill ? palette.ink : t.border;
  return (
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ width: size, height: size * (32 / 28) }}>
      <Svg width="100%" height="100%" viewBox="0 0 28 32">
        <Defs>
          <ClipPath id={`in${id}`}>{kind === 'cup' ? <Path d={CUP.body} /> : <Ellipse cx={14} cy={11} rx={9} ry={7} />}</ClipPath>
        </Defs>
        <ARect x={0} width={28} fill={accent} clipPath={`url(#in${id})`} animatedProps={liquid} />
        {kind === 'cup' ? (
          <>
            <Path d={CUP.body} fill="none" stroke={ink} strokeWidth={geometry.border} strokeLinejoin="miter" />
            <Path d={CUP.handle} fill="none" stroke={ink} strokeWidth={geometry.border} />
          </>
        ) : (
          <>
            <Ellipse cx={14} cy={11} rx={9} ry={7} fill="none" stroke={ink} strokeWidth={geometry.border} />
            <Path d="M14 18 L14 30" fill="none" stroke={ink} strokeWidth={geometry.border + 1} strokeLinecap="square" />
          </>
        )}
      </Svg>
    </View>
  );
}

/** A row of cups or spoons for an amount ("1 1/2 cups" is a full cup and a half cup), or nothing for a unit without one. */
export function CupRow({ qty, unit }: { qty: number | null | undefined; unit: string | null | undefined }) {
  const plan = cupPlan(qty, unit);
  if (!plan) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginStart: 8 }}>
      {plan.levels.map((l, i) => <Cup key={i} kind={plan.kind} level={l} size={plan.kind === 'cup' ? 26 : 22} />)}
    </View>
  );
}
