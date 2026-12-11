import React from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { isRtl } from '../i18n/fontPolicy';
import { geometry } from '../design/tokens';
import { Text } from './Text';
import { useTheme } from './theme';

interface Props {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}

/**
 * In-page bottom sheet: paper panel with an ink top edge over a dimmed page.
 * Closes on the backdrop, the "close" link, the Android back button and Escape on web
 * (both arrive through Modal's onRequestClose).
 */
export function Sheet({ visible, onClose, title, children }: Props) {
  const { t, i18n } = useTranslation();
  const { t: th } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      {/* On web the modal is mounted outside the app root, so it needs its own text direction. */}
      <View style={{ flex: 1, justifyContent: 'flex-end' }} {...({ dir: isRtl(i18n.language) ? 'rtl' : 'ltr' } as object)}>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('modules.close')}
          testID="sheet-backdrop"
          style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.45)' }}
        />
        <View
          accessibilityViewIsModal
          style={{
            maxHeight: '85%',
            backgroundColor: th.bg,
            borderTopWidth: geometry.border,
            borderColor: th.border,
            paddingTop: 8,
            paddingBottom: Math.max(insets.bottom, 16),
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20 }}>
            <Text variant="h2" accessibilityRole="header" style={{ flexShrink: 1 }}>{title}</Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={t('modules.close')}
              style={{ minHeight: geometry.hit, minWidth: geometry.hit, justifyContent: 'center', alignItems: 'flex-end', marginStart: 12 }}
            >
              <Text variant="small" tone="accent">{t('modules.close')}</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 8 }} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
