import React, { useEffect, useState } from 'react';
import { Image, ScrollView, View } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Press } from '../src/ui/Press';
import { router, useLocalSearchParams } from 'expo-router';
import { ScreenBackground } from '../src/ui/Gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useSettings } from '../src/state/settings';
import { geometry, motion, palette } from '../src/design/tokens';
import { languageLabel } from '../src/i18n/languageNames';
import { availableModules, getModule } from '../src/modules/registry';
import { defaultSpace, homeTools, LEVELS, PURPOSES, WHO, type Level, type Purpose, type Who } from '../src/features/profile';
import { shotNum } from '../src/shot/params';
import { Art, ArtChip, Card, Key, Text, useMotionMode, useTheme } from '../src/ui';
import { CalmSwitch } from '../src/ui/CalmSwitch';
import { canAdvance, dotWidth } from '../src/ui/glassPlan';

/** How long the logo stays on the very first launch. Tapping skips it. */
export const LOGO_HOLD_MS = 3000;

const SUB: Partial<Record<Who | Level | Purpose, string>> = {
  students: 'onboarding.who.studentsSub',
  primary: 'onboarding.level.primarySub',
  middle: 'onboarding.level.middleSub',
  high: 'onboarding.level.highSub',
  everyday: 'onboarding.purpose.everydaySub',
  college: 'onboarding.purpose.collegeSub',
};

