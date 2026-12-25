import React, { useState } from 'react';
import { View } from 'react-native';
import { Press } from '../../ui/Press';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { isRtl } from '../../i18n/fontPolicy';
import { geometry } from '../../design/tokens';
import { Icon } from '../../ui/Icon';
import { usePro } from '../../state/pro';
import { Sheet } from '../../ui/Sheet';
import { Text } from '../../ui/Text';
import { useTheme } from '../../ui/theme';
import { availableByGroup, getModule, type ModuleDef, type ModuleId } from '../registry';

function ModuleRow({ m, active, onPress }: { m: ModuleDef; active: boolean; onPress: () => void }) {
  const { t, i18n } = useTranslation();
  const { t: th, accent } = useTheme();
  // a line still waiting for its translation starts on the same edge as the translated ones
  const dir = { writingDirection: isRtl(i18n.language) ? 'rtl' : 'ltr' } as const;
  const isPro = usePro((s) => s.isPro);
  const name = t(m.titleKey);
  return (
    <Press
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={`${name}. ${t(m.blurbKey)}`}
      style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', paddingVertical: 4 }}
    >
      {/* the one blue square marks where you are (colour is backed by the selected state) */}
      <View
        style={{
          width: 12,
          height: 12,
          marginEnd: 12,
          borderWidth: active ? geometry.borderThin : 0,
          borderColor: th.border,
          backgroundColor: active ? accent : 'transparent',
        }}
      />
      <View style={{ flex: 1 }}>
        <Text variant="h3" style={dir}>{name}</Text>
        <Text variant="small" tone="soft" style={dir}>{t(m.blurbKey)}</Text>
      </View>
      {m.pro && !isPro ? <Text variant="micro" tone="soft" style={{ marginStart: 8 }}>{t('home.proTag')}</Text> : null}
    </Press>
  );
}

/**
 * The title in the header: shows the workspace you are in (its `children`), with a small chevron; tapping it lists every
 * available workspace in its two groups. Choosing one replaces the current screen, so there is
 * only ever one workspace on screen (and one step back to the toolbox).
 */
export function ModuleSwitcher({ moduleId, children }: { moduleId: ModuleId; children: React.ReactNode }) {
  const { t } = useTranslation();
  const { t: th } = useTheme();
  const [open, setOpen] = useState(false);
  const name = t(getModule(moduleId).titleKey);

  const choose = (m: ModuleDef) => {
    setOpen(false);
    if (m.id !== moduleId) router.replace(m.route as never);
  };

  return (
    <>
      <Press
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={t('modules.current', { name })}
        style={{ flex: 1, minHeight: geometry.hit, flexDirection: 'row', alignItems: 'center', gap: 8 }}
      >
        {children}
        <Icon name="chev-down" size={20} color={th.inkSoft} />
      </Press>
      <Sheet visible={open} onClose={() => setOpen(false)} title={t('modules.switch')}>
        {availableByGroup().map((g) => (
          <View key={g.group} style={{ marginTop: 8 }}>
            <View style={{ flexDirection: 'row' }}>
              <Text variant="small" tone="soft" accessibilityRole="header">{t(g.titleKey)}</Text>
            </View>
            {g.modules.map((m) => (
              <ModuleRow key={m.id} m={m} active={m.id === moduleId} onPress={() => choose(m)} />
            ))}
          </View>
        ))}
      </Sheet>
    </>
  );
}
