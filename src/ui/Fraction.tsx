import React, { useContext } from 'react';
import { View } from 'react-native';
import type { ExactForm } from '../engine/format';
import { useTheme } from './theme';
import { palette } from '../design/tokens';
import { OnFill, Text } from './Text';

const DIG = { fontFamily: 'CourierPrime_700Bold' } as const;

export function FracStack({ num, den, size, color }: { num: string; den: string; size: number; color?: string }) {
  const { t } = useTheme();
  const onFill = useContext(OnFill);
  return (
    <View style={{ alignItems: 'center', marginHorizontal: 4 }}>
      <Text variant="digits" style={[DIG, { fontSize: size, lineHeight: size * 1.1 }, color ? { color } : null]}>{num}</Text>
      <View style={{ alignSelf: 'stretch', height: 3, backgroundColor: color ?? (onFill ? palette.ink : t.ink) }} />
      <Text variant="digits" style={[DIG, { fontSize: size, lineHeight: size * 1.1 }, color ? { color } : null]}>{den}</Text>
    </View>
  );
}

/** Big exact result: stacked fractions, mixed numbers, √ and π forms. */
/** `color` tints every glyph and the fraction bar (the calculator's hero number); without it the text is ink. */
export function ExactView({ form, size = 40, color }: { form: ExactForm; size?: number; color?: string }) {
  const row = { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' } as const;
  const txt = (s: string) => <Text variant="digits" style={[DIG, { fontSize: size, lineHeight: size * 1.15 }, color ? { color } : null]}>{s}</Text>;
  // a whole number in front of √ or π is written on the line; only a real fraction is stacked
  const coef = (c: { num: string; den: string } | null) => (!c ? null : c.den ? <FracStack num={c.num} den={c.den} size={size * 0.8} color={color} /> : txt(c.num));
  switch (form.type) {
    case 'integer':
    case 'approx':
      return txt(form.text);
    case 'fraction':
      return <View style={row}>{form.negative ? txt('−') : null}<FracStack num={form.num} den={form.den} size={size * 0.8} color={color} /></View>;
    case 'mixed':
      return <View style={row}>{form.negative ? txt('−') : null}{txt(form.whole)}<FracStack num={form.num} den={form.den} size={size * 0.8} color={color} /></View>;
    case 'surd':
      return (
        <View style={row}>
          {form.negative ? txt('−') : null}
          {coef(form.coef)}
          {txt(`√${form.radicand}`)}
        </View>
      );
    case 'pi':
      return (
        <View style={row}>
          {form.negative ? txt('−') : null}
          {coef(form.coef)}
          {txt('π')}
        </View>
      );
  }
}
