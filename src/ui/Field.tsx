import React from 'react';
import { AccessibilityInfo, Platform, TextInput, View, type TextInputProps } from 'react-native';
import { geometry } from '../design/tokens';
import { Key } from './Key';
import { Text } from './Text';
import { useTheme } from './theme';

interface FieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  /** Numerals: Courier Prime Bold. */
  digits?: boolean;
  invalid?: boolean;
  flex?: number;
}

/** Labelled ink-bordered text field (same box as the cooking recipe field). */
export function Field({ label, digits, invalid, flex, multiline, ...rest }: FieldProps) {
  const { t: th } = useTheme();
  // An empty box shows its hint in the lighter weight, so a hint never reads as something already typed.
  const bold = digits && !!rest.value;
  return (
    <View style={{ marginBottom: 12, flex }}>
      <Text variant="small" tone="soft" style={{ marginBottom: 4 }}>{label}</Text>
      <TextInput
        {...rest}
        multiline={multiline}
        autoCorrect={false}
        autoCapitalize="none"
        accessibilityLabel={label}
        placeholderTextColor={th.inkSoft}
        style={{
          minHeight: geometry.hit,
          borderWidth: geometry.border,
          borderColor: invalid ? th.dangerInk : th.border,
          backgroundColor: th.surface,
          color: th.ink,
          paddingHorizontal: 12,
          paddingVertical: 8,
          fontFamily: bold ? 'CourierPrime_700Bold' : 'CourierPrime_400Regular',
          fontSize: 18,
          textAlignVertical: multiline ? 'top' : 'center',
        }}
      />
    </View>
  );
}

/** − n + stepper built from keys (>=44pt targets). */
export function Stepper({ label, value, onChange, min = 1, max = 99 }: { label: string; value: number; onChange: (n: number) => void; min?: number; max?: number }) {
  // the new count is spoken: the count's live region does it on Android; iOS has none, so it is announced here.
  // At the limit a press leaves the count as it was, so nothing is announced: the same number is not spoken again.
  const change = (next: number) => {
    onChange(next);
    if (Platform.OS === 'ios' && next !== value) AccessibilityInfo.announceForAccessibility(`${label} ${next}`);
  };
  return (
    <View style={{ flex: 1 }}>
      <Text variant="small" tone="soft">{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 56 }}>
        <Key label="−" onPress={() => change(Math.max(min, value - 1))} accessibilityLabel={`${label} −`} />
        <Text variant="h2" accessibilityLiveRegion="polite" style={{ minWidth: 40, textAlign: 'center', fontFamily: 'CourierPrime_700Bold' }}>{value}</Text>
        <Key label="+" onPress={() => change(Math.min(max, value + 1))} accessibilityLabel={`${label} +`} />
      </View>
    </View>
  );
}
