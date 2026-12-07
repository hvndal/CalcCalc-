import React from 'react';
import { View } from 'react-native';
import type { ExactForm } from '../engine/format';
import { useTheme } from './theme';
import { Text } from './Text';

const DIG = { fontFamily: 'CourierPrime_700Bold' } as const;

function Stack({ num, den, size }: { num: string; den: string; size: number }) {
  const { t } = useTheme();
  return (
    <View style={{ alignItems: 'center', marginHorizontal: 4 }}>
      <Text variant="digits" style={[DIG, { fontSize: size, lineHeight: size * 1.1 }]}>{num}</Text>
      <View style={{ alignSelf: 'stretch', height: 3, backgroundColor: t.ink }} />
      <Text variant="digits" style={[DIG, { fontSize: size, lineHeight: size * 1.1 }]}>{den}</Text>
    </View>
  );
}

/** Big exact result: stacked fractions, mixed numbers, √ and π forms. */
export function ExactView({ form, size = 40 }: { form: ExactForm; size?: number }) {
  const row = { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' } as const;
  const txt = (s: string) => <Text variant="digits" style={[DIG, { fontSize: size, lineHeight: size * 1.15 }]}>{s}</Text>;
  switch (form.type) {
    case 'integer':
    case 'approx':
      return txt(form.text);
    case 'fraction':
      return <View style={row}>{form.negative ? txt('−') : null}<Stack num={form.num} den={form.den} size={size * 0.8} /></View>;
    case 'mixed':
      return <View style={row}>{form.negative ? txt('−') : null}{txt(form.whole)}<Stack num={form.num} den={form.den} size={size * 0.8} /></View>;
    case 'surd':
      return (
        <View style={row}>
          {form.negative ? txt('−') : null}
          {form.coef ? <Stack num={form.coef.num} den={form.coef.den} size={size * 0.8} /> : null}
          {txt(`√${form.radicand}`)}
        </View>
      );
    case 'pi':
      return (
        <View style={row}>
          {form.negative ? txt('−') : null}
          {form.coef ? <Stack num={form.coef.num} den={form.coef.den} size={size * 0.8} /> : null}
          {txt('π')}
        </View>
      );
  }
}
