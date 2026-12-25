import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, I18nManager, Image, Linking, ScrollView, TextInput, View } from 'react-native';
import Animated, { Easing, interpolateColor, useAnimatedStyle, useSharedValue, withSpring, withDelay, withTiming } from 'react-native-reanimated';
import { Press } from '../src/ui/Press';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import { useTranslation } from 'react-i18next';
import { colorways, geometry, motion, palette, type ColorwayId } from '../src/design/tokens';
import { purchases } from '../src/entitlements/purchases';
import { RESTORE_MESSAGE, runRestore } from '../src/entitlements/restore';
import { feel } from '../src/feel/feel';
import { SUPPORTED } from '../src/i18n';
import { filterLanguages, languageLabel } from '../src/i18n/languageNames';
import { canChangeIcon, currentIcon, setIcon } from '../src/feel/appIcon';
import { usePro } from '../src/state/pro';
import { useMode } from '../src/features/mode';
import { feedbackLink, reviewLink } from '../src/features/reviewPrompt';
import { HOME_TABS, isSpaceTab, type HomeTab } from '../src/features/homeTabs';
import { openNumberHelp } from '../src/modules/home/open';
import { useHomeLead, useHomePrefs } from '../src/modules/home/prefs';
import { Chevron, HardBox } from '../src/modules/home/parts';
import { Icon } from '../src/ui/Icon';
import { useSettings, type PaperTint, type ThemeChoice } from '../src/state/settings';
import { Card, Pill, Row, Screen, Text, useTheme } from '../src/ui';
import { tile as tileGradient } from '../src/ui/gradientPlan';
import { slideX } from '../src/ui/glassPlan';
import { useMotionMode } from '../src/ui/Motion';
import { coverSide, printRunPlan } from '../src/ui/printRun';
import { ProSeal } from '../src/ui/ProSeal';
import { ReadingText } from '../src/ui/ReadingText';

/** What a ref to a View holds (this React Native version types `View` as the component itself). */
type ViewRef = React.ComponentRef<typeof View>;

const REGIONS = ['us', 'uk', 'au', 'ca', 'nz', 'metric', 'jp'] as const;
const REGION_KEY: Record<(typeof REGIONS)[number], string> = {
  us: 'settings.regionUs', uk: 'settings.regionUk', au: 'settings.regionAu', ca: 'settings.regionCa',
  nz: 'settings.regionNz', metric: 'settings.regionMetric', jp: 'settings.regionJp',
};
const THEMES: { id: ThemeChoice; key: string }[] = [
  { id: 'system', key: 'settings.themeSystem' },
  { id: 'paper', key: 'settings.themePaper' },
  { id: 'carbon', key: 'settings.themeCarbon' },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ marginTop: 20 }}>
      <Text variant="h3" accessibilityRole="header" style={{ marginBottom: 6 }}>{title}</Text>
      {children}
    </View>
  );
}

function LanguagePicker() {
  const { t } = useTranslation();
  const { t: th, fill } = useTheme();
  const language = useSettings((s) => s.language);
  const [q, setQ] = useState('');
  const codes = useMemo(() => filterLanguages(SUPPORTED, q), [q]);
  const row = (code: string | null, label: string) => {
    const selected = language === code;
    return (
      <Press
        key={code ?? 'auto'}
        accessibilityRole="radio"
        accessibilityState={{ selected }}
        accessibilityLabel={label}
        onPress={() => useSettings.getState().set({ language: code })}
        style={{
          minHeight: geometry.hit, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
          paddingHorizontal: 12, backgroundColor: selected ? fill : 'transparent',
          borderBottomWidth: 1, borderBottomColor: th.dotInactive,
        }}
      >
        {/* the selected row is a pastel fill in both themes, so its label takes the dark ink (ink on each fill is contrast-checked) */}
        <Text variant="body" style={selected ? { color: palette.ink } : undefined}>{label}</Text>
        {selected ? <Text variant="bodyBold" tone="accent" accessibilityLabel={t('settings.selected')}>✓</Text> : <View />}
      </Press>
    );
  };
  return (
    <>
      <TextInput
        value={q}
        onChangeText={setQ}
        placeholder={t('settings.search')}
        placeholderTextColor={th.inkSoft}
        accessibilityLabel={t('settings.search')}
        autoCorrect={false}
        autoCapitalize="none"
        style={{
          minHeight: geometry.hit, borderWidth: geometry.border, borderColor: th.border, backgroundColor: th.surface,
          color: th.ink, paddingHorizontal: 12, fontFamily: 'CourierPrime_400Regular', fontSize: 15, marginBottom: 8,
        }}
      />
      <View style={{ borderWidth: geometry.border, borderColor: th.border, backgroundColor: th.surface, maxHeight: 264 }}>
        <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled">
          {!q.trim() ? row(null, t('settings.languageAuto')) : null}
          {codes.map((c) => row(c, languageLabel(c)))}
          {codes.length === 0 ? <Text variant="small" tone="soft" style={{ padding: 12 }}>{t('settings.noMatch')}</Text> : null}
        </ScrollView>
      </View>
      {SUPPORTED.length > 1 || (language && language !== 'en') ? (
        <Text variant="small" tone="soft" style={{ marginTop: 8 }}>{t('settings.machineNote')}</Text>
      ) : null}
    </>
  );
}

