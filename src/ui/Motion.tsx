import React, { useEffect } from 'react';
import { type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { motion } from '../design/tokens';
import { useSettings } from '../state/settings';
import { shotStr } from '../shot/params';
import { motionMode, type MotionMode } from './motionPlan';

// Screenshot builds hold still, so a picture is never caught half-way through an entrance. `?motion=1` turns it back on for recordings.
export const SHOT_STILL = process.env.EXPO_PUBLIC_SHOT === '1' && shotStr('motion', '0') !== '1';

/**
 * How much this screen may move right now: the phone's Reduce Motion, the calm setting and screenshot builds all
 * count. See `motionMode` in ./motionPlan for the meaning of each mode. New motion reads this (or `useQuiet`).
 */
export function useMotionMode(): MotionMode {
  const reduced = useReducedMotion();
  const calm = useSettings((s) => s.assist);
  return motionMode({ reduced, calm, shot: SHOT_STILL });
}

/** Motion is cut to nothing when the phone asks for less of it, and to the bare minimum when calm is on. */
export function useQuiet(): 'off' | 'calm' | 'full' {
  const mode = useMotionMode();
  return mode === 'full' ? 'full' : mode === 'calm' ? 'calm' : 'off';
}

/** Something arriving on a screen: it steps up into place. `index` staggers a list, top to bottom. */
export function Enter({ index = 0, style, children }: { index?: number; style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  const quiet = useQuiet();
  const v = useSharedValue(quiet === 'full' ? 0 : 1);
  useEffect(() => {
    if (quiet !== 'full') return;
    v.set(withDelay(Math.min(index, motion.enter.maxStagger) * motion.enter.staggerMs, withTiming(1, { duration: motion.enter.durationMs, easing: Easing.steps(4) })));
  }, [index, quiet, v]);
  const a = useAnimatedStyle(() => ({ opacity: v.get(), transform: [{ translateY: (1 - v.get()) * motion.enter.rise }] }));
  return <Animated.View style={[style, a]}>{children}</Animated.View>;
}

/** An answer arriving: it lands a little big and settles. Give it the answer as `on`; it lands again when that changes. */
export function Land({ on, style, children }: { on: unknown; style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  const quiet = useQuiet();
  const v = useSharedValue(1);
  const first = React.useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; } // not on first paint: nothing has changed yet
    if (quiet !== 'full') return;
    v.set(withSequence(withTiming(motion.land.scale, { duration: 1 }), withTiming(1, { duration: motion.land.durationMs, easing: Easing.steps(4) })));
  }, [on, quiet, v]);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: v.get() }] }));
  return <Animated.View style={[style, a]}>{children}</Animated.View>;
}

/** A drawing that shifts between two poses, like a two-frame flipbook. `index` puts neighbours out of step. */
export function Wobble({ index = 0, children }: { index?: number; children: React.ReactNode }) {
  const quiet = useQuiet();
  const v = useSharedValue(0);
  useEffect(() => {
    if (quiet !== 'full') { v.set(0); return; }
    const half = motion.wobble.everyMs / 2;
    v.set(withDelay((index % 4) * (half / 2), withRepeat(withSequence(
      withTiming(1, { duration: half, easing: Easing.steps(1) }),
      withTiming(0, { duration: half, easing: Easing.steps(1) }),
    ), -1)));
  }, [index, quiet, v]);
  const a = useAnimatedStyle(() => ({ transform: [{ rotate: `${(v.get() - 0.5) * motion.wobble.degrees}deg` }] }));
  return <Animated.View style={a}>{children}</Animated.View>;
}
