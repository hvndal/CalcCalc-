import React, { useContext } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { DecimalForm } from '../engine/format';
import { palette, typeScale } from '../design/tokens';
import { decimalSign, decimalSpoken } from './decimalText';
import { OnFill, Text } from './Text';
import { useTheme } from './theme';

interface Props {
  decimal: DecimalForm;
  /** Optional word in front, e.g. "decimal". */
  label?: string;
  variant?: 'small' | 'body';
  style?: StyleProp<ViewStyle>;
}

/**
 * One decimal line: "= 0.25", "≈ 0.0588…", or "= 0.3" with a bar over the repeating digits.
 * React Native has no overline text decoration, so the bar is a thin view laid over the digits;
 * its height comes from Courier Prime's metrics (digits are 0.59 em tall, 0.37 em above the line centre).
 */
export function DecimalView({ decimal, label, variant = 'small', style }: Props) {
  const { t } = useTranslation();
  const { t: th } = useTheme();
  const onFill = useContext(OnFill);
  const { size, line } = typeScale[variant];
  const sign = decimalSign(decimal);
  const thick = Math.max(1, Math.round(size / 13)); // about the stroke of the digits
  const gap = size / 10;
  const barTop = line / 2 - size * 0.37 - gap - thick;
  // numerals keep the typewriter face in every language (the bar is measured for it)
  const num = { fontFamily: 'CourierPrime_400Regular' } as const;
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={`${label ? `${label} ` : ''}${decimalSpoken(decimal, (k, v) => t(k, v ?? {}))}`}
      // a bare "= 0.25" is maths and reads left to right everywhere; with a word in front the line follows the page
      style={[{ flexDirection: 'row', alignItems: 'flex-end', flexShrink: 1, direction: label ? undefined : 'ltr' }, style]}
    >
      <Text variant={variant} tone="soft">{label ? `${label} ${sign}` : sign}</Text>
      {/* a spacer, not a start/end margin: those follow the app's direction, not this row's */}
      <View style={{ width: size * 0.6 }} />
      {/* digits always read left to right, also inside a right-to-left page */}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', flexShrink: 1, direction: 'ltr' }}>
        <Text variant={variant} tone="soft" style={num} numberOfLines={decimal.repeat ? undefined : 1} ellipsizeMode={decimal.ellipsis ? "clip" : "tail"}>{decimal.lead}</Text>
        {decimal.repeat ? (
          <View>
            <Text variant={variant} tone="soft" style={num}>{decimal.repeat}</Text>
            <View
              style={{
                position: 'absolute',
                left: size * 0.06,
                right: size * 0.06,
                top: barTop,
                height: thick,
                backgroundColor: onFill ? palette.inkSoft : th.inkSoft,
              }}
            />
          </View>
        ) : null}
        {decimal.ellipsis ? <Text variant={variant} tone="soft" style={num}>…</Text> : null}
      </View>
    </View>
  );
}

/** A repeating decimal at any size, its bar drawn over the digits that repeat (the big answer, the "this number" sheet). */
export function RepeatingNumber({ decimal, size, color }: { decimal: DecimalForm; size: number; color?: string }) {
  const { t: th } = useTheme();
  const line = size * 1.15;
  const thick = Math.max(2, Math.round(size / 13));
  const text = { fontFamily: 'CourierPrime_700Bold', fontSize: size, lineHeight: line, ...(color ? { color } : null) };
  return (
    <View {...({ dir: 'ltr' } as object)} style={{ flexDirection: 'row', alignItems: 'flex-end', direction: 'ltr' }}>
      <Text variant="digits" maxFontSizeMultiplier={1.2} style={text}>{decimal.lead}</Text>
      <View>
        <Text variant="digits" maxFontSizeMultiplier={1.2} style={text}>{decimal.repeat}</Text>
        <View style={{ position: 'absolute', left: size * 0.06, right: size * 0.06, top: Math.max(0, line / 2 - size * 0.37 - size / 10 - thick), height: thick, backgroundColor: color ?? th.ink }} />
      </View>
    </View>
  );
}
