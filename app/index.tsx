import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useSettings } from '../src/state/settings';
import { Card, Text, useTheme } from '../src/ui';

const TOOLS = ['calculator', 'cooking', 'build', 'money', 'school', 'lab'] as const;
const FILLS = ['rose', 'cream', 'mint'] as const;

export default function Home() {
  const { t } = useTranslation();
  const { fill } = useTheme();
  const onboarded = useSettings((s) => s.onboarded);
  if (!onboarded) return <Redirect href="/onboarding" />;
  const fills = { rose: fill, cream: '#F9F2D3', mint: '#D4E7D9' };
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text variant="h1">{t('home.title')}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={t('home.settings')} onPress={() => router.push('/settings')}>
            <Text variant="small" tone="accent">{t('home.settings')}</Text>
          </Pressable>
        </View>
        <Text variant="script" tone="accent" style={{ marginBottom: 16 }}>{t('home.hint')} →</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 }}>
          {TOOLS.map((k, i) => (
            <Pressable
              key={k}
              accessibilityRole="button"
              accessibilityLabel={t(`tools.${k}.name`)}
              onPress={() => router.push(`/${k}` as never)}
              style={{ width: '50%', padding: 6 }}
            >
              <Card fill={fills[FILLS[i % 3]]} style={{ padding: 14, minHeight: 120, justifyContent: 'space-between' }}>
                <Text variant="h3">{t(`tools.${k}.name`)}</Text>
                <Text variant="small" tone="soft">{t(`tools.${k}.blurb`)}</Text>
              </Card>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