function Swatch({ id, onPick }: { id: ColorwayId; onPick: (id: ColorwayId, view: ViewRef | null) => void }) {
  const { t } = useTranslation();
  const { t: th } = useTheme();
  const cw = colorways[id];
  const selected = useSettings((s) => s.colorway) === id;
  const isPro = usePro((s) => s.isPro);
  const locked = cw.pro && !isPro;
  const label = t(`settings.cw_${id}`);
  const ref = useRef<ViewRef>(null);
  // a locked tap lifts the card as the paywall opens on this colourway, then lets it down again
  const [lifted, setLifted] = useState(false);
  const downTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (downTimer.current) clearTimeout(downTimer.current); }, []);
  const press = () => {
    if (locked) {
      setLifted(true);
      if (downTimer.current) clearTimeout(downTimer.current);
      downTimer.current = setTimeout(() => setLifted(false), 600);
      router.push({ pathname: '/paywall', params: { cw: id } } as never);
    } else if (!selected) {
      onPick(id, ref.current);
    }
  };
  return (
    <View ref={ref} collapsable={false} style={{ width: '33.33%' }}>
      <Press
        kind={locked ? 'open' : 'select'}
        sink
        accessibilityRole="button"
        accessibilityState={{ selected }}
        accessibilityLabel={locked ? `${label}, ${t('settings.proTag')}` : label}
        onPress={press}
        style={{ padding: 4, minHeight: geometry.hit }}
      >
        <Card lift={lifted} fill={cw.fill} shadow={3} style={{ padding: 10, minHeight: 84, justifyContent: 'space-between', borderColor: th.border, borderWidth: selected ? 4 : geometry.border }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ width: 18, height: 18, backgroundColor: cw.accent, borderWidth: 2, borderColor: th.border }} />
            {selected ? <Text variant="bodyBold" style={{ marginStart: 6, color: palette.ink }}>✓</Text> : null}
            {locked ? <View style={{ marginStart: 'auto' }}><ProSeal size={22} /></View> : null}
          </View>
          <Text variant="small" style={{ color: palette.ink }}>{label}</Text>
          {locked ? <Text variant="micro" style={{ color: palette.ink }}>{t('settings.proTag')}</Text> : null}
        </Card>
      </Press>
    </View>
  );
}

/**
 * The colourway print run (brief 7.8). The new accent ink spreads from the tapped swatch as a hard-edged square in
 * 350 ms (it steps, like a print roller catching), the colourway is saved at the end of the spread, and the ink lifts.
 * Only full motion plays it; every other mode saves the colourway at once with no animation.
 */
interface Run { key: number; x: number; y: number; side: number; color: string; spreadMs: number; liftMs: number }

function InkLayer({ run }: { run: Run }) {
  const spread = useSharedValue(0);
  const lift = useSharedValue(1);
  useEffect(() => {
    spread.set(withTiming(1, { duration: run.spreadMs, easing: Easing.steps(7) }));
    lift.set(withDelay(run.spreadMs, withTiming(0, { duration: run.liftMs })));
  }, [run, spread, lift]);
  const a = useAnimatedStyle(() => ({ opacity: 0.4 * lift.get(), transform: [{ scale: Math.max(spread.get(), 0.001) }] }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: 'absolute', left: run.x - run.side / 2, top: run.y - run.side / 2, width: run.side, height: run.side, backgroundColor: run.color }, a]}
    />
  );
}

