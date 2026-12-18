import React, { useEffect, useState } from 'react';
import { Image, ScrollView, View, useWindowDimensions } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Press } from '../src/ui/Press';
import { ScreenBackground } from '../src/ui/Gradient';
import { GlassChip } from '../src/ui/Glass';
import { useSettings } from '../src/state/settings';
import { usePro } from '../src/state/pro';
import { colorways, geometry, motion, palette, type ColorwayId } from '../src/design/tokens';
import { languageLabel } from '../src/i18n/languageNames';
import { defaultSpace, LEVELS, PURPOSES, WHO, type Level, type Purpose, type Who } from '../src/features/profile';
import { BLOB, Halftone, ResultArt } from '../src/features/onboardingArt';
import { LAST_STEP, SLIDE_COUNT, backStep, counterOf, dotSize, exitLabel, nextStep, slideOf, startStep, withDefaults } from '../src/features/onboardingPlan';
import { shotNum } from '../src/shot/params';
import { Card, Key, Pill, Text, useMotionMode, useTheme } from '../src/ui';
import { CalmSwitch } from '../src/ui/CalmSwitch';

/** How long the logo stays on the very first launch. Tapping skips it. */
export const LOGO_HOLD_MS = 3000;

/** The small print under an answer, so "about 5 to 10" and "I teach at home" are not lost when the answers became chips. */
const SUB: Partial<Record<Who | Level | Purpose, string>> = {
  students: 'onboarding.who.studentsSub',
  primary: 'onboarding.level.primarySub',
  middle: 'onboarding.level.middleSub',
  high: 'onboarding.level.highSub',
  everyday: 'onboarding.purpose.everydaySub',
  college: 'onboarding.purpose.collegeSub',
};

const COLORWAY_ORDER = Object.keys(colorways) as ColorwayId[];

/**
 * One progress dot (Figma): 10 x 10 circle with an ink outline; the lit one is 30 x 10 and filled with the accent, so the
 * state never rides on colour alone. It grows into place with one settle spring (tier 2); with motion off it just changes.
 */
function Dot({ active }: { active: boolean }) {
  const { t: th, accent } = useTheme();
  const mode = useMotionMode();
  const v = useSharedValue(active ? 1 : 0);
  useEffect(() => {
    const to = active ? 1 : 0;
    v.set(mode === 'full' ? withSpring(to, { mass: motion.settle.mass, stiffness: motion.settle.stiffness, damping: motion.settle.damping }) : to);
  }, [active, mode, v]);
  const a = useAnimatedStyle(() => {
    const k = Math.min(1, Math.max(0, v.get()));
    return {
      width: dotSize(false).w + (dotSize(true).w - dotSize(false).w) * k,
      height: dotSize(false).h,
      backgroundColor: interpolateColor(k, [0, 1], [th.surface, accent]),
    };
  });
  return <Animated.View style={[{ marginHorizontal: 4, borderRadius: 5, borderWidth: geometry.borderThin, borderColor: th.border }, a]} />;
}

/** One colourway tile of the "pick your ink" slide. Free ones are chosen here; a Pro one opens the paywall already showing it. */
function Ink({ id, width, selected, locked, onPick }: { id: ColorwayId; width: number; selected: boolean; locked: boolean; onPick: (id: ColorwayId) => void }) {
  const { t } = useTranslation();
  const cw = colorways[id];
  const name = t(`settings.cw_${id}`);
  const tag = selected ? t('onboarding.selected') : locked ? t('onboarding.proTag') : null;
  return (
    <Press
      kind="select"
      sink
      onPress={() => onPick(id)}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={locked ? `${name}, ${t('onboarding.proTag')}` : name}
      style={{ width, margin: 4 }}
    >
      <Card fill={cw.fill} shadow={3} style={{ padding: 8, height: 92, justifyContent: 'space-between', borderWidth: selected ? 4 : geometry.border }}>
        <View style={{ alignSelf: 'flex-start', minHeight: 18 }}>
          {tag ? (
            <View style={{ paddingHorizontal: 6, borderRadius: 9, borderWidth: geometry.borderThin, borderColor: palette.ink, backgroundColor: selected ? cw.accentInk : palette.paperLift }}>
              <Text variant="micro" style={{ color: selected ? palette.paper : palette.ink }}>{tag}</Text>
            </View>
          ) : null}
        </View>
        <Text variant="small" style={{ color: palette.ink }} numberOfLines={1}>{name}</Text>
      </Card>
    </Press>
  );
}

