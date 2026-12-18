import React, { useEffect } from 'react';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Press } from './Press';
import { geometry, motion } from '../design/tokens';
import { useTheme } from './theme';
import { useMotionMode } from './Motion';
import { OnFill, Text } from './Text';
import { GradientFill } from './Gradient';
import { pillFill } from './gradientPlan';

interface Props {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
}

/**
 * A choice. The fill moves between paper and the colourway's pastel (a soft gradient) with one settle spring (tier 2); the tap uses the
 * "select" haptic (a choice, not a key). With motion off the fill changes at once.
 */
export function Pill({ label, selected, onPress, accessibilityLabel }: Props) {
  const { t, fill } = useTheme();
  const mode = useMotionMode();
  const sel = useSharedValue(selected ? 1 : 0);
  useEffect(() => {
    const to = selected ? 1 : 0;
    sel.set(mode === 'full'
      ? withSpring(to, { mass: motion.settle.mass, stiffness: motion.settle.stiffness, damping: motion.settle.damping })
      : to);
  }, [selected, mode, sel]);
  // interpolateColor clamps, so a spring that overshoots 1 never leaves the two colours
  const layer = useAnimatedStyle(() => ({ opacity: Math.min(Math.max(sel.get(), 0), 1) }));
  const bg = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(sel.get(), [0, 1], [t.surface, fill]) }));
  return (
    <Press
      kind={onPress ? 'select' : 'none'}
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={accessibilityLabel ?? label}
      style={{ minHeight: geometry.hit, minWidth: geometry.hit, justifyContent: 'center' }}
    >
      <Animated.View
        style={[{
          paddingHorizontal: 14,
          paddingVertical: 6,
          alignItems: 'center',
          borderRadius: geometry.radius.pill,
          borderWidth: geometry.borderThin,
          borderColor: t.border,
          overflow: 'hidden',
        }, bg]}
      >
        {/* soft light: the chosen pill is the fill into a slightly lighter fill; it fades in with the same settle spring */}
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }, layer]}>
          <GradientFill spec={pillFill(fill)} />
        </Animated.View>
        <OnFill.Provider value={!!selected}>
          <Text variant="small" tone="ink">
            {label}
          </Text>
        </OnFill.Provider>
      </Animated.View>
    </Press>
  );
}
