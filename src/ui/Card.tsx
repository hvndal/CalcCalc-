import React, { useEffect } from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';
import { geometry, motion } from '../design/tokens';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useTheme } from './theme';
import { SinkCtx } from './Press';
import { useMotionMode } from './Motion';
import { faceShift } from './motionPlan';
import { OnFill } from './Text';
import { GradientFill } from './Gradient';
import type { LinearSpec } from './gradientPlan';

interface Props extends ViewProps {
  fill?: string;
  shadow?: number;
  /** Picked up (dragged, held, or the answer): the hard shadow opens from its rest offset to motion.shadow.lift.card. */
  lift?: boolean;
  /** A gradient painted inside the border, under the content (the result card's sheen). `fill` stays the solid colour under it and still sets the text to dark ink. */
  gradient?: LinearSpec;
}

/** Flat fill, 2pt ink border, hard offset shadow — the CalcCalc card. */
export function Card({ fill, shadow = geometry.shadow.card, lift, gradient, style, children, ...rest }: Props) {
  const { t } = useTheme();
  const sinkV = React.useContext(SinkCtx); // set only when the card sits inside a <Press sink>
  const mode = useMotionMode();
  const lifted = useSharedValue(lift ? 1 : 0);
  useEffect(() => {
    const to = lift ? 1 : 0;
    // one settle spring (tier 2); with motion off the offset changes without travel
    lifted.set(mode === 'full'
      ? withSpring(to, { mass: motion.settle.mass, stiffness: motion.settle.stiffness, damping: motion.settle.damping })
      : to);
  }, [lift, mode, lifted]);
  const liftTo = shadow + (motion.shadow.lift.card - motion.shadow.rest.card);
  // The face moves; the shadow stays anchored to the table, so the box (and every layout around it) never changes size.
  // Pressed closes the offset to 0, lifted opens it to the lift offset. One style, because two transforms do not merge.
  const face = useAnimatedStyle(() => {
    const d = faceShift(shadow, liftTo, sinkV ? sinkV.get() : 0, lifted.get());
    return { transform: [{ translateX: d }, { translateY: d }] };
  });
  // Margins belong on the outer wrapper so the shadow layer moves with the card.
  const flat = StyleSheet.flatten(style) ?? {};
  const outer: Record<string, unknown> = { marginRight: shadow, marginBottom: shadow };
  const inner: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(flat)) (k.startsWith('margin') ? outer : inner)[k] = v;
  if (typeof flat.marginRight === 'number') outer.marginRight = flat.marginRight + shadow;
  if (typeof flat.marginBottom === 'number') outer.marginBottom = flat.marginBottom + shadow;
  return (
    <View style={outer}>
      <View
        pointerEvents="none"
        style={{ position: 'absolute', left: shadow, top: shadow, right: -shadow, bottom: -shadow, backgroundColor: t.shadow }}
      />
      <Animated.View
        {...rest}
        style={[{ backgroundColor: fill ?? t.surface, borderWidth: geometry.border, borderColor: t.border }, inner, face]}
      >
        {gradient ? <GradientFill spec={gradient} /> : null}
        <OnFill.Provider value={fill !== undefined}>{children}</OnFill.Provider>
      </Animated.View>
    </View>
  );
}