/** The compact "make it yours" step: the same answers as before (who, level, purposes) as chips, with what they do to Home. */
function MakeItYours() {
  const { t } = useTranslation();
  const who = useSettings((s) => s.who);
  const level = useSettings((s) => s.level);
  const purposes = useSettings((s) => s.purposes);
  const set = useSettings((s) => s.set);
  const togglePurpose = (p: Purpose) => set({ purposes: purposes.includes(p) ? purposes.filter((x) => x !== p) : [...purposes, p] });
  const opensOn = defaultSpace({ ...withDefaults({ who, level }), purposes });
  const wrap = { flexDirection: 'row' as const, flexWrap: 'wrap' as const, marginHorizontal: -2 };
  const label = (key: string, sub?: string) => (sub ? `${t(key)}, ${t(sub)}` : t(key));
  return (
    <>
      <Text variant="h1" accessibilityRole="header">{t('onboarding.make.title')}</Text>
      <Text variant="small" tone="soft" style={{ marginTop: 4, marginBottom: 12 }}>{t('onboarding.make.body')}</Text>

      <Text variant="bodyBold">{t('onboarding.who.title')}</Text>
      <View style={wrap} accessibilityRole="radiogroup">
        {WHO.map((w) => <Pill key={w} label={t(`onboarding.who.${w}`)} selected={who === w} onPress={() => set({ who: w })} accessibilityLabel={label(`onboarding.who.${w}`, SUB[w])} />)}
      </View>

      <Text variant="bodyBold" style={{ marginTop: 8 }}>{t(who && who !== 'me' ? 'onboarding.level.titleOther' : 'onboarding.level.title')}</Text>
      <View style={wrap} accessibilityRole="radiogroup">
        {LEVELS.map((l) => <Pill key={l} label={t(`onboarding.level.${l}`)} selected={level === l} onPress={() => set({ level: l })} accessibilityLabel={label(`onboarding.level.${l}`, l !== 'college' ? SUB[l] : undefined)} />)}
      </View>
      {level && level !== 'college' && SUB[level] ? <Text variant="micro" tone="soft">{t(SUB[level]!)}</Text> : null}

      <Text variant="bodyBold" style={{ marginTop: 8 }}>{t('onboarding.purpose.title')} <Text variant="micro" tone="soft">({t('onboarding.purpose.any')})</Text></Text>
      <View style={wrap}>
        {PURPOSES.map((p) => <Pill key={p} label={t(`onboarding.purpose.${p}`)} selected={purposes.includes(p)} onPress={() => togglePurpose(p)} accessibilityLabel={label(`onboarding.purpose.${p}`, SUB[p])} />)}
      </View>

      <Card fill={palette.cream} style={{ padding: 12, marginTop: 12 }}>
        <Text variant="micro" style={{ color: palette.inkSoft }}>{t('onboarding.setup.home')}</Text>
        <Text variant="bodyBold" style={{ color: palette.ink }}>{t(`home.space.${opensOn}`)}</Text>
        <Text variant="micro" style={{ color: palette.inkSoft, marginTop: 2 }}>{t('onboarding.setup.rest')}</Text>
      </Card>
      <Text variant="script" tone="accent" style={{ textAlign: 'center', marginTop: 12 }}>{t('onboarding.setup.later')}</Text>
    </>
  );
}

