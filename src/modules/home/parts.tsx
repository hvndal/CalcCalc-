/** The pieces Home, Search and Settings share: the hard-shadowed box, the pro tag, a tool tile and a result row. */
import React from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { geometry, palette } from '../../design/tokens';
import { Art } from '../../ui/Art';
import { Icon } from '../../ui/Icon';
import { Press, useSink } from '../../ui/Press';
import { OnFill, Text } from '../../ui/Text';
import { useTheme } from '../../ui/theme';
import type { IconName } from '../../design/illustrations/icons';
import { highlight } from './highlight';

/** Flat fill, ink border and a hard offset shadow that fills its cell, so two tiles in a row stay the same height. */
export function HardBox({ fill, shadow = geometry.shadow.card - 2, radius = 0, children, style }: { fill?: string; shadow?: number; radius?: number; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const { t } = useTheme();
  const sink = useSink(shadow);
  return (
    <View style={{ flexGrow: 1, paddingRight: shadow, paddingBottom: shadow }}>
      <View pointerEvents="none" style={{ position: 'absolute', left: shadow, top: shadow, right: 0, bottom: 0, backgroundColor: t.shadow, borderRadius: radius }} />
      <Animated.View style={[{ flexGrow: 1, borderWidth: geometry.border, borderColor: t.border, borderRadius: radius, backgroundColor: fill ?? t.surface }, style, sink]}>
        <OnFill.Provider value={fill !== undefined}>{children}</OnFill.Provider>
      </Animated.View>
    </View>
  );
}

/** The black "pro" pill. On a pastel tile it is always ink on paper; on the page it follows the theme. */
export function ProTag({ onFill, style }: { onFill?: boolean; style?: StyleProp<ViewStyle> }) {
  const { t } = useTranslation();
  const { t: th } = useTheme();
  return (
    <View style={[{ backgroundColor: onFill ? palette.ink : th.ink, borderRadius: geometry.radius.pill, paddingHorizontal: 7, paddingVertical: 1 }, style]}>
      <Text variant="micro" maxFontSizeMultiplier={1.3} style={{ fontFamily: 'CourierPrime_700Bold', color: onFill ? palette.paper : th.bg }}>{t('home.proTag')}</Text>
    </View>
  );
}

/** `color`: ink on a pastel fill, where the theme's own ink would vanish at night. */
export function Chevron({ color }: { color?: string }) {
  return (
    <View style={{ opacity: 0.55 }}>
      <Icon name="chev-right" size={20} color={color} />
    </View>
  );
}

interface TileProps {
  art: string;
  name: string;
  blurb: string;
  fill: string;
  pro?: boolean;
  onPress: () => void;
  /** a narrow phone: a smaller drawing so long names keep one line */
  tight?: boolean;
}

/** A tool on Home: its own colour, its own drawing, its name and what it is for. */
export function ToolTile({ art, name, blurb, fill, pro, onPress, tight }: TileProps) {
  const { t } = useTranslation();
  return (
    <Press sink accessibilityRole="button" accessibilityLabel={pro ? `${name}, ${blurb}, ${t('home.proTag')}` : `${name}, ${blurb}`} onPress={onPress} style={{ flex: 1 }}>
      <HardBox fill={fill} style={{ minHeight: 76, flexDirection: 'row', alignItems: 'center', paddingStart: tight ? 6 : 10, paddingEnd: tight ? 4 : 8, paddingVertical: 8, gap: tight ? 6 : 8 }}>
        <Art kind={art} size={tight ? 32 : 40} />
        <View style={{ flex: 1, alignItems: 'flex-start' }}>
          <Text variant="bodyBold" numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.75} style={pro ? { paddingTop: 4 } : undefined}>{name}</Text>
          <Text variant="small" tone="soft" style={{ fontSize: 12, lineHeight: 16 }}>{blurb}</Text>
        </View>
        {pro ? <ProTag onFill style={{ position: 'absolute', top: 4, end: 4 }} /> : null}
      </HardBox>
    </Press>
  );
}

interface RowProps {
  art?: string;
  /** an interface icon instead of a drawing (number help) */
  icon?: IconName;
  fill: string;
  title: string;
  /** what was typed: its matches in the title are drawn in the accent */
  query?: string;
  crumb: string;
  pro?: boolean;
  onPress: () => void;
}

/** One search result: the tool's colour and drawing, what it is, where it lives. */
export function ResultRow({ art, icon, fill, title, query, crumb, pro, onPress }: RowProps) {
  const { t } = useTranslation();
  const { t: th, themeId, fill: pastel, accentInk } = useTheme();
  // accentInk is made for paper; at night the colourway's pastel is the readable one
  const hitColor = themeId === 'carbon' ? pastel : accentInk;
  return (
    <Press kind="open" accessibilityRole="button" accessibilityLabel={pro ? `${title}, ${crumb}, ${t('home.proTag')}` : `${title}, ${crumb}`} onPress={onPress} style={{ minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 }}>
      <View style={{ width: geometry.hit, height: geometry.hit, borderWidth: geometry.border, borderColor: th.border, backgroundColor: fill, alignItems: 'center', justifyContent: 'center' }}>
        {icon ? <Icon name={icon} color={palette.ink} /> : <Art kind={art ?? 'calculator'} size={30} />}
      </View>
      <View style={{ flex: 1, alignItems: 'flex-start' }}>
        <Text variant="bodyBold">
          {query ? highlight(title, query).map((s, i) => (s.hit ? <Text key={i} variant="bodyBold" style={{ color: hitColor }}>{s.text}</Text> : s.text)) : title}
        </Text>
        <Text variant="small" tone="soft" style={{ fontSize: 12, lineHeight: 16 }}>{crumb}</Text>
      </View>
      {pro ? <ProTag /> : null}
      <Chevron />
    </Press>
  );
}

/** The small bold label over a group. */
export function GroupLabel({ children }: { children: string }) {
  return (
    <View style={{ flexDirection: 'row' }}>
      <Text variant="small" tone="soft" accessibilityRole="header" style={{ fontSize: 12, lineHeight: 16, fontFamily: 'CourierPrime_700Bold' }}>{children}</Text>
    </View>
  );
}
