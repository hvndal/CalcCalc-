import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { isRtl } from '../i18n/fontPolicy';
import { geometry } from '../design/tokens';
import { Text } from './Text';

/** Standard tool screen: back link, pixel title, scrolling body. Matches calculator / cooking. */
export function Screen({ title, children }: { title: string; children: React.ReactNode }) {
  const { t, i18n } = useTranslation();
  const arrow = isRtl(i18n.language) ? '→' : '←';
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel={t('home.title')}
          style={{ minHeight: geometry.hit, justifyContent: 'center', alignSelf: 'flex-start' }}
        >
          <Text variant="small" tone="accent">{arrow} {t('home.title')}</Text>
        </Pressable>
        <Text variant="h1" accessibilityRole="header" style={{ marginBottom: 12 }}>{title}</Text>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

/** Wrapping row of pills / chips. */
export function Row({ children, style }: { children: React.ReactNode; style?: object }) {
  return <View style={[{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8 }, style]}>{children}</View>;
}