/** One switch row: the name, a line of help, and a hard-edged square knob that settles with one spring. */
function ToggleRow({ label, hint, on, onChange }: { label: string; hint?: string; on: boolean; onChange: (next: boolean) => void }) {
  const { t: th, accent } = useTheme();
  const mode = useMotionMode();
  const TRACK_W = 52;
  const KNOB = 18;
  const TRAVEL = TRACK_W - 2 * geometry.border - KNOB - 6;
  const pos = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    const to = on ? 1 : 0;
    pos.set(mode === 'full' ? withSpring(to, { mass: motion.settle.mass, stiffness: motion.settle.stiffness, damping: motion.settle.damping }) : to);
  }, [on, mode, pos]);
  const rtl = I18nManager.isRTL;
  const knob = useAnimatedStyle(() => ({
    transform: [{ translateX: slideX(Math.min(1, Math.max(0, pos.get())), TRAVEL, rtl) }],
    backgroundColor: interpolateColor(pos.get(), [0, 1], [th.ink, palette.paper]),
  }));
  const track = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(pos.get(), [0, 1], [th.surface, accent]) }));
  return (
    <Press
      kind="select"
      onPress={() => onChange(!on)}
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      accessibilityHint={hint}
      style={{ minHeight: geometry.hit + 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: th.dotInactive }}
    >
      <View style={{ flex: 1, marginEnd: 12 }}>
        <Text variant="body">{label}</Text>
        {hint ? <Text variant="small" tone="soft">{hint}</Text> : null}
      </View>
      <Animated.View style={[{ width: TRACK_W, height: 28, borderWidth: geometry.border, borderColor: th.border, justifyContent: 'center' }, track]}>
        <Animated.View style={[{ position: 'absolute', start: 3, width: KNOB, height: KNOB }, knob]} />
      </Animated.View>
    </Press>
  );
}

const ICON_PICTURES: Record<ColorwayId, number> = {
  zine: require('../assets/icons/zine.png'),
  blueprint: require('../assets/icons/blueprint.png'),
  strawberry: require('../assets/icons/strawberry.png'),
  mint: require('../assets/icons/mint.png'),
  butter: require('../assets/icons/butter.png'),
  slate: require('../assets/icons/slate.png'),
};

/** One Home Screen icon per colourway. The phone keeps the choice; we only ask it. */
function AppIcons() {
  const { t } = useTranslation();
  const { t: th } = useTheme();
  const isPro = usePro((s) => s.isPro);
  const [current, setCurrent] = useState<ColorwayId>(() => currentIcon());
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 }}>
      {(Object.keys(colorways) as ColorwayId[]).map((id) => {
        const selected = current === id;
        const locked = colorways[id].pro && !isPro;
        const label = t(`settings.cw_${id}`);
        return (
          <Press
            key={id}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={locked ? `${label}, ${t('settings.proTag')}` : label}
            onPress={() => (locked ? router.push('/paywall') : void setIcon(id).then(setCurrent))}
            style={{ width: '33.33%', padding: 4, minHeight: geometry.hit, alignItems: 'center' }}
          >
            <Image
              source={ICON_PICTURES[id]}
              accessibilityIgnoresInvertColors
              style={{ width: 68, height: 68, borderRadius: 16, borderColor: th.border, borderWidth: selected ? 4 : geometry.border }}
            />
            <Text variant="small" style={{ marginTop: 4 }}>{selected ? `✓ ${label}` : label}</Text>
            {locked ? <Text variant="micro" tone="soft">{t('settings.proTag')}</Text> : null}
          </Press>
        );
      })}
    </View>
  );
}

