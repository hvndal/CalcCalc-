import React, { useEffect, useState } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { IconName } from '../../design/illustrations/icons';
import { geometry } from '../../design/tokens';
import { Icon } from '../../ui/Icon';
import { Press } from '../../ui/Press';
import { Text } from '../../ui/Text';
import { useTheme } from '../../ui/theme';
import { placeMenu, type Rect } from './menuPlace';

export interface MenuItem { id: string; label: string; icon: IconName; onPress: () => void }

const ROW = 46;
const WIDTH = 220;

/**
 * "Hold a number": our own menu, in the house style. The page dims, the held card stays lit, and the choices sit under
 * it. It is drawn inside the screen rather than as a Modal, so a sheet it opens (share, this number, steps) is never
 * presented while another modal is going away, which iOS drops. Closes on a tap outside, the escape gesture and Back.
 */
export function HoldMenu({ items, held, page, rtl, onClose }: {
  items: MenuItem[];
  /** Where the held card is, in the page's own points. */
  held: Rect;
  page: { width: number; height: number };
  rtl: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { t: th } = useTheme();
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { onClose(); return true; });
    return () => sub.remove();
  }, [onClose]);
  // rows grow with large text, so the height is measured; the estimate only places the first frame
  const [rows, setRows] = useState(items.length * (ROW + 2));
  const at = placeMenu(held, page, { width: WIDTH, height: rows + 9 }, rtl);
  const dim = { position: 'absolute', backgroundColor: th.bg, opacity: 0.8 } as const;
  const below = held.y + held.height;
  return (
    // measured positions are physical: a left-to-right overlay keeps native RTL from swapping left and right; the rows turn back
    <View style={[StyleSheet.absoluteFill, { direction: 'ltr' }]} accessibilityViewIsModal onAccessibilityEscape={onClose}>
      {/* four panes round the held card, so that it alone stays lit */}
      {[
        { left: 0, right: 0, top: 0, height: Math.max(held.y, 0) },
        { left: 0, right: 0, top: below, bottom: 0 },
        { left: 0, width: Math.max(held.x, 0), top: held.y, height: held.height },
        { left: held.x + held.width, right: 0, top: held.y, height: held.height },
      ].map((pane, i) => <View key={i} pointerEvents="none" style={[dim, pane]} />)}
      <Pressable testID="hold-backdrop" accessibilityRole="button" accessibilityLabel={t('modules.close')} onPress={onClose} style={StyleSheet.absoluteFill} />
      <View accessibilityRole="menu" style={{ position: 'absolute', left: at.x, top: at.y, width: WIDTH, maxHeight: at.maxHeight }}>
        <View style={{ position: 'absolute', left: geometry.shadow.card, top: geometry.shadow.card, right: -geometry.shadow.card, bottom: -geometry.shadow.card, backgroundColor: th.shadow }} />
        <View style={{ flexShrink: 1, backgroundColor: th.surface, borderWidth: geometry.border, borderColor: th.border }}>
          <ScrollView bounces={false}>
            <View style={{ direction: rtl ? 'rtl' : 'ltr' }} onLayout={(e) => setRows(e.nativeEvent.layout.height)}>
              {items.map((item, i) => (
                <View key={item.id}>
                  {i > 0 ? <View style={{ height: 2, backgroundColor: th.border, opacity: 0.2 }} /> : null}
                  <Press
                    accessibilityRole="menuitem"
                    accessibilityLabel={item.label}
                    testID={`hold-${item.id}`}
                    onPress={item.onPress}
                    style={{ minHeight: ROW, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', columnGap: 12 }}
                  >
                    <Text variant="bodyBold" style={{ flexShrink: 1 }}>{item.label}</Text>
                    <Icon name={item.icon} />
                  </Press>
                </View>
              ))}
            </View>
          </ScrollView>
        </View>
      </View>
    </View>
  );
}
