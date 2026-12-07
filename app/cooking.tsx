import React, { useMemo, useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Rat } from '../src/engine/rat';
import { parseIngredientLine, scaleLine, toKitchenFraction } from '../src/engine/cooking';
import { formatKitchen } from '../src/ui/kitchenFormat';
import { Card, Key, Text, useTheme } from '../src/ui';
import { geometry } from '../src/design/tokens';
import { shotNum, shotStr } from '../src/shot/params';


export default function Cooking() {
  const { t } = useTranslation();
  const { t: th, fill } = useTheme();
  const [text, setText] = useState(() => shotStr('recipe', t('cooking.sample')));
  const [from, setFrom] = useState(shotNum('from', 4));
  const [to, setTo] = useState(shotNum('to', 6));

  const lines = useMemo(() => {
    const f = Rat.of(to, from);
    return text
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => scaleLine(parseIngredientLine(l), f));
  }, [text, from, to]);

  const stepper = (label: string, v: number, set: (n: number) => void) => (
    <View style={{ flex: 1 }}>
      <Text variant="small" tone="soft">{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', height: 56 }}>
        <Key label="−" onPress={() => set(Math.max(1, v - 1))} accessibilityLabel={`${label} −`} />
        <Text variant="h2" style={{ minWidth: 40, textAlign: 'center' }}>{v}</Text>
        <Key label="+" onPress={() => set(Math.min(99, v + 1))} accessibilityLabel={`${label} +`} />
      </View>
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <Text variant="small" tone="accent" onPress={() => router.back()} accessibilityRole="button">← {t('home.title')}</Text>
        <Text variant="h1" style={{ marginVertical: 8 }}>{t('cooking.title')}</Text>
        <Text variant="small" tone="soft" style={{ marginBottom: 6 }}>{t('cooking.paste')}</Text>
        <TextInput
          multiline
          value={text}
          onChangeText={setText}
          autoCorrect={false}
          accessibilityLabel={t('cooking.paste')}
          style={{
            minHeight: 120,
            borderWidth: geometry.border,
            borderColor: th.border,
            backgroundColor: th.surface,
            color: th.ink,
            padding: 12,
            fontFamily: 'CourierPrime_400Regular',
            fontSize: 15,
            textAlignVertical: 'top',
          }}
        />
        <View style={{ flexDirection: 'row', marginTop: 16 }}>
          {stepper(t('cooking.from'), from, setFrom)}
          {stepper(t('cooking.servings'), to, setTo)}
        </View>
        <Card fill={fill} style={{ padding: 16, marginTop: 16 }}>
          {lines.map((l, i) => (
            <View key={i} style={{ flexDirection: 'row', paddingVertical: 4 }}>
              <Text variant="bodyBold" style={{ minWidth: 72 }}>
                {l.qty ? formatKitchen(toKitchenFraction(l.qty)) : ''}
                {l.qtyMax ? `–${formatKitchen(toKitchenFraction(l.qtyMax))}` : ''}
              </Text>
              <Text variant="body" style={{ flex: 1 }}>
                {l.unit ? `${l.unit} ` : ''}
                {l.name}
              </Text>
            </View>
          ))}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}
