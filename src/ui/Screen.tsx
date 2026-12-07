import React, { useContext } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { isRtl } from '../i18n/fontPolicy';
import { geometry, palette } from '../design/tokens';
import { OnFill, Text } from './Text';

import { useTheme } from './theme';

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

/** Thin divider inside cards. */
export function Rule() {
  const { t } = useTheme();
  const onFill = useContext(OnFill);
  return <View style={{ height: 1, backgroundColor: onFill ? palette.inkSoft : t.inkSoft, marginVertical: 10, opacity: 0.5 }} />;
}
