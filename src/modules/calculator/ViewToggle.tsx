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

const SEG_W = 48;
/** 36 pt drawn inside a 44 pt tall box, so each half is a real 44 pt target (a hit slop stops at the parent's edge). */
const H = 36;
const INSET = (geometry.hit - H) / 2;

/** The lit half of a two-choice box, sliding on one settle spring (with motion off it moves at once). */
function useKnob(second: boolean) {
  const mode = useMotionMode();
  const sel = useSharedValue(second ? 1 : 0);
  useEffect(() => {
    const to = second ? 1 : 0;
    sel.set(mode === 'full'
      ? withSpring(to, { mass: motion.settle.mass, stiffness: motion.settle.stiffness, damping: motion.settle.damping })
      : to);
  }, [second, mode, sel]);
  return useAnimatedStyle(() => ({ transform: [{ translateX: Math.min(Math.max(sel.get(), 0), 1) * SEG_W }] }));
}

/** Two choices in one square box. The knob is drawn first, the labels over it. */
function SegBox({ second, children }: { second: boolean; children: React.ReactNode }) {
  const { t, accent } = useTheme();
  const knob = useKnob(second);
  return (
    // the choices keep their order in every language, as the knob does
    <View style={{ flexDirection: 'row', height: geometry.hit, paddingHorizontal: geometry.border, direction: 'ltr' }}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: INSET, bottom: INSET, borderWidth: geometry.border, borderColor: t.border, backgroundColor: t.surface }} />
      <Animated.View style={[{ position: 'absolute', left: geometry.border, top: INSET + geometry.border, bottom: INSET + geometry.border, width: SEG_W, backgroundColor: accent }, knob]} />
      {children}
    </View>
  );
}

function SegLabel({ on, label }: { on: boolean; label: string }) {
  return (
    <OnFill.Provider value={false}>
      <Text variant="small" maxFontSizeMultiplier={1.2} tone={on ? 'onAccent' : 'ink'} style={{ fontFamily: 'CourierPrime_700Bold' }}>{label}</Text>
    </OnFill.Provider>
  );
}

const CELL = { width: SEG_W, alignSelf: 'stretch', justifyContent: 'center', alignItems: 'center' } as const;

/** The exact / decimal control ("a/b | 0.5"). Both labels stay visible; each half is its own 44 pt target. */
export function ViewToggle({ value, onChange, decimalMark }: { value: AnswerView; onChange: (v: AnswerView) => void; decimalMark: string }) {
  const { t } = useTranslation();
  const seg = (v: AnswerView, label: string, a11y: string) => (
    <Press
      kind="select"
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityState={{ selected: value === v }}
      onPress={() => onChange(v)}
      style={CELL}
    >
      <SegLabel on={value === v} label={label} />
    </Press>
  );
  return (
    <SegBox second={value === 'decimal'}>
      {seg('exact', 'a/b', t('calc.viewExact'))}
      {seg('decimal', `0${decimalMark}5`, t('calc.viewDecimal'))}
    </SegBox>
  );
}

/** Improper fraction or mixed number: one switch, with both forms always written on it. */
export function FormSwitch({ mixed, onToggle, label }: { mixed: boolean; onToggle: () => void; label: string }) {
  return (
    <Press kind="select" accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: mixed }} onPress={onToggle}>
      <SegBox second={mixed}>
        <View style={CELL}><SegLabel on={!mixed} label="3/2" /></View>
        <View style={CELL}><SegLabel on={mixed} label="1 ½" /></View>
      </SegBox>
    </Press>
  );
}