/** One big answer row: a round mark for "pick one", a square one for "pick any". */
function Option({ label, sub, on, multi, art, onPress }: { label: string; sub?: string; on: boolean; multi?: boolean; art?: string; onPress: () => void }) {
  const { accent } = useTheme();
  return (
    <Press
      kind="select"
      onPress={onPress}
      accessibilityRole={multi ? 'checkbox' : 'radio'}
      accessibilityState={multi ? { checked: on } : { selected: on }}
      accessibilityLabel={sub ? `${label}, ${sub}` : label}
      style={{ marginBottom: 10 }}
    >
      <Card fill={on ? palette.blueFill : undefined} style={{ minHeight: 56, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center' }}>
        <View
          style={{
            width: 20, height: 20, marginEnd: 12,
            borderWidth: geometry.border, borderColor: palette.ink,
            borderRadius: multi ? 0 : 10,
            backgroundColor: on ? accent : palette.paperLift,
          }}
        />
        <View style={{ flex: 1 }}>
          <Text variant="bodyBold">{label}</Text>
          {sub ? <Text variant="micro" tone="soft">{sub}</Text> : null}
        </View>
        {art ? <ArtChip kind={art} size={42} /> : null}
      </Card>
    </Press>
  );
}

/**
 * One progress dot. The lit one is wider and taller as well as filled with the accent, so the state never rides on
 * colour alone, and it grows into place with one settle spring (tier 2). With motion off it simply changes.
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
      width: dotWidth(false) + (dotWidth(true) - dotWidth(false)) * k,
      height: 6 + 4 * k,
      backgroundColor: interpolateColor(k, [0, 1], [th.surface, accent]),
    };
  });
  return <Animated.View style={[{ marginEnd: 7, borderWidth: geometry.borderThin, borderColor: th.border }, a]} />;
}

export default function Onboarding() {
  const { t, i18n } = useTranslation();
  // 0 logo, 1 who, 2 level, 3 purpose + switch, 4 setup
  // opened again from Settings ("change my answers"): no logo, straight to the first question
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const [step, setStep] = useState(() => shotNum('step', edit ? 1 : 0));
  const who = useSettings((s) => s.who);
  const level = useSettings((s) => s.level);
  const purposes = useSettings((s) => s.purposes);
  const assist = useSettings((s) => s.assist);
  const set = useSettings((s) => s.set);

  useEffect(() => {
    if (step !== 0) return;
    const id = setTimeout(() => setStep(1), LOGO_HOLD_MS);
    return () => clearTimeout(id);
  }, [step]);

  const finish = () => {
    // new answers choose the space again; a space picked on Home before no longer applies
    set({ onboarded: true, space: null });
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

  // the who and level steps need an answer before Next; Skip is still there for anyone who wants the defaults
  const ready = canAdvance(step, { who, level });
  const togglePurpose = (p: Purpose) => set({ purposes: purposes.includes(p) ? purposes.filter((x) => x !== p) : [...purposes, p] });
  const language = languageLabel(i18n.language);
  const top = (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: geometry.hit }}>
      {step < 4 ? (
        <Press accessibilityRole="button" accessibilityLabel={`${language}, ${t('onboarding.change')}`} onPress={() => router.push('/settings')} style={{ minHeight: geometry.hit, justifyContent: 'center' }}>
          <Text variant="small" tone="soft">{language} · <Text variant="small" tone="accent">{t('onboarding.change')}</Text></Text>
        </Press>
      ) : <View />}
      <Press accessibilityRole="button" onPress={step < 4 ? finish : () => setStep(1)} style={{ minHeight: geometry.hit, minWidth: geometry.hit, justifyContent: 'center', alignItems: 'flex-end' }}>
        <Text variant="small" tone="accent">{t(step < 4 ? 'onboarding.skip' : 'onboarding.setup.edit')}</Text>
      </Press>
    </View>
  );
  const dots = step < 4 ? (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 10, marginBottom: 12 }} accessible accessibilityRole="progressbar" accessibilityValue={{ min: 1, max: 3, now: step, text: `${step} / 3` }}>
      {[1, 2, 3].map((d) => <Dot key={d} active={d === step} />)}
    </View>
  ) : null;

  let body: React.ReactNode;
  if (step === 1) {
    body = (
      <>
        <Text variant="h1" accessibilityRole="header" style={{ marginBottom: 14 }}>{t('onboarding.who.title')}</Text>
        {WHO.map((w) => (
          <Option key={w} label={t(`onboarding.who.${w}`)} sub={SUB[w] ? t(SUB[w]!) : undefined} on={who === w} onPress={() => set({ who: w })} />
        ))}
      </>
    );
  } else if (step === 2) {
    body = (
      <>
        <Text variant="h1" accessibilityRole="header" style={{ marginBottom: 14 }}>{t(who && who !== 'me' ? 'onboarding.level.titleOther' : 'onboarding.level.title')}</Text>
        {LEVELS.map((l) => (
          <Option key={l} label={t(`onboarding.level.${l}`)} sub={l !== 'college' && SUB[l] ? t(SUB[l]!) : undefined} on={level === l} onPress={() => set({ level: l })} />
        ))}
      </>
    );
  } else if (step === 3) {
    body = (
      <>
        <Text variant="h1" accessibilityRole="header">{t('onboarding.purpose.title')}</Text>
        <Text variant="micro" tone="soft" style={{ marginBottom: 10 }}>{t('onboarding.purpose.any')}</Text>
        {PURPOSES.map((p) => (
          <Option key={p} multi art={p} label={t(`onboarding.purpose.${p}`)} sub={SUB[p] ? t(SUB[p]!) : undefined} on={purposes.includes(p)} onPress={() => togglePurpose(p)} />
        ))}
        <Card fill={palette.mint} style={{ padding: 12, marginTop: 4 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flex: 1, marginEnd: 12 }}>
              <Text variant="bodyBold" style={{ color: palette.ink, marginBottom: 4 }}>{t('onboarding.assist.title')}</Text>
              <Text variant="small" style={{ color: palette.ink }}>{t('onboarding.assist.body')}</Text>
            </View>
            {/* the same switch as on Home, with the same word: "calm" */}
            <CalmSwitch on={assist} onChange={(v) => set({ assist: v })} hint={t('onboarding.assist.body')} />
          </View>
        </Card>
      </>
    );
  } else {
    const profile = { who, level, purposes };
    const opensOn = defaultSpace(profile);
    const shown = homeTools(opensOn, profile, availableModules().map((m) => m.id)).slice(0, 4).map(getModule);
    const row = (a: string, b: string) => (
      <View key={a} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2 }}>
        <Text variant="bodyBold" style={{ color: palette.ink, flexShrink: 1 }}>{a}</Text>
        <Text variant="small" style={{ color: palette.inkSoft, flexShrink: 1, textAlign: 'right', marginStart: 8 }}>{b}</Text>
      </View>
    );
    body = (
      <>
        <Text variant="h1" accessibilityRole="header" style={{ marginBottom: 14 }}>{t('onboarding.setup.title')}</Text>
        <Card fill={palette.cream} style={{ padding: 12, marginBottom: 12 }}>
          <Text variant="micro" style={{ color: palette.inkSoft, marginBottom: 4 }}>{t('onboarding.setup.home')} · {t(`home.space.${opensOn}`)}</Text>
          {shown.map((m) => (
            <View key={m.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 3 }}>
              <Art kind={m.id} size={30} />
              <Text variant="bodyBold" style={{ color: palette.ink, marginStart: 8 }}>{t(m.titleKey)}</Text>
              <Text variant="small" style={{ color: palette.inkSoft, flex: 1, textAlign: 'right', marginStart: 8 }}>{t(m.blurbKey)}</Text>
            </View>
          ))}
          <Text variant="micro" style={{ color: palette.inkSoft, marginTop: 6 }}>{t('onboarding.setup.rest')}</Text>
        </Card>
        <Card fill={palette.mint} style={{ padding: 12, marginBottom: 12 }}>
          <Text variant="micro" style={{ color: palette.inkSoft, marginBottom: 4 }}>{t('onboarding.setup.look')}</Text>
          {row(t('onboarding.setup.calm'), t(assist ? 'onboarding.setup.on' : 'onboarding.setup.off'))}
          {assist ? <Text variant="micro" style={{ color: palette.inkSoft, marginTop: 4 }}>{t('onboarding.setup.calmBody')}</Text> : null}
        </Card>
        <Press accessibilityRole="button" accessibilityLabel={`${t('onboarding.setup.language')}: ${language}, ${t('onboarding.change')}`} onPress={() => router.push('/settings')}>
          <Card style={{ padding: 12 }}>
            <Text variant="micro" tone="soft" style={{ marginBottom: 4 }}>{t('onboarding.setup.language')}</Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text variant="bodyBold">{language}</Text>
              <Text variant="small" tone="accent">{t('onboarding.change')}</Text>
            </View>
          </Card>
        </Press>
        <Text variant="script" tone="accent" style={{ textAlign: 'center', marginTop: 14 }}>{t('onboarding.setup.later')}</Text>
      </>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScreenBackground />
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 12, flexGrow: 1 }}>
        {top}
        {dots}
        {body}
      </ScrollView>
      <View style={{ paddingHorizontal: 20, paddingBottom: 20 }}>
        {step === 1 ? <Text variant="micro" tone="soft" style={{ textAlign: 'center', marginBottom: 10 }}>{t('onboarding.private')}</Text> : null}
        {!ready ? <Text variant="micro" tone="soft" style={{ textAlign: 'center', marginBottom: 10 }}>{t('onboarding.chooseFirst')}</Text> : null}
        <View style={{ minHeight: 60, flexDirection: 'row' }}>
          {/* ghost 0.75 : primary 1 gives the Back label a box of about 106pt (fi 'takaisin' 96pt) and the primary label about 144pt (widest Latin label 137pt, Pixelify Bold) */}
          {step > 1 ? <Key kind="ghost" label={t('onboarding.back')} onPress={() => setStep(step - 1)} style={{ flex: 0.75 }} /> : null}
          <Key kind="primary" disabled={!ready} accessibilityLabel={!ready ? `${t('onboarding.next')}. ${t('onboarding.chooseFirst')}` : undefined} label={t(step === 4 ? 'onboarding.start' : 'onboarding.next')} onPress={() => (step === 4 ? finish() : setStep(step + 1))} />
        </View>
      </View>
    </SafeAreaView>
  );
}
