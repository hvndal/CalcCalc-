import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { geometry, motion } from '../../design/tokens';
import { useMotionMode } from '../../ui/Motion';
import { Press } from '../../ui/Press';
import { OnFill, Text } from '../../ui/Text';
import { useTheme } from '../../ui/theme';

export type AnswerView = 'exact' | 'decimal';

const SEG_W = 58;
const H = 40;
const PAD = 2;

/**
 * The exact / decimal toggle ("a/b | 0.5"): two segments in one outlined pill, the lit one slides (tier 2, one settle
 * spring; with motion off it moves at once). Both labels stay visible. Each segment is its own 44 pt target.
 */
export function ViewToggle({ value, onChange, decimalMark }: { value: AnswerView; onChange: (v: AnswerView) => void; decimalMark: string }) {
  const { t } = useTranslation();
  const { t: th, accent, fill } = useTheme();
  const mode = useMotionMode();
  const sel = useSharedValue(value === 'decimal' ? 1 : 0);
  useEffect(() => {
    const to = value === 'decimal' ? 1 : 0;
    sel.set(mode === 'full'
      ? withSpring(to, { mass: motion.settle.mass, stiffness: motion.settle.stiffness, damping: motion.settle.damping })
      : to);
  }, [value, mode, sel]);
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: Math.min(Math.max(sel.get(), 0), 1) * SEG_W }] }));
  const seg = (v: AnswerView, label: string, a11y: string) => (
    <Press
      kind="select"
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityState={{ selected: value === v }}
      onPress={() => onChange(v)}
      style={{ width: SEG_W, height: H - PAD * 2, minHeight: H - PAD * 2, justifyContent: 'center', alignItems: 'center' }}
      hitSlop={{ top: 4, bottom: 4 }}
    >
      <OnFill.Provider value={false}>
        <Text variant="small" tone={value === v ? 'onAccent' : 'ink'} style={{ fontFamily: 'CourierPrime_700Bold' }}>{label}</Text>
      </OnFill.Provider>
    </Press>
  );
  return (
    <View style={{ minHeight: geometry.hit, justifyContent: 'center' }}>
      <View style={{ flexDirection: 'row', padding: PAD, height: H, borderWidth: geometry.border, borderColor: th.border, backgroundColor: fill }}>
        <Animated.View style={[{ position: 'absolute', start: PAD, top: PAD, bottom: PAD, width: SEG_W, backgroundColor: accent }, knob]} />
        {seg('exact', 'a/b', t('calc.viewExact'))}
        {seg('decimal', `0${decimalMark}5`, t('calc.viewDecimal'))}
      </View>
    </View>
  );
}
