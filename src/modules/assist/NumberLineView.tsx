import React from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { formatInteger, formatRatDecimal } from '../../engine/format';
import type { NumberSyntax } from '../../engine/numberSyntax';
import { Rat } from '../../engine/rat';
import { geometry } from '../../design/tokens';
import { Text } from '../../ui/Text';
import { useTheme } from '../../ui/theme';
import type { NumberLine } from './ballpark';

/** An end of a number line in the locale's format: ends are 0, 1 or a power of ten. */
export const writeEnd = (n: number, syntax: NumberSyntax): string =>
  Number.isSafeInteger(n) ? formatInteger(BigInt(n), syntax) : formatRatDecimal(Rat.of(String(n)), 0, syntax);

const DIG = { fontFamily: 'CourierPrime_400Regular' } as const;

/**
 * A short number line: the two ends written out and a dot where the value sits. Always left to right, also in
 * right-to-left languages, as numbers are. `width` is the drawn track; `grow` lets it take the room there is.
 */
export function NumberLineView({ line, syntax, width = 44, grow, style }: { line: NumberLine; syntax: NumberSyntax; width?: number; grow?: boolean; style?: StyleProp<ViewStyle> }) {
  const { t } = useTranslation();
  const { t: th, accent } = useTheme();
  const min = writeEnd(line.min, syntax);
  const max = writeEnd(line.max, syntax);
  const tick = (at: 'left' | 'right') => <View style={{ position: 'absolute', [at]: 0, top: 2, width: 2, height: 10, backgroundColor: th.ink }} />;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={t('assist.lineLabel', { min, max })}
      {...({ dir: 'ltr' } as object)}
      style={[{ flexDirection: 'row', alignItems: 'center', columnGap: 5, direction: 'ltr' }, grow && { alignSelf: 'stretch' }, style]}
    >
      <Text variant="micro" maxFontSizeMultiplier={1.3} style={DIG}>{min}</Text>
      <View style={[{ height: 14 }, grow ? { flex: 1 } : { width }]}>
        <View style={{ position: 'absolute', left: 0, right: 0, top: 6, height: 2, backgroundColor: th.ink }} />
        {tick('left')}
        {tick('right')}
        <View style={{ position: 'absolute', left: `${line.at * 100}%`, marginLeft: -4, top: 3, width: 8, height: 8, borderRadius: geometry.radius.pill, borderWidth: geometry.border, borderColor: th.ink, backgroundColor: accent }} />
      </View>
      <Text variant="micro" maxFontSizeMultiplier={1.3} style={DIG}>{max}</Text>
    </View>
  );
}
