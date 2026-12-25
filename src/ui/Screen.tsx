import React, { useContext } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { palette } from '../design/tokens';
import type { ModuleExample } from '../modules/examples';
import type { ModuleId } from '../modules/registry';
import { ModuleHeader } from '../modules/switcher/ModuleHeader';
import { OnFill } from './Text';
import { ScreenBackground } from './Gradient';

import { useTheme } from './theme';

interface ScreenProps {
  title: string;
  /** Where back goes when it is not "the screen before". */
  onBack?: () => void;
  children: React.ReactNode;
  /** The workspace this screen is: adds the module pill and the "?" to the header row. */
  moduleId?: ModuleId;
  /** Called with the example tapped in the "?" sheet; without it the examples are shown as text. */
  onExample?: (example: ModuleExample) => void;
}

/** Standard tool screen: the shared header (back, tool name, "?"), then a scrolling body. */
export function Screen({ title, children, moduleId, onExample, onBack }: ScreenProps) {
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScreenBackground />
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 4, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <ModuleHeader moduleId={moduleId} title={title} onExample={onExample} onBack={onBack} />
        {children}
      </ScrollView>
    </SafeAreaView>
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
