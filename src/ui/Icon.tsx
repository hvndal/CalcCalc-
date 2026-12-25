import React from 'react';
import { I18nManager, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { iconSvg, type IconName } from '../design/illustrations/icons';
import { geometry, palette } from '../design/tokens';
import { isRtl } from '../i18n/fontPolicy';
import { Press } from './Press';
import { useTheme } from './theme';

/** Icons that point along the reading direction, mirrored in right-to-left languages. */
const DIRECTIONAL: ReadonlySet<IconName> = new Set<IconName>(['back', 'chev-right']);

/** One interface icon. Decorative: the control around it carries the label. */
export function Icon({ name, size = 24, color }: { name: IconName; size?: number; color?: string }) {
  const { t } = useTheme();
  const { i18n } = useTranslation();
  // react-native-web mirrors nothing by itself, and a native RTL layout does not mirror an SVG either
  const flip = DIRECTIONAL.has(name) && (isRtl(i18n.language) || I18nManager.isRTL);
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size, transform: flip ? [{ scaleX: -1 }] : undefined }}>
      <SvgXml xml={iconSvg(name, color ?? t.ink)} width={size} height={size} />
    </View>
  );
}

interface ButtonProps {
  icon: IconName;
  onPress: () => void;
  /** What a screen reader says: an icon alone says nothing. */
  label: string;
  hint?: string;
  fill?: string;
  testID?: string;
  selected?: boolean;
}

/** The one header control: a 44 pt square with an ink outline that sinks into its hard shadow. */
export function IconButton({ icon, onPress, label, hint, fill, testID, selected }: ButtonProps) {
  const { t } = useTheme();
  const sh = geometry.shadow.pill;
  return (
    <Press
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={selected === undefined ? undefined : { selected }}
      testID={testID}
      style={{ width: geometry.hit + sh, height: geometry.hit + sh }}
    >
      <View style={{ position: 'absolute', left: sh, top: sh, width: geometry.hit, height: geometry.hit, backgroundColor: t.shadow }} />
      <View style={{ width: geometry.hit, height: geometry.hit, alignItems: 'center', justifyContent: 'center', borderWidth: geometry.border, borderColor: t.border, backgroundColor: fill ?? t.surface }}>
        <Icon name={icon} color={fill ? palette.ink : t.ink} />
      </View>
    </Press>
  );
}
