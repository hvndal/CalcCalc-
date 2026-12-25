import React from 'react';
import { Pressable, View, type PressableProps } from 'react-native';
import { useTranslation } from 'react-i18next';
import { geometry, palette } from '../../design/tokens';
import { OnFill, Text } from '../../ui/Text';
import type { Bands } from './thisNumber';

/** One fill per band, lowest first. The name under the digits carries the meaning; the colour only helps. */
const FILLS = [palette.blueFill, palette.cream, palette.mint, palette.rose, palette.butter] as const;
const DIG = { fontFamily: 'CourierPrime_700Bold' } as const;

interface Props {
  /** From `placeBands(number, syntax)`. When that is null, show the ordinary answer instead. */
  bands: Bands;
  /** Room for the row in points: the digits shrink to fit, and past the smallest size the groups wrap onto a new line. */
  maxWidth: number;
  /** A tap on the answer keeps what it does today (exact / decimal). */
  onPress?: () => void;
  /** Long press: open the "this number" sheet. Always offer a visible button as well. */
  onLongPress?: () => void;
  /** The bands stand in for the big answer, so a screen reader is offered what the answer offers. */
  hint?: string;
  actions?: PressableProps['accessibilityActions'];
  onAction?: PressableProps['onAccessibilityAction'];
}

/** About how wide the row is with its digits set at `size` (18 is the smallest used). */
export function bandsWidth(bands: Bands, names: readonly string[], size = 18): number {
  return bands.groups.reduce((w, g, i) => w + Math.max(48, g.digits.length * size * 0.6 + 16, names[i].length * 6.6 + 16) + 4, 0) +
    (bands.separator.trim() ? (bands.groups.length - 1) * (size * 0.6 + 4) : 0) +
    (bands.sign.length + bands.fraction.length) * size * 0.6;
}

/** The answer itself, drawn as its place-value groups, each named. It stands in for the big number. */
export function PlaceBands({ bands, maxWidth, onPress, onLongPress, hint, actions, onAction }: Props) {
  const { t } = useTranslation();
  const names = bands.groups.map((g) => t(g.nameKey, g.under ? { n: g.under } : {}));
  // the row's width at a digit size: a box is as wide as its digits or its name, whichever is longer
  const widthAt = (size: number) => bandsWidth(bands, names, size);
  // shrink only as far as it takes to fit one line; if it cannot, keep the digits large and let it wrap
  let size = 30;
  if (widthAt(18) <= maxWidth) while (size > 18 && widthAt(size) > maxWidth) size -= 1;
  const loose = (s: string) => <Text variant="digits" maxFontSizeMultiplier={1} style={[DIG, { fontSize: size, lineHeight: size * 1.2 }]}>{s}</Text>;
  // the decimal part belongs to the last group's digits ("345.5 under 1,000"), never after its name
  const spoken = `${bands.sign}${bands.groups.map((g, i) => `${g.digits}${i === bands.groups.length - 1 ? bands.fraction : ''} ${names[i]}`).join(', ')}`;
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} disabled={!onPress && !onLongPress} accessible testID="answer-bands" accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={spoken} accessibilityHint={hint} accessibilityActions={actions} onAccessibilityAction={onAction} style={{ alignSelf: 'stretch' }}>
      {/* never scrolled or clipped: every digit of an answer stays on screen */}
      <View {...({ dir: 'ltr' } as object)} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 4, direction: 'ltr' }}>
        {bands.sign ? loose(bands.sign) : null}
        {bands.groups.map((g, i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'flex-start', columnGap: 4 }}>
            <View style={{ minHeight: 60, minWidth: 48, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', borderWidth: geometry.border, borderColor: palette.ink, backgroundColor: FILLS[bands.groups.length - 1 - i] }}>
              <OnFill.Provider value>
                <Text variant="digits" maxFontSizeMultiplier={1} style={[DIG, { fontSize: size, lineHeight: size * 1.2 }]}>{g.digits}</Text>
                <Text variant="micro" maxFontSizeMultiplier={1.2} style={{ fontWeight: '700' }}>{names[i]}</Text>
              </OnFill.Provider>
            </View>
            {i < bands.groups.length - 1 && bands.separator.trim() ? <View style={{ paddingTop: 8 }}>{loose(bands.separator)}</View> : null}
          </View>
        ))}
        {bands.fraction ? <View style={{ paddingTop: 8 }}>{loose(bands.fraction)}</View> : null}
      </View>
    </Pressable>
  );
}
