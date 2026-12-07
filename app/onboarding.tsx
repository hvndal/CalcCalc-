import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useSettings } from '../src/state/settings';
import { Card, Key, Text, useTheme } from '../src/ui';

export default function Onboarding() {
  const { t } = useTranslation();
  const { t: th, accent, fill } = useTheme();
  const [i, setI] = useState(0);
  const fills = [fill, '#F9F2D3', '#D4E7D9'];
  const last = i === 2;
  const finish = () => {
    useSettings.getState().set({ onboarded: true });
    router.replace('/');
  };
  return (
    <SafeAreaView style={{ flex: 1, padding: 24, justifyContent: 'space-between' }}>
      <View style={{ alignItems: 'flex-end' }}>
        <Pressable accessibilityRole="button" onPress={finish}>
          <Text variant="small" tone="soft">{t('onboarding.skip')}</Text>
        </Pressable>
      </View>
      <Card fill={fills[i]} style={{ padding: 24, minHeight: 280, justifyContent: 'center' }}>
        <Text variant="h1">{t(`onboarding.s${i + 1}.title`)}</Text>
        <Text variant="body" style={{ marginTop: 12 }}>{t(`onboarding.s${i + 1}.body`)}</Text>
      </Card>
      <View>
        <View style={{ flexDirection: 'row', justifyContent: 'center', marginBottom: 16 }}>
          {[0, 1, 2].map((d) => (
            <View
              key={d}
              style={{ width: 10, height: 10, marginHorizontal: 4, borderRadius: 5, backgroundColor: d === i ? accent : th.dotInactive }}
            />
          ))}
        </View>
        <View style={{ height: 64, flexDirection: 'row' }}>
          <Key kind="primary" label={t(last ? 'onboarding.start' : 'onboarding.next')} onPress={() => (last ? finish() : setI(i + 1))} />
        </View>
      </View>
    </SafeAreaView>
  );
}
