import React from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { isRtl } from '../../i18n/fontPolicy';
import { geometry } from '../../design/tokens';
import { Text } from '../../ui/Text';
import type { ModuleExample } from '../examples';
import type { ModuleId } from '../registry';
import { HowItWorks } from './HowItWorks';
import { ModuleSwitcher } from './ModuleSwitcher';

interface Props {
  /** The workspace this screen belongs to. Without it only the back link is shown. */
  moduleId?: ModuleId;
  onExample?: (example: ModuleExample) => void;
}

/**
 * The top row every workspace shares: back to the toolbox at the start, the module pill and the
 * "?" at the end. Used by `Screen` and by the two screens that lay themselves out (calculator, cooking).
 */
export function ModuleHeader({ moduleId, onExample }: Props) {
  const { t, i18n } = useTranslation();
  const arrow = isRtl(i18n.language) ? '→' : '←';
  // a workspace opened by a deep link has nothing to go back to: land on the toolbox instead
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Pressable
        onPress={back}
        accessibilityRole="button"
        accessibilityLabel={t('home.title')}
        style={{ minHeight: geometry.hit, justifyContent: 'center', marginEnd: 8 }}
      >
        <Text variant="small" tone="accent">{arrow} {t('home.title')}</Text>
      </Pressable>
      {moduleId ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', flexShrink: 1 }}>
          <ModuleSwitcher moduleId={moduleId} />
          <HowItWorks moduleId={moduleId} onExample={onExample} />
        </View>
      ) : null}
    </View>
  );
}
