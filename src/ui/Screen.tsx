import React, { useContext } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { palette } from '../design/tokens';
import type { ModuleExample } from '../modules/examples';
import type { ModuleId } from '../modules/registry';
import { ModuleHeader } from '../modules/switcher/ModuleHeader';
import { ArtChip } from './Art';
import { OnFill, Text } from './Text';
import { ScreenBackground } from './Gradient';

import { useTheme } from './theme';

interface ScreenProps {
  title: string;
  children: React.ReactNode;
  /** The workspace this screen is: adds the module pill and the "?" to the header row. */
  moduleId?: ModuleId;
  /** Called with the example tapped in the "?" sheet; without it the examples are shown as text. */
  onExample?: (example: ModuleExample) => void;
}

/** Standard tool screen: header row (back link, module pill, "?"), pixel title, scrolling body. */
export function Screen({ title, children, moduleId, onExample }: ScreenProps) {
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScreenBackground />
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <ModuleHeader moduleId={moduleId} onExample={onExample} />
        <ToolTitle title={title} moduleId={moduleId} />
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

/** A tool screen's title with that tool's drawing beside it, on the tool's colour. */
export function ToolTitle({ title, moduleId }: { title: string; moduleId?: ModuleId }) {
  const { fill } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4, marginBottom: 12 }}>
      <Text variant="h1" accessibilityRole="header" style={{ flexShrink: 1, marginEnd: 12 }}>{title}</Text>
      {moduleId ? <ArtChip kind={moduleId} fill={fill} size={56} /> : null}
    </View>
  );
}

/** Wrapping row of pills / chips. */
export function Row({ children, style }: { children: React.ReactNode; style?: object }) {
  return <View style={[{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8 }, style]}>{children}</View>;
}

/** Thin divider inside cards. */
export function Rule() {
  const { t } = useTheme();
  const onFill = useContext(OnFill);
  return <View style={{ height: 1, backgroundColor: onFill ? palette.inkSoft : t.inkSoft, marginVertical: 10, opacity: 0.5 }} />;
}
