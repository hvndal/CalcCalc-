import React, { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { Stack } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { I18nextProvider, useTranslation } from 'react-i18next';
import { useSettings } from '../src/state/settings';
import { HELP_AIDS } from '../src/features/numberHelp';
import { sanitizeHistory } from '../src/modules/calculator/history';
import { useCalcHistory } from '../src/modules/calculator/historyStore';
import { usePro } from '../src/state/pro';
import { purchases } from '../src/entitlements/purchases';
import { ThemeProvider, useTheme } from '../src/ui/theme';
import { i18n, initI18n } from '../src/i18n';
import { setSoundOn } from '../src/feel/sound';
import { setHapticsOn } from '../src/feel/feel';
import { isRtl } from '../src/i18n/fontPolicy';

SplashScreen.preventAutoHideAsync().catch(() => {});

const FONTS = {
  PixelifySans_400Regular: require('../assets/fonts/PixelifySans_400Regular.ttf'),
  CourierPrime_400Regular: require('../assets/fonts/CourierPrime_400Regular.ttf'),
  CourierPrime_700Bold: require('../assets/fonts/CourierPrime_700Bold.ttf'),
  Caveat_500Medium: require('../assets/fonts/Caveat_500Medium.ttf'),
  // the only bundled face with the logic symbols ¬ ∧ ∨ → ↔
  JetBrainsMono_700Bold: require('../assets/fonts/JetBrainsMono_700Bold.ttf'),
};

function Shell() {
  const { t, themeId } = useTheme();
  const language = useSettings((s) => s.language);
  useEffect(() => {
    initI18n(language);
  }, [language]);
  const sound = useSettings((s) => s.sound);
  const haptics = useSettings((s) => s.haptics);
  useEffect(() => { setSoundOn(sound); setHapticsOn(haptics); }, [sound, haptics]);
  const { i18n: live } = useTranslation(); // re-renders on a language change, so the direction follows it at once
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }} {...({ dir: isRtl(live.language) ? 'rtl' : 'ltr' } as object)}>
      <StatusBar style={themeId === 'carbon' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg } }} />
    </View>
  );
}

export default function RootLayout() {
  const hydrated = useSettings((s) => s.hydrated);
  const [fontsLoaded] = useFonts(FONTS);
  const ready = hydrated && fontsLoaded;
  useEffect(() => {
    // the store must be configured before any entitlement check; a failed setup still lets the app open
    purchases.configure().catch(() => {}).then(() => usePro.getState().refresh());
  }, []);
  // Screenshot pipeline only: built with EXPO_PUBLIC_SHOT=1 (never set for store builds).
  // The state is applied before the first screen renders (screens seed their fixtures from the URL).
  const shot = process.env.EXPO_PUBLIC_SHOT === '1' && Platform.OS === 'web' && typeof window !== 'undefined';
  const [shotApplied, setShotApplied] = useState(!shot);
  useEffect(() => {
    if (!shot || !ready || shotApplied) return;
    const q = new URLSearchParams(window.location.search);
    const patch: Record<string, unknown> = { onboarded: true };
    if (q.get('lang')) patch.language = q.get('lang');
    if (q.get('theme')) patch.theme = q.get('theme');
    if (q.get('colorway')) patch.colorway = q.get('colorway');
    // always set, so one screenshot's answers never leak into the next through storage
    patch.who = q.get('who');
    patch.level = q.get('level');
    patch.purposes = q.get('purposes') ? q.get('purposes')!.split(',') : [];
    patch.assist = q.get('assist') === '1';
    // number help: help=1 turns it on, helpOff=words,bands switches single aids off
    patch.numberHelp = q.get('help') === '1';
    const helpOff = (q.get('helpOff') ?? '').split(',');
    patch.helpAids = Object.fromEntries(HELP_AIDS.map((a) => [a, !helpOff.includes(a)]));
    patch.space = q.get('space') === 'study' || q.get('space') === 'everyday' ? q.get('space') : null;
    useSettings.getState().set(patch);
    initI18n(useSettings.getState().language);
    if (q.get('pro') === '1') usePro.getState().setPro(true);
    // the calculator's history comes from the link too, and is emptied without it so that nothing leaks between shots
    const seedHistory = () => {
      useCalcHistory.setState({ entries: sanitizeHistory(JSON.parse(q.get('history') || '[]')) });
      queueMicrotask(() => setShotApplied(true));
    };
    if (useCalcHistory.persist.hasHydrated()) seedHistory();
    else useCalcHistory.persist.onFinishHydration(seedHistory);
  }, [ready, shot, shotApplied]);
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);
  if (!ready || !shotApplied) return null;
  initI18n(useSettings.getState().language);
  return (
    <SafeAreaProvider>
      <I18nextProvider i18n={i18n}>
        <ThemeProvider>
          <Shell />
        </ThemeProvider>
      </I18nextProvider>
    </SafeAreaProvider>
  );
}
