import React from 'react';
import { View } from 'react-native';
import { Press } from '../../ui/Press';
import { useTranslation } from 'react-i18next';
import { geometry, palette } from '../../design/tokens';
import { Card } from '../../ui/Card';
import { Sheet } from '../../ui/Sheet';
import { OnFill, Text } from '../../ui/Text';
import { useTheme } from '../../ui/theme';
import type { WhyCard } from './why';

interface Props {
  /** The symbol as printed on the key, and its card. null = closed. */
  card: { symbol: string; why: WhyCard } | null;
  onClose: () => void;
  /** Puts the example on the screen. */
  onTry: (example: string) => void;
}

/**
 * "Why is this here?": opens with a real situation, then the name and what the key does, then says
 * plainly that the method does not have to be remembered. One example can be tapped onto the screen.
 */
export function WhySheet({ card, onClose, onTry }: Props) {
  const { t } = useTranslation();
  const { fill, accent } = useTheme();
  return (
    <Sheet visible={!!card} onClose={onClose} title={t('assist.why.title')}>
      {card ? (
        <>
          <Card fill={fill} style={{ padding: 14, marginBottom: 10, flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ width: 54, height: 54, borderWidth: geometry.border, borderColor: palette.ink, backgroundColor: palette.paperLift, alignItems: 'center', justifyContent: 'center', marginEnd: 12 }}>
              <Text variant="h2" style={{ fontFamily: 'CourierPrime_700Bold', color: palette.ink }}>{card.symbol}</Text>
            </View>
            <Text variant="bodyBold" style={{ flex: 1, fontSize: 18, lineHeight: 24 }}>{t(card.why.whenKey)}</Text>
          </Card>
          <Text variant="h3">{t(card.why.nameKey)}</Text>
          <Text variant="body" style={{ marginBottom: 10 }}>{t(card.why.doesKey)}</Text>
          <Text variant="small" tone="soft" style={{ marginBottom: 12 }}>{t('assist.why.noMemo')}</Text>
          <Press onPress={() => { onTry(card.why.example); onClose(); }} accessibilityRole="button" accessibilityLabel={`${t('assist.why.try')}: ${card.why.example}`}>
            <Card fill={accent} shadow={geometry.shadow.key} style={{ minHeight: 52, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 }}>
              <OnFill.Provider value={false}>
                <Text variant="bodyBold" tone="onAccent">{t('assist.why.try')}: <Text variant="bodyBold" tone="onAccent" style={{ fontFamily: 'CourierPrime_700Bold' }}>{card.why.example}</Text></Text>
              </OnFill.Provider>
            </Card>
          </Press>
        </>
      ) : null}
    </Sheet>
  );
}
