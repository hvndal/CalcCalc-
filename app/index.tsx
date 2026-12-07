import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useSettings } from '../src/state/settings';
import { usePro } from '../src/state/pro';
import { geometry } from '../src/design/tokens';
import { availableByGroup } from '../src/modules/registry';
import { Card, Text, useTheme } from '../src/ui';

const FILLS = ['rose', 'cream', 'mint'] as const;

export default function Home() {
  const { t } = useTranslation();
  const { fill } = useTheme();
  const onboarded = useSettings((s) => s.onboarded);
  const isPro = usePro((s) => s.isPro);
  if (!onboarded) return <Redirect href="/onboarding" />;
  const fills = { rose: fill, cream: '#F9F2D3', mint: '#D4E7D9' };
  // tiles come from the module registry; the pink / cream / mint rotation runs on across both groups
  let n = 0;
  const groups = availableByGroup().map((g) => ({ ...g, modules: g.modules.map((m) => ({ m, i: n++ })) }));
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
        {groups.map((g) => (
          <View key={g.group} style={{ marginBottom: 8 }}>
            {/* the row keeps the heading at the start edge even when its text falls back to English in a right-to-left page */}
            <View style={{ flexDirection: 'row', marginBottom: 2 }}>
              <Text variant="small" tone="soft" accessibilityRole="header">{t(g.titleKey)}</Text>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 }}>
              {g.modules.map(({ m, i }) => (
                <Pressable
                  key={m.id}
                  accessibilityRole="button"
                  accessibilityLabel={t(m.titleKey)}
                  onPress={() => router.push(m.route as never)}
                  style={{ width: '50%', padding: 6 }}
                >
                  <Card fill={fills[FILLS[i % 3]]} style={{ padding: 14, minHeight: 120, justifyContent: 'space-between' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                      <Text variant="h3">{t(m.titleKey)}</Text>
                      {m.pro && !isPro ? <Text variant="micro" tone="soft">{t('home.proTag')}</Text> : null}
                    </View>
                    <Text variant="small" tone="soft">{t(m.blurbKey)}</Text>
                  </Card>
                </Pressable>
              ))}
            </View>
          </View>
        ))}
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