export default function Onboarding() {
  const { t, i18n } = useTranslation();
  const { width } = useWindowDimensions();
  // 0 logo, 1 to 3 the slides, 4 "make it yours"
  // opened again from Settings ("change my answers"): no logo, straight to the questions
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const [step, setStep] = useState(() => shotNum('step', startStep(!!edit)));
  const who = useSettings((s) => s.who);
  const level = useSettings((s) => s.level);
  const assist = useSettings((s) => s.assist);
  const colorway = useSettings((s) => s.colorway);
  const set = useSettings((s) => s.set);
  const isPro = usePro((s) => s.isPro);

  useEffect(() => {
    if (step !== 0) return;
    const id = setTimeout(() => setStep(1), LOGO_HOLD_MS);
    return () => clearTimeout(id);
  }, [step]);

  /** Leave: whatever was not answered gets a plain default, so nothing is ever left unset. New answers choose the space again. */
  const finish = () => {
    set({ onboarded: true, space: null, ...withDefaults({ who, level }) });
    router.replace('/');
  };

  if (step === 0) {
    // the brand moment keeps its paper background in every theme: the wordmark is ink on clear
    return (
      <Press
        onPress={() => setStep(1)}
        accessibilityRole="button"
        accessibilityLabel={`calcCalc. ${t('onboarding.tapToSkip')}`}
        style={{ flex: 1, backgroundColor: palette.paper, alignItems: 'center', justifyContent: 'center' }}
      >
        <Image source={require('../assets/brand/mark.png')} style={{ width: 200, height: 200 }} resizeMode="contain" accessibilityIgnoresInvertColors />
        <Image source={require('../assets/brand/wordmark.png')} style={{ width: 280, height: 93, marginTop: 24 }} resizeMode="contain" accessibilityIgnoresInvertColors />
        <Text variant="script" style={{ position: 'absolute', bottom: 48, color: palette.blueInk }}>{t('onboarding.tapToSkip')}</Text>
      </Press>
    );
  }

  const slide = slideOf(step);
  const counter = counterOf(step);
  const language = languageLabel(i18n.language);
  const last = step === LAST_STEP;

  const top = (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: geometry.hit }}>
      <Text variant="small" tone="soft" accessibilityLabel={counter ? t('onboarding.counter', { n: counter.n, total: counter.total }) : undefined}>
        {counter ? t('onboarding.counter', { n: counter.n, total: counter.total }) : ''}
      </Text>
      <GlassChip onPress={finish} accessibilityLabel={t(`onboarding.${exitLabel(step)}`)}>
        <Text variant="small" style={{ color: palette.ink }}>{t(`onboarding.${exitLabel(step)}`)}</Text>
      </GlassChip>
    </View>
  );

  const pickInk = (id: ColorwayId) => {
    if (!colorways[id].pro || isPro) set({ colorway: id });
    else router.push(`/paywall?cw=${id}` as never);
  };
  const tile = Math.floor((width - 40 - 24) / 3);

  let art: React.ReactNode = null;
  let title = '';
  let body = '';
  if (slide === 'maths') {
    art = <ResultArt />;
    title = t('onboarding.slide1.title');
    body = t('onboarding.slide1.body');
  } else if (slide === 'ink') {
    art = (
      <View style={{ width: '100%', alignItems: 'center', justifyContent: 'center', minHeight: 240 }}>
        <View style={{ position: 'absolute' }}><Halftone size={BLOB} /></View>
        <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' }}>
          {COLORWAY_ORDER.map((id) => <Ink key={id} id={id} width={tile} selected={colorway === id} locked={colorways[id].pro && !isPro} onPick={pickInk} />)}
        </View>
      </View>
    );
    title = t('onboarding.slide2.title');
    body = t('onboarding.slide2.body');
  } else if (slide === 'calm') {
    art = (
      <View style={{ width: '100%', alignItems: 'center', justifyContent: 'center', minHeight: 240 }}>
        <View style={{ position: 'absolute' }}><Halftone size={BLOB} /></View>
        <Text variant="script" style={{ color: palette.blueInk, marginBottom: 6 }}>{t('onboarding.assist.switch')}</Text>
        {/* the real switch: it is what saves the choice, the same one as on Home */}
        <CalmSwitch on={assist} onChange={(v) => set({ assist: v })} hint={t('onboarding.assist.body')} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginTop: 16 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {(['bounce', 'words', 'steps'] as const).map((k) => (
            <View key={k} style={{ margin: 4, paddingHorizontal: 12, paddingVertical: 6, borderRadius: geometry.radius.pill, borderWidth: geometry.border, borderColor: palette.ink, backgroundColor: palette.paperLift }}>
              <Text variant="small" style={{ color: palette.ink }}>{t(`onboarding.calmChip.${k}`)}</Text>
            </View>
          ))}
        </View>
      </View>
    );
    title = t('onboarding.slide3.title');
    body = t('onboarding.slide3.body');
  }

  const dots = slide ? (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 20, marginBottom: 12 }} accessible accessibilityRole="progressbar" accessibilityValue={{ min: 1, max: SLIDE_COUNT, now: step, text: t('onboarding.counter', { n: step, total: SLIDE_COUNT }) }}>
      {Array.from({ length: SLIDE_COUNT }, (_, i) => <Dot key={i} active={i + 1 === step} />)}
    </View>
  ) : null;

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScreenBackground />
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 12, flexGrow: 1 }}>
        {top}
        {slide ? (
          <>
            <View style={{ alignItems: 'center', marginTop: 8 }}>{art}</View>
            {slide === 'maths' ? <Text variant="script" tone="accent" style={{ marginTop: 4 }}>{t('onboarding.slide1.hint')}</Text> : null}
            <Text variant="hero" tone="accent" accessibilityRole="header" style={{ marginTop: 12 }}>{title}</Text>
            <Text variant="body" style={{ marginTop: 12 }}>{body}</Text>
            {/* the language is still one tap away on every slide, before anything has been read */}
            <Press accessibilityRole="button" accessibilityLabel={`${language}, ${t('onboarding.change')}`} onPress={() => router.push('/settings')} style={{ minHeight: geometry.hit, justifyContent: 'center', marginTop: 8 }}>
              <Text variant="small" tone="soft">{language} · <Text variant="small" tone="accent">{t('onboarding.change')}</Text></Text>
            </Press>
          </>
        ) : (
          <MakeItYours />
        )}
      </ScrollView>
      <View style={{ paddingHorizontal: 20, paddingBottom: 20 }}>
        {dots}
        <View style={{ minHeight: 64, flexDirection: 'row' }}>
          {/* ghost 0.75 : primary 1 gives the Back label a box of about 106pt (fi 'takaisin' 96pt) and the primary label about 144pt (widest Latin label 137pt, Pixelify Bold) */}
          {step > 1 ? <Key kind="ghost" label={t('onboarding.back')} onPress={() => setStep(backStep(step))} style={{ flex: 0.5 }} /> : null}
          <Key kind="primary" labelStyle={{ textAlign: 'center' }} label={t(last ? 'onboarding.startCalc' : 'onboarding.next')} onPress={() => (last ? finish() : setStep(nextStep(step)))} />
        </View>
      </View>
    </SafeAreaView>
  );
}
