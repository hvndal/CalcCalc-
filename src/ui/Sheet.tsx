import React, { useEffect, useMemo, useState } from 'react';
import { Modal, PanResponder, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { isRtl } from '../i18n/fontPolicy';
import { useReviewBlocker } from '../features/reviewBlock';
import { geometry, motion } from '../design/tokens';
import { IconButton } from './Icon';
import { Text } from './Text';
import { useTheme } from './theme';
import { useLatest } from './useLatest';
import { useMotionMode } from './Motion';
import { backdropAlpha, dragOffset, shouldDismiss, sheetStyle } from './motionPlan';

interface Props {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}

const FADE_MS = 150; // effects band; a fade is allowed under Reduce Motion, so it opts out of the automatic jump

/**
 * In-page bottom sheet: paper panel with an ink top edge over a dimmed page.
 * It slides up from the bottom (tier 3 tell spring) with a grabber, and the grabber / title row can be dragged down
 * to dismiss. Under Reduce Motion, calm mode and screenshot builds it fades instead of travelling.
 * Closes on the backdrop, the "close" link, a drag down, the Android back button, Escape on web
 * (both arrive through Modal's onRequestClose) and the iOS VoiceOver escape gesture.
 * The API is unchanged: the parent still owns `visible`.
 */
export function Sheet({ visible, onClose, title, children }: Props) {
  const { t, i18n } = useTranslation();
  const { t: th } = useTheme();
  const insets = useSafeAreaInsets();
  const mode = useMotionMode();
  // the review prompt is never asked while a sheet is open
  useReviewBlocker(visible);
  const style = sheetStyle(mode);
  const { height: screenH } = useWindowDimensions();
  const H = Math.max(screenH, 1);

  // The Modal itself has no animation, so it stays mounted until the exit has played.
  const [mounted, setMounted] = useState(visible);
  const ty = useSharedValue(visible && style === 'slide' ? 0 : H); // px the panel is pushed down
  const fade = useSharedValue(visible ? 1 : 0); // panel and backdrop opacity
  // opening mounts the Modal in the same render (no extra pass through an effect)
  if (visible && !mounted) setMounted(true);
  // newest props for the animation-complete callback and the drag release, which outlive this render
  const getVisible = useLatest(visible);
  const getOnClose = useLatest(onClose);

  const unmountIfClosed = () => { if (!getVisible()) setMounted(false); };

  useEffect(() => {
    if (visible) {
      if (style === 'slide') {
        fade.set(1);
        ty.set(withSpring(0, { mass: motion.tell.mass, stiffness: motion.tell.stiffness, damping: motion.tell.damping }));
      } else {
        ty.set(0);
        fade.set(withTiming(1, { duration: FADE_MS, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.Never }));
      }
    } else if (style === 'slide') {
      ty.set(withTiming(H, { duration: 220, easing: Easing.in(Easing.quad) }, (done) => { if (done) scheduleOnRN(unmountIfClosed); }));
    } else {
      fade.set(withTiming(0, { duration: FADE_MS, easing: Easing.in(Easing.quad), reduceMotion: ReduceMotion.Never }, (done) => { if (done) scheduleOnRN(unmountIfClosed); }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- unmountIfClosed reads refs; the animation restarts only when these change
  }, [visible, style, H]);

  // Drag down on the grabber and title row (not the scrolling body, so scrolling never fights the drag).
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) => g.dy > 4 && Math.abs(g.dy) > Math.abs(g.dx),
    onPanResponderMove: (_e, g) => { ty.set(dragOffset(g.dy)); },
    onPanResponderRelease: (_e, g) => {
      if (shouldDismiss(g.dy, g.vy)) getOnClose()(); // the effect above plays the exit from where the finger left it
      else ty.set(withSpring(0, { mass: motion.settle.mass, stiffness: motion.settle.stiffness, damping: motion.settle.damping }));
    },
    onPanResponderTerminate: () => {
      ty.set(withSpring(0, { mass: motion.settle.mass, stiffness: motion.settle.stiffness, damping: motion.settle.damping }));
    },
  }), [ty, getOnClose]);

  const panel = useAnimatedStyle(() => ({ opacity: fade.get(), transform: [{ translateY: ty.get() }] }));
  const dim = useAnimatedStyle(() => ({ opacity: backdropAlpha(ty.get(), H, fade.get()) }));

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      {/* On web the modal is mounted outside the app root, so it needs its own text direction. */}
      <View style={{ flex: 1, justifyContent: 'flex-end' }} {...({ dir: isRtl(i18n.language) ? 'rtl' : 'ltr' } as object)}>
        <Animated.View
          pointerEvents="box-none"
          style={[{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: th.shadow }, dim]}
        >
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t('modules.close')}
            testID="sheet-backdrop"
            style={{ flex: 1 }}
          />
        </Animated.View>
        <Animated.View
          accessibilityViewIsModal
          onAccessibilityEscape={onClose}
          style={[{
            maxHeight: '85%',
            backgroundColor: th.bg,
            borderTopWidth: geometry.border,
            borderStartWidth: geometry.border,
            borderEndWidth: geometry.border,
            borderTopLeftRadius: geometry.radius.sheet,
            borderTopRightRadius: geometry.radius.sheet,
            borderColor: th.border,
            paddingBottom: Math.max(insets.bottom, 16),
          }, panel]}
        >
          <View {...pan.panHandlers} style={{ paddingTop: 8 }}>
            {/* the grabber is decoration for the eye; close is always available as a button */}
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: geometry.radius.pill, backgroundColor: th.border, opacity: 0.35, marginBottom: 6 }}
            />
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20 }}>
              <Text variant="h2" accessibilityRole="header" style={{ flexShrink: 1 }}>{title}</Text>
              <View style={{ marginStart: 12 }}>
                <IconButton icon="close" onPress={onClose} label={t('modules.close')} />
              </View>
            </View>
          </View>
          <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 8 }} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}
