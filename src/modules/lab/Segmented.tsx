import React, { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { geometry, palette } from '../../design/tokens';
import { Press } from '../../ui/Press';
import { OnFill, Text } from '../../ui/Text';
import { useTheme } from '../../ui/theme';

interface Props<T extends string | number> {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  disabled?: boolean;
  /** Fill the row (the four Money modes); without it the control is as wide as its labels. */
  stretch?: boolean;
}

/** One row of joined choices, 44 pt tall, the chosen one filled with the tool's colour. */
export function Segmented<T extends string | number>({ options, value, onChange, disabled, stretch }: Props<T>) {
  const { fill, t: th } = useTheme();
  const { fontScale } = useWindowDimensions();
  // in a stretched row each choice has a fixed share: the labels shrink together so no word is broken in two
  const [width, setWidth] = useState(0);
  const longest = Math.max(1, ...options.flatMap((o) => o.label.split(/\s+/).map((w) => w.length)));
  const size = stretch && width ? Math.max(10, Math.min(13, Math.floor((width / options.length - 8) / (longest * 0.6 * Math.min(Math.max(fontScale, 1), 1.4))))) : 13;
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', alignSelf: stretch ? 'stretch' : 'flex-start', flexShrink: 1, borderWidth: geometry.border, borderColor: th.border, backgroundColor: th.surface }}>
      {options.map((o, i) => {
        const on = o.value === value;
        return (
          <Press
            key={String(o.value)}
            kind="select"
            onPress={() => { if (!disabled) onChange(o.value); }}
            accessibilityRole="button"
            accessibilityLabel={o.label}
            accessibilityState={{ selected: on, disabled: !!disabled }}
            style={{ flexGrow: stretch ? 1 : 0, flexBasis: stretch ? 0 : 'auto' }}
          >
            <View style={{ flexGrow: 1, minHeight: geometry.hit, minWidth: geometry.hit + 6, paddingHorizontal: stretch ? 2 : 14, paddingVertical: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? fill : 'transparent', borderStartWidth: i ? geometry.border : 0, borderColor: th.border }}>
              <OnFill.Provider value={on}>
                <Text variant="bodyBold" numberOfLines={2} adjustsFontSizeToFit maxFontSizeMultiplier={1.4} style={{ fontSize: size, lineHeight: 18, textAlign: 'center', ...(on ? { color: palette.ink } : null) }}>{o.label}</Text>
              </OnFill.Provider>
            </View>
          </Press>
        );
      })}
    </View>
  );
}
