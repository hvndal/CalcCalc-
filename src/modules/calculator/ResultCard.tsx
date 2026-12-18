import React from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { geometry } from '../../design/tokens';
import { shadowAt, travelKind } from '../../ui/answerTravel';
import { GradientFill } from '../../ui/Gradient';
import type { LinearSpec } from '../../ui/gradientPlan';
import { useMotionMode } from '../../ui/Motion';
import { OnFill } from '../../ui/Text';
import { useTheme } from '../../ui/theme';

const REST = geometry.shadow.card;

/**
 * The calculator's result card: flat fill, 2 pt ink border, a hard shadow that never blurs. Like `Card`, but the shadow
 * offset follows the answer's travel (`progress`, shared with ResultLand): it grows 0 -> 5 as the answer lands, as if the
 * card were picked up. The shadow layer stays anchored and the face moves, so nothing around it changes size. With
 * Reduce Motion, calm or a screenshot build the offset is the resting 5 at all times.
 */
export function ResultCard({ fill, gradient, progress, style, children }: {
  fill: string;
  gradient: LinearSpec;
  progress: SharedValue<number>;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const { t } = useTheme();
  const kind = travelKind(useMotionMode());
  const face = useAnimatedStyle(() => {
    const d = REST - shadowAt(progress.get(), kind); // the face covers the part of the shadow that has not opened yet
    return { transform: [{ translateX: d }, { translateY: d }] };
  });
  return (
    <View style={{ marginRight: REST, marginBottom: REST }}>
      <View pointerEvents="none" style={{ position: 'absolute', left: REST, top: REST, right: -REST, bottom: -REST, backgroundColor: t.shadow }} />
      <Animated.View style={[{ backgroundColor: fill, borderWidth: geometry.border, borderColor: t.border }, style, face]}>
        <GradientFill spec={gradient} />
        <OnFill.Provider value>{children}</OnFill.Provider>
      </Animated.View>
    </View>
  );
}
