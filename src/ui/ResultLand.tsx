import React, { useEffect, useRef } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { motion } from '../design/tokens';
import { useMotionMode } from './Motion';
import { landPlan } from './motionPlan';

interface Props {
  /** The result's identity. The child lands once each time this changes (not on first paint). */
  resultKey: unknown;
  /** Fixed height of the box, so the layout around it never jumps while results change. */
  minHeight: number;
  /** When this changes the landing is cut to its end state at once (for example the next key typed). Optional. */
  skipOn?: unknown;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/**
 * Where a result appears. The box keeps a fixed height; the child inside it lands once with the tell spring (tier 3):
 * it rises into place while fading up. A touch anywhere in the box, or a change of `skipOn`, finishes it at once, and
 * nothing here blocks input. Reduce Motion: a short fade. Calm and screenshot builds: no motion. In every mode the end
 * state is the child at rest, fully visible.
 */
export function ResultLand({ resultKey, minHeight, skipOn, style, children }: Props) {
  const mode = useMotionMode();
  const v = useSharedValue(1); // 0 = just arrived, 1 = at rest
  const first = useRef(true);
  const rest = () => { cancelAnimation(v); v.set(1); };

  // skip first, so a change of both in one render still lands the new result
  useEffect(() => {
    if (first.current) return;
    rest();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skipOn]);

  useEffect(() => {
    if (first.current) { first.current = false; return; } // nothing has changed yet on first paint
    const plan = landPlan(mode);
    if (plan.kind === 'none') { rest(); return; }
    v.set(0);
    if (plan.kind === 'spring') {
      v.set(withSpring(1, { mass: motion.tell.mass, stiffness: motion.tell.stiffness, damping: motion.tell.damping }));
    } else {
      v.set(withTiming(1, { duration: 150, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.Never }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resultKey]);

  const plan = landPlan(mode);
  const a = useAnimatedStyle(() => {
    const p = v.get();
    return {
      opacity: plan.fromOpacity + (1 - plan.fromOpacity) * Math.min(Math.max(p, 0), 1),
      transform: [{ translateY: plan.fromY * (1 - p) }],
    };
  });
  return (
    <View style={[{ minHeight, justifyContent: 'center' }, style]} onTouchStart={rest}>
      <Animated.View style={a}>{children}</Animated.View>
    </View>
  );
}