/** Reading support (brief section 8). Every option starts off, shows what it does as it is switched, and claims nothing. */
function ReadingSupport() {
  const { t } = useTranslation();
  const readingSteps = useSettings((s) => s.readingSteps);
  const roomyText = useSettings((s) => s.roomyText);
  const paperTint = useSettings((s) => s.paperTint);
  const set = useSettings.getState().set;
  const [step, setStep] = useState(0);
  const steps = [t('settings.previewStep1'), t('settings.previewStep2'), t('settings.previewStep3')];
  const TINTS: { id: PaperTint; key: string }[] = [
    { id: 'none', key: 'settings.tintNone' },
    { id: 'cream', key: 'settings.tintCream' },
    { id: 'blue', key: 'settings.tintBlue' },
    { id: 'green', key: 'settings.tintGreen' },
  ];
  return (
    <>
      <Text variant="small" tone="soft" style={{ marginBottom: 6 }}>{t('settings.readingNote')}</Text>

      <ToggleRow label={t('settings.readingSteps')} hint={t('settings.readingStepsBody')} on={readingSteps} onChange={(v) => set({ readingSteps: v })} />
      <View style={{ paddingVertical: 8 }} accessibilityLiveRegion="polite">
        {readingSteps ? (
          <Press
            kind="select"
            onPress={() => setStep((n) => (n + 1) % steps.length)}
            accessibilityRole="button"
            accessibilityLabel={t('settings.previewNext')}
            accessibilityHint={t('settings.previewStepCount', { n: step + 1, total: steps.length })}
            style={{ minHeight: geometry.hit, justifyContent: 'center' }}
          >
            <Text variant="micro" tone="soft">{t('settings.previewStepCount', { n: step + 1, total: steps.length })}</Text>
            <ReadingText variant="body">{steps[step]}</ReadingText>
            <Text variant="micro" tone="accent">{t('settings.previewNext')}</Text>
          </Press>
        ) : (
          steps.map((line, i) => <ReadingText key={i} variant="body" style={{ marginBottom: 2 }}>{line}</ReadingText>)
        )}
      </View>

      <ToggleRow label={t('settings.roomy')} hint={t('settings.roomyBody')} on={roomyText} onChange={(v) => set({ roomyText: v })} />
      <View style={{ paddingVertical: 8 }}>
        <ReadingText variant="body">{t('settings.previewRoomy')}</ReadingText>
      </View>

      <Text variant="bodyBold" style={{ marginTop: 8, marginBottom: 4 }}>{t('settings.tint')}</Text>
      <Row>
        {TINTS.map((o) => <Pill key={o.id} label={t(o.key)} selected={paperTint === o.id} onPress={() => set({ paperTint: o.id })} />)}
      </Row>
      <View style={{ paddingVertical: 8 }}>
        <ReadingText variant="body">{t('settings.previewTint')}</ReadingText>
      </View>
      {paperTint !== 'none' ? <Text variant="micro" tone="soft">{t('settings.tintNight')}</Text> : null}
      {/* TODO(reading font): a plain sans-serif reading font is not offered yet. Add it only once an open-licence font is chosen and its licence confirmed. */}
    </>
  );
}

