import React, { useEffect } from 'react';
import { View } from 'react-native';
import { Press } from '../../ui/Press';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { isRtl } from '../../i18n/fontPolicy';
import { geometry } from '../../design/tokens';
import { Text } from '../../ui/Text';
import type { ModuleExample } from '../examples';
import { getModule, type ModuleId } from '../registry';
import { takePendingExample } from '../pending';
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
  // a task chosen on Home arrives with its example: fill it in once, on first show
  useEffect(() => {
    if (!moduleId || !onExample) return;
    const index = takePendingExample(moduleId);
    if (index === null) return;
    const key = getModule(moduleId).examples[index];
    onExample({ index, key, text: t(key) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Press
        onPress={back}
        accessibilityRole="button"
        accessibilityLabel={t('home.title')}
        style={{ minHeight: geometry.hit, justifyContent: 'center', marginEnd: 8 }}
      >
        <Text variant="small" tone="accent">{arrow} {t('home.title')}</Text>
      </Press>
      {moduleId ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', flexShrink: 1 }}>
          <ModuleSwitcher moduleId={moduleId} />
          <HowItWorks moduleId={moduleId} onExample={onExample} />
        </View>
      ) : null}
    </View>
  );
}
