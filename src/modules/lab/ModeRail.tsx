import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { geometry } from '../../design/tokens';
import { Icon } from '../../ui/Icon';
import { useMotionMode } from '../../ui/Motion';
import { Pill } from '../../ui/Pill';
import { Press } from '../../ui/Press';
import { Sheet } from '../../ui/Sheet';
import { Text } from '../../ui/Text';
import { useTheme } from '../../ui/theme';

export interface ModeOption<T extends string> {
  id: T;
  label: string;
  /** One plain line saying what the mode does (the sheet). */
  desc: string;
}

/** The modes in one scrolling row, and an "all N" pill that lists them with a line about each. */
export function ModeRail<T extends string>({ modes, value, onChange, title }: { modes: readonly ModeOption<T>[]; value: T; onChange: (id: T) => void; title: string }) {
  const { t } = useTranslation();
  const { t: th } = useTheme();
  const motion = useMotionMode();
  const [open, setOpen] = useState(false);
  const rail = useRef<React.ElementRef<typeof ScrollView>>(null);
  const spots = useRef<Partial<Record<T, number>>>({});
  // a mode picked from the sheet (or a link) may be off the end of the row: bring it into view
  const show = () => {
    const x = spots.current[value];
    if (x !== undefined) rail.current?.scrollTo({ x: Math.max(0, x - 24), animated: motion === 'full' });
  };
  useEffect(show, [value, motion]);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 8, marginBottom: 12 }}>
      <ScrollView ref={rail} horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ flex: 1, minWidth: 0 }} contentContainerStyle={{ columnGap: 8 }}>
        {modes.map((m) => (
          <View key={m.id} onLayout={(e) => { spots.current[m.id] = e.nativeEvent.layout.x; if (m.id === value) show(); }}>
            <Pill label={m.label} selected={m.id === value} onPress={() => onChange(m.id)} />
          </View>
        ))}
      </ScrollView>
      <Press onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={t('lab.f.allLabel', { n: modes.length })} testID="all-modes" style={{ minHeight: geometry.hit, justifyContent: 'center' }}>
        <View style={{ minHeight: 40, paddingHorizontal: 14, justifyContent: 'center', borderRadius: geometry.radius.pill, backgroundColor: th.ink }}>
          <Text variant="bodyBold" maxFontSizeMultiplier={1.4} style={{ fontSize: 13, lineHeight: 18, color: th.bg }}>{t('lab.f.all', { n: modes.length })}</Text>
        </View>
      </Press>
      <Sheet visible={open} onClose={() => setOpen(false)} title={title}>
        <Text variant="micro" tone="soft" style={{ marginBottom: 4 }}>{t('lab.f.modesCount', { n: modes.length })}</Text>
        {modes.map((m) => (
          <Press key={m.id} onPress={() => { onChange(m.id); setOpen(false); }} accessibilityRole="button" accessibilityLabel={`${m.label}, ${m.desc}`} accessibilityState={{ selected: m.id === value }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 12, minHeight: 50, paddingVertical: 4 }}>
              <View style={{ flex: 1 }}>
                <Text variant="bodyBold">{m.label}</Text>
                <Text variant="micro" tone="soft">{m.desc}</Text>
              </View>
              {m.id === value ? <Icon name="check" /> : null}
            </View>
          </Press>
        ))}
      </Sheet>
    </View>
  );
}
