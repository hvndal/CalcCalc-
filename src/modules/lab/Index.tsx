import React from 'react';
import { View, useWindowDimensions } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SvgXml } from 'react-native-svg';
import { geometry, palette } from '../../design/tokens';
import { Card } from '../../ui/Card';
import { Icon } from '../../ui/Icon';
import { Press } from '../../ui/Press';
import { Text } from '../../ui/Text';
import { useTheme } from '../../ui/theme';
import { sectionArt } from './sectionArt';
import { MORE_MODES, SECTIONS, type Section } from './sections';

/** The Lab's front page: one card per workbench, each saying what is inside. */
export function LabIndex({ free, onOpen }: { free: boolean; onOpen: (s: Section) => void }) {
  const { t } = useTranslation();
  const { fill, t: th } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const narrow = width < 390;
  const chip = narrow ? 40 : 52;
  // two cards side by side, until the text is too large or a name is too long for half a screen (other languages)
  const room = (width - 52) / 2 - (narrow ? 20 : 24) - chip - (narrow ? 6 : 10);
  const longest = Math.max(...SECTIONS.map((s) => t(`lab.${s}`).length));
  const one = fontScale >= 1.35 || longest * 9.2 * fontScale > room;
  const rows: Section[][] = [];
  for (let i = 0; i < SECTIONS.length; i += one ? 1 : 2) rows.push(SECTIONS.slice(i, i + (one ? 1 : 2)));
  return (
    <>
      <Text variant="small" tone="soft" style={{ marginBottom: 12 }}>{t('lab.index.intro')}</Text>
      {rows.map((row) => (
        <View key={row[0]} style={{ flexDirection: 'row', columnGap: 12, marginBottom: 12 }}>
          {row.map((s) => {
            const name = t(`lab.${s}`);
            const modes = t(`lab.index.modes.${s}`, { n: MORE_MODES[s] ?? 0 });
            return (
              <Press key={s} sink onPress={() => onOpen(s)} accessibilityRole="button" accessibilityLabel={`${name}, ${modes}`} testID={`lab-card-${s}`} style={{ flex: 1 }}>
                <Card shadow={geometry.shadow.key} style={{ flexGrow: 1, minHeight: one ? undefined : 124, padding: narrow ? 8 : 10, rowGap: 6 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: narrow ? 6 : 10 }}>
                    <View style={{ width: chip, height: chip - 2, alignItems: 'center', justifyContent: 'center', backgroundColor: fill, borderWidth: geometry.border, borderColor: palette.ink }}>
                      <SvgXml xml={sectionArt(s)} width={chip - 8} height={chip - 12} />
                    </View>
                    <Text variant="bodyBold" numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7} style={{ flex: 1 }}>{name}</Text>
                  </View>
                  <Text variant="micro" tone="soft">{modes}</Text>
                </Card>
              </Press>
            );
          })}
        </View>
      ))}
      {free ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 10, paddingVertical: 10, paddingHorizontal: 12, borderWidth: geometry.border, borderStyle: 'dashed', borderColor: th.border }}>
          <Icon name="lock" />
          <Text variant="micro" tone="soft" style={{ flex: 1 }}>{t('lab.index.free')}</Text>
        </View>
      ) : null}
    </>
  );
}
