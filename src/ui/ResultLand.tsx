import React, { useEffect, useRef } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { motion } from '../design/tokens';
import { useMotionMode } from './Motion';
import { landPlan } from './motionPlan';
import { TRAVEL, travelFrame, travelKind } from './answerTravel';

interface Props {
  /** The result's identity. The child lands once each time this changes (not on first paint). */
  resultKey: unknown;
  /** Fixed height of the box, so the layout around it never jumps while results change. */
  minHeight: number;
  /** When this changes the landing is cut to its end state at once (for example the next key typed). Optional. */
  skipOn?: unknown;
  /**
   * Answer travel (the calculator): instead of rising 12 pt in place, the child starts `fromY` pt above (on the
   * expression line) at scale 0.5, flies down, lands at 1.08 and settles on the tell spring. Reduce Motion: a 120 ms
   * fade. Optional `shadow` is told the card's hard-shadow progress (0 -> 5) so the card can grow its shadow in step.
   */
  travel?: { fromY: number; progress?: SharedValue<number> };
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/**
 * Where a result appears. The box keeps a fixed height; the child inside it lands once with the tell spring (tier 3):
 * it rises into place while fading up. A touch anywhere in the box, or a change of `skipOn`, finishes it at once, and
 * nothing here blocks input. With `travel` it flies in from the expression line instead (see answerTravel.ts). Reduce Motion: a short fade. Calm and screenshot builds: no motion. In every mode the end
 * state is the child at rest, fully visible.
 */
export function ResultLand({ resultKey, minHeight, skipOn, travel, style, children }: Props) {
  const mode = useMotionMode();
  const kind = travelKind(mode);
  const REST = travel ? TRAVEL.rest : 1;
  const own = useSharedValue(REST); // plain: 0 = just arrived, 1 = at rest. Travel: 0 = on the line, 1 = landed, 2 = settled
  const v = travel?.progress ?? own; // the card shares this value to grow its shadow
  const first = useRef(true);
  const rest = () => { cancelAnimation(v); v.set(REST); };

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
    if (travel) {
      if (kind === 'tell') {
        v.set(withSequence(
          withTiming(1, { duration: TRAVEL.flightMs, easing: Easing.out(Easing.cubic) }),
          withSpring(TRAVEL.rest, { mass: motion.tell.mass, stiffness: motion.tell.stiffness, damping: motion.tell.damping }),
        ));
      } else {
        v.set(withTiming(TRAVEL.rest, { duration: TRAVEL.fadeMs, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.Never }));
      }
      return;
    }
    if (plan.kind === 'spring') {
      v.set(withSpring(1, { mass: motion.tell.mass, stiffness: motion.tell.stiffness, damping: motion.tell.damping }));
    } else {
      v.set(withTiming(1, { duration: 150, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.Never }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resultKey]);

  const plan = landPlan(mode);
  const fromY = travel?.fromY ?? 0;
  const hasTravel = !!travel;
  const a = useAnimatedStyle(() => {
    if (hasTravel) {
      const f = travelFrame(v.get(), kind, fromY);
      return { opacity: f.opacity, transform: [{ translateY: f.translateY }, { scale: f.scale }] };
    }
    const p = v.get();
    return {
      opacity: plan.fromOpacity + (1 - plan.fromOpacity) * Math.min(Math.max(p, 0), 1),
      transform: [{ translateY: plan.fromY * (1 - p) }],
    };
  });
  return (
    <View style={[{ minHeight, justifyContent: 'center' }, style]} onTouchStart={rest}>
      <Animated.View style={[travel ? { transformOrigin: 'left center' } : null, a]}>{children}</Animated.View>
    </View>
  );
}
