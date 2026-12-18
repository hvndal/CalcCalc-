import React, { createContext, useContext } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { motion } from '../design/tokens';
import { feel, type Feel } from '../feel/feel';
import { useMotionMode } from './Motion';
import { faceShift, pressPlan, type PressTier } from './motionPlan';

const APressable = Animated.createAnimatedComponent(Pressable);

/** 0 = up, 1 = fully pressed. A Card inside a <Press sink> reads this and sinks its face into its shadow. */
export const SinkCtx = createContext<SharedValue<number> | null>(null);

/**
 * The press value and its handlers. Down is quick and stepped (50 ms).
 * Tier 1 (keys: digits, operators): back up is a plain 50 ms step, no spring and no bounce.
 * Tier 2 (everything else): back up is one settle spring (motion.settle).
 * With Reduce Motion or in a screenshot build the value jumps; the pressed state is still shown.
 */
export function usePressMotion(kind: Feel = 'key', feelOnDown = true, tier: PressTier = 1) {
  const v = useSharedValue(0);
  const mode = useMotionMode();
  const plan = pressPlan(mode, tier);
  const onPressIn = () => {
    if (feelOnDown) feel(kind);
    v.set(plan.down === 'instant' ? 1 : withTiming(1, { duration: motion.tier1.durationMs, easing: Easing.steps(2) }));
  };
  const onPressOut = () => {
    v.set(
      plan.up === 'instant' ? 0
      : plan.up === 'spring' ? withSpring(0, { mass: motion.settle.mass, stiffness: motion.settle.stiffness, damping: motion.settle.damping })
      : withTiming(0, { duration: motion.tier1.durationMs, easing: Easing.steps(2) }),
    );
  };
  return { v, onPressIn, onPressOut };
}

/**
 * Animated style that moves a face down-right by `by` points when pressed. This is the visible hard-shadow offset
 * closing (rest to 0) with the shadow itself anchored to the table. Never blurred.
 */
export function useSinkStyle(v: SharedValue<number> | null, by: number) {
  return useAnimatedStyle(() => {
    const d = faceShift(by, by, v ? v.get() : 0, 0);
    return { transform: [{ translateX: d }, { translateY: d }] };
  });
}

interface Props extends Omit<PressableProps, 'style' | 'children'> {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** What the touch feels like. See src/feel/feel.ts. */
  kind?: Feel;
  /** The child is a Card: let its face sink into its own shadow instead of moving the whole thing. */
  sink?: boolean;
}

/** Every tappable thing that is not a keycap: it gives under the finger, ticks, and comes back. */
export function Press({ children, style, kind = 'open', sink, onPressIn, onPressOut, onPress, ...rest }: Props) {
  // The face gives at once, but the tick and the sound wait for a real press: these sit in scrolling lists,
  // and a touch that turns into a scroll must stay silent. (Keycaps answer on touch-down; see Key.)
  const m = usePressMotion(kind, false, 2);
  const nudge = useSinkStyle(sink ? null : m.v, motion.press.nudge);
  // the Pressable itself moves, so its children keep whatever layout its style gives them
  return (
    <APressable
      {...rest}
      onPress={onPress ? (e) => { feel(kind); onPress(e); } : undefined}
      onPressIn={(e) => { m.onPressIn(); onPressIn?.(e); }}
      onPressOut={(e) => { m.onPressOut(); onPressOut?.(e); }}
      style={[style, nudge]}
    >
      <SinkCtx.Provider value={sink ? m.v : null}>{children}</SinkCtx.Provider>
    </APressable>
  );
}

/** For a Card (or anything with a hard shadow): the style that sinks its face, when it sits in a <Press sink>. */
export function useSink(by: number) {
  return useSinkStyle(useContext(SinkCtx), by);
}
