import React, { useState } from 'react';
import { View } from 'react-native';
import { Press } from '../../ui/Press';
import { useTranslation } from 'react-i18next';
import { geometry } from '../../design/tokens';
import { Card } from '../../ui/Card';
import { Sheet } from '../../ui/Sheet';
import { Text } from '../../ui/Text';
import { useTheme } from '../../ui/theme';
import type { ModuleExample } from '../examples';
import { getModule, type ModuleId } from '../registry';

const MONO = { fontFamily: 'CourierPrime_700Bold' } as const;
/** Logic examples use the face that has ¬ ∧ ∨ → ↔. */
const SYMBOLS = { fontFamily: 'JetBrainsMono_700Bold' } as const;

interface Props {
  moduleId: ModuleId;
  /** When given, the examples are tappable and the tapped one is handed to the screen. */
  onExample?: (example: ModuleExample) => void;
}

/**
 * The "?" next to the module pill: what this mode does in one line, plus three concrete examples.
 * Fixed text from the registry and the locale file; nothing is generated.
 */
export function HowItWorks({ moduleId, onExample }: Props) {
  const { t } = useTranslation();
  const { t: th, fill } = useTheme();
  const [open, setOpen] = useState(false);
  const m = getModule(moduleId);
  const name = t(m.titleKey);

  const examples: ModuleExample[] = m.examples.map((key, i) => ({ index: i as 0 | 1 | 2, key, text: t(key) }));
  const pick = (ex: ModuleExample) => {
    setOpen(false);
    onExample?.(ex);
  };

  return (
    <>
      <Press
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={t('modules.how.title', { name })}
        style={{ minHeight: geometry.hit, minWidth: geometry.hit, alignItems: 'center', justifyContent: 'center' }}
      >
        <View
          style={{
            width: 30,
            height: 30,
            borderRadius: geometry.radius.pill,
            borderWidth: geometry.borderThin,
            borderColor: th.border,
            backgroundColor: th.surface,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text variant="bodyBold" style={[MONO, { lineHeight: 20 }]}>?</Text>
        </View>
      </Press>
      <Sheet visible={open} onClose={() => setOpen(false)} title={t('modules.how.title', { name })}>
        <Text variant="body" style={{ marginTop: 4 }}>{t(m.howKey)}</Text>
        <Text variant="small" tone="soft" style={{ marginTop: 12, marginBottom: 4 }}>
          {t(onExample ? 'modules.how.try' : 'modules.how.examples')}
        </Text>
        {examples.map((ex) => {
          // a recipe is several lines; show it on one row, hand the screen the original
          const label = ex.text.split('\n').join(' · ');
          const row = (
            <Card fill={onExample ? fill : undefined} shadow={geometry.shadow.key} style={{ paddingHorizontal: 12, paddingVertical: 10, marginTop: 8 }}>
              <Text variant="body" style={m.id === 'discrete' ? SYMBOLS : MONO}>{label}</Text>
            </Card>
          );
          return onExample ? (
            <Press key={ex.key} onPress={() => pick(ex)} accessibilityRole="button" accessibilityLabel={label} style={{ minHeight: geometry.hit }}>
              {row}
            </Press>
          ) : (
            <View key={ex.key}>{row}</View>
          );
        })}
      </Sheet>
    </>
  );
}
