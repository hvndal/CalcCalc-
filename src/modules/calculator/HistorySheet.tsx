import React from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { geometry } from '../../design/tokens';
import { GradientFill } from '../../ui/Gradient';
import { pillFill } from '../../ui/gradientPlan';
import { Press } from '../../ui/Press';
import { Sheet } from '../../ui/Sheet';
import { OnFill, Text } from '../../ui/Text';
import { useTheme } from '../../ui/theme';
import { entryText, type HistoryEntry } from './history';

const SH = geometry.shadow.pill;

/** The "History" pill in the header (Figma 10:1103): a filled pill with the 2 pt outline and the 2 pt hard shadow. */
export function HistoryPill({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  const { t: th, fill } = useTheme();
  return (
    <Press kind="open" onPress={onPress} accessibilityRole="button" accessibilityLabel={t('calc.historyOpen')} style={{ minHeight: geometry.hit, justifyContent: 'center' }}>
      <View style={{ marginRight: SH, marginBottom: SH }}>
        <View style={{ position: 'absolute', left: SH, top: SH, right: -SH, bottom: -SH, borderRadius: geometry.radius.pill, backgroundColor: th.shadow }} />
        <View style={{ minHeight: 36, paddingHorizontal: 16, justifyContent: 'center', borderRadius: geometry.radius.pill, borderWidth: geometry.border, borderColor: th.border, backgroundColor: fill, overflow: 'hidden' }}>
          <GradientFill spec={pillFill(fill)} />
          <OnFill.Provider value>
            <Text variant="small" style={{ fontFamily: 'CourierPrime_700Bold' }}>{t('calc.historyTitle')}</Text>
          </OnFill.Provider>
        </View>
      </View>
    </Press>
  );
}

interface Props {
  visible: boolean;
  onClose: () => void;
  entries: HistoryEntry[];
  /** Tapping a row puts that sum back on the display. */
  onUse: (e: HistoryEntry) => void;
  onRemove: (e: HistoryEntry) => void;
  onClear: () => void;
}

/** The recent calculations (the last 20), newest first. Saved ones carry a small mark. */
export function HistorySheet({ visible, onClose, entries, onUse, onRemove, onClear }: Props) {
  const { t } = useTranslation();
  const { t: th, accent } = useTheme();
  return (
    <Sheet visible={visible} onClose={onClose} title={t('calc.historyTitle')}>
      {entries.length === 0 ? (
        <Text variant="body" tone="soft" style={{ marginTop: 8 }}>{t('calc.historyEmpty')}</Text>
      ) : (
        <View style={{ marginTop: 4 }}>
          {entries.map((e) => (
            <View key={`${e.at}-${e.expr}`} style={{ flexDirection: 'row', alignItems: 'center', borderBottomWidth: geometry.borderThin, borderColor: th.border }}>
              <Press
                onPress={() => onUse(e)}
                accessibilityRole="button"
                accessibilityLabel={t('calc.historyUse', { line: entryText(e) })}
                style={{ flex: 1, minHeight: 56, justifyContent: 'center', paddingVertical: 6 }}
              >
                <Text variant="small" tone="soft" numberOfLines={1} style={{ fontFamily: 'CourierPrime_400Regular' }}>{e.expr}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Text variant="bodyBold" numberOfLines={1} style={{ fontFamily: 'CourierPrime_700Bold', flexShrink: 1 }}>= {e.answer}</Text>
                  {e.saved ? (
                    <View accessible accessibilityLabel={t('calc.historySaved')} style={{ marginStart: 8, width: 10, height: 10, backgroundColor: accent, borderWidth: geometry.borderThin, borderColor: th.border }} />
                  ) : null}
                </View>
              </Press>
              <Press
                kind="select"
                onPress={() => onRemove(e)}
                accessibilityRole="button"
                accessibilityLabel={t('calc.historyRemove', { line: entryText(e) })}
                style={{ minHeight: geometry.hit, minWidth: geometry.hit, alignItems: 'center', justifyContent: 'center' }}
              >
                <Text variant="small" tone="soft">×</Text>
              </Press>
            </View>
          ))}
          <Press onPress={onClear} accessibilityRole="button" accessibilityLabel={t('calc.historyClear')} style={{ minHeight: geometry.hit, justifyContent: 'center', marginTop: 4 }}>
            <Text variant="small" tone="danger">{t('calc.historyClear')}</Text>
          </Press>
        </View>
      )}
    </Sheet>
  );
}
