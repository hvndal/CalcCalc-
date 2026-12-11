import React, { createContext, useContext } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import { motion } from '../design/tokens';
import { feel, type Feel } from '../feel/feel';

const APressable = Animated.createAnimatedComponent(Pressable);

/** 0 = up, 1 = fully pressed. A Card inside a <Press sink> reads this and sinks its face into its shadow. */
export const SinkCtx = createContext<SharedValue<number> | null>(null);

/** The press value and its handlers: down is quick and stepped, up bounces back once. Print-like, not floaty. */
export function usePressMotion(kind: Feel = 'key', feelOnDown = true) {
  const v = useSharedValue(0);
  const still = useReducedMotion();
  const onPressIn = () => {
    if (feelOnDown) feel(kind);
    v.set(still ? 1 : withTiming(1, { duration: motion.press.durationMs, easing: Easing.steps(2) }));
  };
  const onPressOut = () => {
    v.set(still ? 0 : withSequence(
      withTiming(-motion.press.bounce, { duration: motion.release.durationMs, easing: Easing.steps(3) }),
      withTiming(0, { duration: motion.release.settleMs, easing: Easing.steps(2) }),
    ));
  };
  return { v, onPressIn, onPressOut };
}

/** Animated style that moves a face down-right by `by` points when pressed. */
export function useSinkStyle(v: SharedValue<number> | null, by: number) {
  return useAnimatedStyle(() => {
    const d = (v ? v.get() : 0) * by;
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
  const m = usePressMotion(kind, false);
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
