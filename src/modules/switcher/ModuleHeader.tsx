import React, { useEffect } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { typeScale } from '../../design/tokens';
import { Art } from '../../ui/Art';
import { IconButton } from '../../ui/Icon';
import { Text } from '../../ui/Text';
import type { ModuleExample } from '../examples';
import { getModule, type ModuleId } from '../registry';
import { takePendingExample } from '../pending';
import { HowItWorks } from './HowItWorks';
import { ModuleSwitcher } from './ModuleSwitcher';

interface Props {
  /** The workspace this screen belongs to. Without it there is only back and the title. */
  moduleId?: ModuleId;
  /** The name in the middle. Defaults to the workspace's name. */
  title?: string;
  onExample?: (example: ModuleExample) => void;
  /** Where back goes when it is not "the screen before" (a section inside a workspace). */
  onBack?: () => void;
  /** One extra 44 pt button before the "?" (the calculator's history). */
  action?: React.ReactNode;
}

/**
 * The header every screen shares: back, the tool's drawing and name (tap it to switch tool), then at most two actions.
 * Every control is the same 44 pt square.
 */
export function ModuleHeader({ moduleId, title, onExample, onBack, action }: Props) {
  const { t } = useTranslation();
  // a workspace opened by a deep link has nothing to go back to: land on the toolbox instead
  const back = onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')));
  // a task chosen on Home arrives with its example: fill it in once, on first show
  useEffect(() => {
    if (!moduleId || !onExample) return;
    const index = takePendingExample(moduleId);
    if (index === null) return;
    const key = getModule(moduleId).examples[index];
    onExample({ index, key, text: t(key) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const name = title ?? (moduleId ? t(getModule(moduleId).titleKey) : '');
  // a long name is set smaller rather than cut off: the room left after the buttons, the drawing and the chevron
  const { width, fontScale } = useWindowDimensions();
  const buttons = 1 + (action ? 1 : 0) + (moduleId ? 1 : 0);
  const room = Math.min(width, 520) - 40 - buttons * 58 - (moduleId ? 28 + 8 + 20 + 8 : 0);
  const fits = Math.floor(room / (Math.max(name.length, 1) * 0.63 * Math.min(fontScale, 1.3)));
  const size = Math.min(typeScale.h2.size, Math.max(16, fits));
  const label = (
    <Text variant="h2" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} maxFontSizeMultiplier={1.3} accessibilityRole="header" style={{ flexShrink: 1, fontSize: size }}>{name}</Text>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 56, gap: 12, marginBottom: 8 }}>
      <IconButton icon="back" onPress={back} label={t('header.back')} testID="header-back" />
      {moduleId ? (
        <ModuleSwitcher moduleId={moduleId}>
          <Art kind={moduleId} size={28} />
          {label}
        </ModuleSwitcher>
      ) : (
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}>{label}</View>
      )}
      {action}
      {moduleId ? <HowItWorks moduleId={moduleId} onExample={onExample} /> : null}
    </View>
  );
}
