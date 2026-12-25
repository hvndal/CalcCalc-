import React from 'react';
import { View } from 'react-native';
import { geometry } from '../../design/tokens';
import { useTranslation } from 'react-i18next';
import { Press } from '../../ui/Press';
import { Sheet } from '../../ui/Sheet';
import { Text } from '../../ui/Text';
import { useTheme } from '../../ui/theme';
import { entryText, type HistoryEntry } from './history';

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
