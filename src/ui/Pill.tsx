import React from 'react';
import { View } from 'react-native';
import { Press } from './Press';
import { geometry } from '../design/tokens';
import { useTheme } from './theme';
import { OnFill, Text } from './Text';

interface Props {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
}

export function Pill({ label, selected, onPress, accessibilityLabel }: Props) {
  const { t, accent, fill } = useTheme();
  return (
    <Press
      kind={onPress ? 'select' : 'none'}
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={accessibilityLabel ?? label}
      style={{ minHeight: geometry.hit, minWidth: geometry.hit, justifyContent: 'center' }}
    >
      <View
        style={{
          paddingHorizontal: 14,
          paddingVertical: 6,
          alignItems: 'center',
          borderRadius: geometry.radius.pill,
          borderWidth: geometry.borderThin,
          borderColor: t.border,
          backgroundColor: selected ? accent : fill,
        }}
      >
        <OnFill.Provider value={!selected}>
          <Text variant="small" tone={selected ? 'onAccent' : 'ink'}>
            {label}
          </Text>
        </OnFill.Provider>
      </View>
    </Press>
  );
}
