import React, { useState } from 'react';
import { View } from 'react-native';
import { Press } from '../../ui/Press';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { geometry, palette } from '../../design/tokens';
import { usePro } from '../../state/pro';
import { Sheet } from '../../ui/Sheet';
import { OnFill, Text } from '../../ui/Text';
import { useTheme } from '../../ui/theme';
import { availableByGroup, getModule, type ModuleDef, type ModuleId } from '../registry';

/** Small down-pointing triangle drawn with borders (no font has to carry a caret glyph). */
function Caret({ color }: { color: string }) {
  return (
    <View
      style={{
        width: 0,
        height: 0,
        marginStart: 6,
        borderLeftWidth: 4,
        borderRightWidth: 4,
        borderTopWidth: 5,
        borderLeftColor: 'transparent',
        borderRightColor: 'transparent',
        borderTopColor: color,
      }}
    />
  );
}

function ModuleRow({ m, active, onPress }: { m: ModuleDef; active: boolean; onPress: () => void }) {
  const { t } = useTranslation();
  const { t: th, accent } = useTheme();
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
        <Text variant="h3">{name}</Text>
        <Text variant="small" tone="soft">{t(m.blurbKey)}</Text>
      </View>
      {m.pro && !isPro ? <Text variant="micro" tone="soft" style={{ marginStart: 8 }}>{t('home.proTag')}</Text> : null}
    </Press>
  );
}

/**
 * The module pill in the top bar: shows the workspace you are in; tapping it lists every
 * available workspace in its two groups. Choosing one replaces the current screen, so there is
 * only ever one workspace on screen (and one step back to the toolbox).
 */
export function ModuleSwitcher({ moduleId }: { moduleId: ModuleId }) {
  const { t } = useTranslation();
  const { t: th, fill } = useTheme();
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
        style={{ minHeight: geometry.hit, justifyContent: 'center', flexShrink: 1 }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            paddingHorizontal: 12,
            paddingVertical: 6,
            borderRadius: geometry.radius.pill,
            borderWidth: geometry.borderThin,
            borderColor: th.border,
            backgroundColor: fill,
          }}
        >
          <OnFill.Provider value>
            <Text variant="small" numberOfLines={1} style={{ flexShrink: 1 }}>{name}</Text>
          </OnFill.Provider>
          <Caret color={palette.ink} />
        </View>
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
