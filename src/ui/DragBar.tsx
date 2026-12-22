import React, { useEffect, useMemo, useState } from 'react';
import { PanResponder, View, type AccessibilityActionEvent } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { geometry, motion } from '../design/tokens';
import { feel } from '../feel/feel';
import { stepBuzz, type BuzzState } from '../features/ruler';
import { fractionOf, nudgeValue, snapValue, tickValues, valueAtX } from './dragBarMath';
import { useMotionMode } from './Motion';
import { Text } from './Text';
import { GradientFill } from './Gradient';
import { equals } from './gradientPlan';
import { useTheme } from './theme';
import { useBox, useLatest } from './useLatest';

const KNOB = 30;
const TRACK = 14;
const HEIGHT = 84;
const nowMs = () => Date.now();

interface Props {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  /** The text in the bubble over the thumb ("18%"). Defaults to the number. */
  format?: (v: number) => string;
  /** Show a tick (and a small number) every this many units. */
  tickEvery?: number;
  /** What the control is, for a screen reader ("tip"). The current value is read with it. */
  label: string;
}

/**
 * A drag bar in the ruler's manner: a hard-edged track that fills with the colourful accent as you drag, a square thumb
 * with its own hard shadow, a value bubble that rides on it, a selection haptic per step (at most about 20 a second),
 * and the thumb settling on one spring when the value is changed from elsewhere (a pill, a typed number). Dragging is
 * direct tracking and always works; screen readers get an adjustable with increment and decrement. Pure maths in dragBarMath.
 */
export function DragBar({ value, min, max, step = 1, onChange, format, tickEvery, label }: Props) {
  const { t, themeId, colorwayId } = useTheme();
  const mode = useMotionMode();
  const [width, setWidth] = useState(0);
  const usable = Math.max(width - KNOB, 1);
  const frac = fractionOf(value, min, max);
  const text = (format ?? String)(value);

  const pos = useSharedValue(frac);
  const [dragging, setDragging] = useBox(false);
  useEffect(() => {
    if (dragging() || mode !== 'full') { cancelAnimation(pos); pos.set(frac); return; }
    pos.set(withSpring(frac, { mass: motion.settle.mass, stiffness: motion.settle.stiffness, damping: motion.settle.damping }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frac, mode]);

  const [getGrab, setGrab] = useBox(0);
  const [getBuzz, setBuzz] = useBox<BuzzState>({ units: Math.round(value / step), lastMs: -1e9 });
  const getLatest = useLatest({ value, min, max, step, usable, onChange });
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => {
      const l = getLatest();
      // a touch on the track jumps the thumb under the finger; a touch on the thumb grabs it where it is
      const x = e.nativeEvent.locationX - KNOB / 2;
      const from = Math.abs(x - fractionOf(l.value, l.min, l.max) * l.usable) <= KNOB ? fractionOf(l.value, l.min, l.max) * l.usable : x;
      setGrab(from);
      setDragging(true);
      setBuzz({ units: Math.round(l.value / l.step), lastMs: -1e9 });
      const v = valueAtX(from, l.usable, l.min, l.max, l.step);
      if (v !== l.value) l.onChange(v);
    },
    onPanResponderMove: (_e, g) => {
      const l = getLatest();
      if (!dragging()) return;
      const v = valueAtX(getGrab() + g.dx, l.usable, l.min, l.max, l.step);
      const r = stepBuzz(getBuzz(), Math.round(v / l.step), nowMs());
      setBuzz(r.state);
      if (r.buzz) feel('select');
      if (v !== l.value) l.onChange(v);
    },
    onPanResponderRelease: () => setDragging(false),
    onPanResponderTerminate: () => setDragging(false),
  }), [getLatest, dragging, setDragging, getGrab, setGrab, getBuzz, setBuzz]);

  const nudge = (dir: 1 | -1) => { feel('select'); onChange(nudgeValue(value, dir, min, max, step)); };
  const onAction = (e: AccessibilityActionEvent) => {
    if (e.nativeEvent.actionName === 'increment') nudge(1);
    else if (e.nativeEvent.actionName === 'decrement') nudge(-1);
  };

  const fillStyle = useAnimatedStyle(() => ({ width: KNOB / 2 + pos.get() * usable }));
  const thumbStyle = useAnimatedStyle(() => ({ transform: [{ translateX: pos.get() * usable }] }));
  const ticks = tickEvery ? tickValues(min, max, tickEvery) : [];
  const face = equals(colorwayId, themeId);
  const sh = geometry.shadow.key;

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text, min, max, now: snapValue(value, min, max, step) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={onAction}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ height: HEIGHT, marginBottom: 8 }}
      {...pan.panHandlers}
    >
      {/* the bubble rides on the thumb */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, width: KNOB, alignItems: 'center' }, thumbStyle]}>
        <View style={{ minWidth: 52, paddingHorizontal: 8, paddingVertical: 2, backgroundColor: t.surface, borderWidth: geometry.borderThin, borderColor: t.border, alignItems: 'center', transform: [{ translateX: 0 }] }}>
          <Text variant="small" style={{ fontFamily: 'CourierPrime_700Bold' }}>{text}</Text>
        </View>
      </Animated.View>
      {/* the track */}
      <View pointerEvents="none" style={{ position: 'absolute', left: KNOB / 2 - 1, right: KNOB / 2 - 1, top: 34 + (KNOB - TRACK) / 2, height: TRACK, borderWidth: geometry.border, borderColor: t.border, backgroundColor: t.surface }} />
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: KNOB / 2 - 1, top: 34 + (KNOB - TRACK) / 2, height: TRACK, overflow: 'hidden', borderWidth: geometry.border, borderColor: t.border }, fillStyle]}>
        <GradientFill spec={face} />
      </Animated.View>
      {/* ticks */}
      {ticks.map((v) => (
        <View key={v} pointerEvents="none" style={{ position: 'absolute', left: KNOB / 2 + fractionOf(v, min, max) * usable - 8, top: 34 + KNOB + 6, width: 16, alignItems: 'center' }}>
          <View style={{ width: 2, height: 6, backgroundColor: t.border }} />
          <Text variant="micro" tone="soft" style={{ fontFamily: 'CourierPrime_700Bold' }}>{String(v)}</Text>
        </View>
      ))}
      {/* the thumb: a square with its own hard shadow */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 34, width: KNOB + sh, height: KNOB + sh }, thumbStyle]}>
        <View style={{ position: 'absolute', left: sh, top: sh, width: KNOB, height: KNOB, backgroundColor: t.shadow }} />
        <View style={{ width: KNOB, height: KNOB, backgroundColor: t.surface, borderWidth: geometry.border, borderColor: t.border, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: 2, height: 12, backgroundColor: t.border }} />
        </View>
      </Animated.View>
    </View>
  );
}
