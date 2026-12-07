import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useSettings } from '../src/state/settings';
import { usePro } from '../src/state/pro';
import { geometry } from '../src/design/tokens';
import { Card, Text, useTheme } from '../src/ui';

const TOOLS = ['calculator', 'cooking', 'build', 'money', 'school', 'lab'] as const;
const FILLS = ['rose', 'cream', 'mint'] as const;

export default function Home() {
  const { t } = useTranslation();
  const { fill } = useTheme();
  const onboarded = useSettings((s) => s.onboarded);
  const isPro = usePro((s) => s.isPro);
  if (!onboarded) return <Redirect href="/onboarding" />;
  const fills = { rose: fill, cream: '#F9F2D3', mint: '#D4E7D9' };
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text variant="h1">{t('home.title')}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={t('home.settings')} onPress={() => router.push('/settings')} style={{ minHeight: geometry.hit, minWidth: geometry.hit, justifyContent: 'center', alignItems: 'flex-end' }}>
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
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text variant="h3">{t(`tools.${k}.name`)}</Text>
                  {k === 'lab' && !isPro ? <Text variant="micro" tone="soft">{t('home.proTag')}</Text> : null}
                </View>
                <Text variant="small" tone="soft">{t(`tools.${k}.blurb`)}</Text>
              </Card>
            </Pressable>
          ))}
        </View>
        {!isPro ? (
          <Pressable accessibilityRole="button" accessibilityLabel={t('home.pro')} onPress={() => router.push('/paywall')} style={{ marginTop: 8, minHeight: geometry.hit }}>
            <Card fill={fill} style={{ padding: 14 }}>
              <Text variant="h3">{t('home.pro')}</Text>
              <Text variant="small" tone="soft">{t('home.proBlurb')}</Text>
            </Card>
          </Pressable>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