export default function Settings() {
  const { t } = useTranslation();
  const { fill } = useTheme();
  const region = useSettings((s) => s.region);
  const theme = useSettings((s) => s.theme);
  const isPro = usePro((s) => s.isPro);
  const version = Constants.expoConfig?.version ?? '1.0.0';
  const set = useSettings.getState().set;
  const assist = useSettings((s) => s.assist);
  const hapticsOn = useSettings((s) => s.hapticsOn);
  const soundsOn = useSettings((s) => s.soundsOn);
  const { space } = useMode();
  const lead = useHomeLead();
  const first: HomeTab = lead ?? space;
  // everyday and study are the saved spaces; kitchen and build only move their tool to the front of Home
  const pickFirst = (next: HomeTab) => {
    if (isSpaceTab(next)) { set({ space: next }); useHomePrefs.getState().setLead(null); } else useHomePrefs.getState().setLead(next);
  };
  const mode = useMotionMode();

  // Rate / feedback links: each row is hidden only while its address is unknown (no App Store id, no support email yet)
  const rateUrl = reviewLink();
  const feedbackUrl = feedbackLink(t('review.feedbackSubject'));

  // Restore Purchases: the same logic as the paywall (src/entitlements/restore.ts), with the same offline message.
  const [restoring, setRestoring] = useState(false);
  const [restoreMsg, setRestoreMsg] = useState<string | null>(null);
  const restoringRef = useRef(false);
  const restore = async () => {
    if (restoringRef.current) return;
    restoringRef.current = true;
    setRestoring(true);
    setRestoreMsg(null);
    try {
      const outcome = await runRestore({
        reachable: () => purchases.isReachable(),
        restore: () => purchases.restore(),
      });
      if (outcome === 'restored') {
        usePro.getState().setPro(true);
        feel('land');
        setRestoreMsg(t('settings.restored'));
        AccessibilityInfo.announceForAccessibility(t('settings.restored'));
      } else {
        setRestoreMsg(t(RESTORE_MESSAGE[outcome]));
        AccessibilityInfo.announceForAccessibility(t(RESTORE_MESSAGE[outcome]));
      }
    } finally {
      restoringRef.current = false;
      setRestoring(false);
    }
  };

  // The print run (see InkLayer). `wrap` is the screen's own box, so the swatch's window position can be made local to it.
  const wrap = useRef<ViewRef>(null);
  const [run, setRun] = useState<Run | null>(null);
  const runSeq = useRef(0);
  const pending = useRef<{ id: ColorwayId; timers: ReturnType<typeof setTimeout>[] } | null>(null);
  const commitPending = (clearInk: boolean) => {
    const p = pending.current;
    if (!p) return;
    p.timers.forEach(clearTimeout);
    pending.current = null;
    set({ colorway: p.id });
    if (clearInk) setRun(null);
  };
  // leaving the screen mid-run still saves the last tap: the saved colourway always equals the last tap
  useEffect(() => () => {
    const p = pending.current;
    if (!p) return;
    p.timers.forEach(clearTimeout);
    pending.current = null;
    useSettings.getState().set({ colorway: p.id });
  }, []);
  const pick = (id: ColorwayId, view: ViewRef | null) => {
    const plan = printRunPlan(mode);
    commitPending(true); // a run still in flight is finished first, so the saved colourway always matches the last tap
    const box = wrap.current;
    if (!plan.run || !view || !box) { set({ colorway: id }); return; }
    const seq = ++runSeq.current;
    // The save is scheduled now, whether or not the ink can be placed; the measurements only position the ink.
    const timers: ReturnType<typeof setTimeout>[] = [];
    timers.push(setTimeout(() => { commitPending(false); }, plan.spreadMs));
    timers.push(setTimeout(() => { setRun((r) => (r && r.key === seq ? null : r)); }, plan.spreadMs + plan.liftMs + 30));
    pending.current = { id, timers };
    view.measureInWindow((sx, sy, sw, sh) => {
      box.measureInWindow((wx, wy, ww, wh) => {
        if (seq !== runSeq.current || pending.current?.id !== id) return; // a later tap took over, or it already finished
        const x = sx + sw / 2 - wx;
        const y = sy + sh / 2 - wy;
        setRun({ key: seq, x, y, side: coverSide(x, y, ww, wh), color: colorways[id].accent, spreadMs: plan.spreadMs, liftMs: plan.liftMs });
      });
    });
  };

  return (
    <View ref={wrap} collapsable={false} style={{ flex: 1, overflow: 'hidden' }}>
    <Screen title={t('settings.title')}>
      <Section title={t('settings.pro')}>
        <Press sink accessibilityRole="button" accessibilityLabel={t('settings.pro')} onPress={() => (isPro ? undefined : router.push('/paywall'))}>
          <Card fill={fill} gradient={tileGradient(fill)} style={{ padding: 14, minHeight: geometry.hit }}>
            <Text variant="bodyBold">{t('settings.pro')}</Text>
            <Text variant="small" tone="soft">{isPro ? t('settings.proActive') : t('settings.proGet')}</Text>
          </Card>
        </Press>
        <Press
          kind="key"
          onPress={restore}
          accessibilityRole="button"
          accessibilityLabel={t('paywall.restore')}
          accessibilityState={{ disabled: restoring, busy: restoring }}
          style={{ minHeight: geometry.hit, justifyContent: 'center', opacity: restoring ? 0.5 : 1 }}
        >
          <Text variant="small" tone="accent">{restoring ? t('paywall.restoring') : t('paywall.restore')}</Text>
        </Press>
        {restoreMsg ? <Text variant="small" tone="soft" accessibilityLiveRegion="polite">{restoreMsg}</Text> : null}
      </Section>

      <Press sink kind="open" accessibilityRole="button" accessibilityLabel={t('settings.numberHelp')} accessibilityHint={t('settings.numberHelpBody')} onPress={openNumberHelp} style={{ marginTop: 20 }}>
        <HardBox fill={palette.butter} style={{ minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10 }}>
          <Icon name="numberline" color={palette.ink} />
          <View style={{ flex: 1 }}>
            <Text variant="bodyBold">{t('settings.numberHelp')}</Text>
            <Text variant="small" tone="soft">{t('settings.numberHelpBody')}</Text>
          </View>
          <Chevron color={palette.ink} />
        </HardBox>
      </Press>

      <Section title={t('settings.setup')}>
        <Text variant="small" tone="soft" style={{ marginBottom: 6 }}>{t('settings.homeFirst')}</Text>
        <Row style={{ rowGap: 0 }}>
          {HOME_TABS.map((tab) => (
            <Pill key={tab} label={t(`home.space.${tab}`)} selected={first === tab} onPress={() => pickFirst(tab)} />
          ))}
        </Row>
        <Text variant="small" tone="soft" style={{ marginBottom: 10 }}>{t(isSpaceTab(first) ? `home.about.${first}` : `home.spaceHint.${first}`)}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }}>
          <Pill label={t('settings.calmOn')} selected={assist} onPress={() => set({ assist: true })} />
          <View style={{ width: 8 }} />
          <Pill label={t('settings.calmOff')} selected={!assist} onPress={() => set({ assist: false })} />
        </View>
        <Text variant="small" tone="soft" style={{ marginBottom: 8 }}>{t('settings.calmBody')}</Text>
        <Press accessibilityRole="button" onPress={() => router.push('/onboarding?edit=1' as never)} style={{ minHeight: geometry.hit, justifyContent: 'center' }}>
          <Text variant="small" tone="accent">{t('settings.setupChange')}</Text>
        </Press>
      </Section>

      <Section title={t('settings.feel')}>
        <ToggleRow label={t('settings.haptics')} on={hapticsOn} onChange={(v) => set({ hapticsOn: v })} />
        <ToggleRow label={t('settings.sound')} on={soundsOn} onChange={(v) => set({ soundsOn: v })} />
        <Text variant="small" tone="soft" style={{ marginTop: 6 }}>{t('settings.feelBody')}</Text>
      </Section>

      <Section title={t('settings.reading')}>
        <ReadingSupport />
      </Section>

      <Section title={t('settings.language')}>
        <LanguagePicker />
      </Section>

      <Section title={t('settings.region')}>
        <Row>
          <Pill label={t('settings.regionAuto')} selected={region === null} onPress={() => set({ region: null })} />
          {REGIONS.map((r) => (
            <Pill key={r} label={t(REGION_KEY[r])} selected={region === r} onPress={() => set({ region: r })} />
          ))}
        </Row>
      </Section>

      <Section title={t('settings.theme')}>
        <Row>
          {THEMES.map((o) => (
            <Pill key={o.id} label={t(o.key)} selected={theme === o.id} onPress={() => set({ theme: o.id })} />
          ))}
        </Row>
      </Section>

      <Section title={t('settings.colorway')}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 }}>
          {(Object.keys(colorways) as ColorwayId[]).map((id) => <Swatch key={id} id={id} onPick={pick} />)}
        </View>
      </Section>

      {canChangeIcon() ? (
        <Section title={t('settings.appIcon')}>
          <AppIcons />
        </Section>
      ) : null}

      {rateUrl || feedbackUrl ? (
        <Section title={t('review.section')}>
          {/* Both rows are always there for everyone, side by side and styled alike: neither is shown or hidden by how the person feels. */}
          {rateUrl ? (
            <Press kind="open" accessibilityRole="link" accessibilityLabel={t('review.rate')} onPress={() => { Linking.openURL(rateUrl).catch(() => undefined); }} style={{ minHeight: geometry.hit, justifyContent: 'center' }}>
              <Text variant="bodyBold">{t('review.rate')}</Text>
              <Text variant="small" tone="soft">{t('review.rateHint')}</Text>
            </Press>
          ) : null}
          {feedbackUrl ? (
            <Press kind="open" accessibilityRole="link" accessibilityLabel={t('review.feedback')} onPress={() => { Linking.openURL(feedbackUrl).catch(() => undefined); }} style={{ minHeight: geometry.hit, justifyContent: 'center' }}>
              <Text variant="bodyBold">{t('review.feedback')}</Text>
              <Text variant="small" tone="soft">{t('review.feedbackHint')}</Text>
            </Press>
          ) : null}
        </Section>
      ) : null}

      <Section title={t('settings.about')}>
        <Text variant="body">{t('app.name')}</Text>
        <Text variant="small" tone="soft">{t('app.tagline')}</Text>
        <Text variant="small" tone="soft" style={{ fontFamily: 'CourierPrime_700Bold', marginTop: 4 }}>{t('settings.version', { v: version })}</Text>
      </Section>
    </Screen>
    {run ? (
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, overflow: 'hidden' }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <InkLayer key={run.key} run={run} />
      </View>
    ) : null}
    </View>
  );
}
