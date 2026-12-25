import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Linking, Pressable, ScrollView, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { colorways, geometry, palette, type ColorwayId } from '../src/design/tokens';
import { purchases } from '../src/entitlements/purchases';
import { RESTORE_MESSAGE, runRestore } from '../src/entitlements/restore';
import { canChangeIcon } from '../src/feel/appIcon';
import { feel } from '../src/feel/feel';
import type { PlanOffer } from '../src/entitlements/types';
import { renews, trialCopy } from '../src/features/paywallOffer';
import { usePro } from '../src/state/pro';
import { useSettings } from '../src/state/settings';
import { Card, Text, useTheme } from '../src/ui';
import { Confetti } from '../src/ui/Confetti';
import { GlassChip, GlassCta } from '../src/ui/Glass';
import { useMotionMode } from '../src/ui/Motion';
import { buyCopy, contrast, initialPreview, proColorways } from '../src/ui/paywallPlan';
import { Press, usePressMotion, useSinkStyle } from '../src/ui/Press';
import { GradientFill, ScreenBackground, topBand } from '../src/ui/Gradient';
import { KEY_HIGHLIGHT_HEIGHT, deepInk, equals, equalsText, hairline, keyHighlight, paywallHero } from '../src/ui/gradientPlan';

import { TERMS_URL, PRIVACY_URL } from '../src/config';

/** Only features that actually ship. Keep in sync with the app, not with marketing. The colours come first, as live swatches. */
const FEATURES = ['paywall.f3', 'paywall.f2'] as const;
/** The Home Screen icons exist only where the phone can change its icon. */
const ICONS = 'paywall.f4' as const;

/** How a finished purchase is told on the success screen: bought now (with the offer) or restored (no price to show). */
type Done = { kind: 'bought'; offer: PlanOffer } | { kind: 'restored' };

/**
 * The buy button, in the colourway being previewed. It looks and presses like a primary key (a face that sinks into its
 * hard shadow) but takes its accent from the preview, which the shared Key cannot do: Key reads the saved colourway.
 * This is the flat version; where glass can be drawn the same call to action is glass (see GlassCta).
 */
function BuyButton({ label, onPress, disabled, busy, accent, cwId, spinner }: { label: string; onPress: () => void; disabled: boolean; busy: boolean; accent: string; cwId: ColorwayId; spinner?: boolean }) {
  const { t, themeId } = useTheme();
  const sh = geometry.shadow.key;
  const m = usePressMotion('open', false, 2);
  const sink = useSinkStyle(m.v, sh);
  const fg = equalsText(themeId);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, busy }}
      disabled={disabled}
      onPressIn={m.onPressIn}
      onPressOut={m.onPressOut}
      onPress={() => { feel('open'); onPress(); }}
      style={{ height: 64, flex: 1, opacity: disabled && !busy ? 0.5 : 1 }}
    >
      <View style={{ flex: 1, marginRight: sh, marginBottom: sh }}>
        <View style={{ position: 'absolute', left: sh, top: sh, right: -sh, bottom: -sh, backgroundColor: t.shadow }} />
        <Animated.View style={[{ flex: 1, flexDirection: 'row', backgroundColor: accent, borderWidth: geometry.border, borderColor: t.border, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 }, sink]}>
          <GradientFill spec={equals(cwId, themeId)} />
          <GradientFill spec={keyHighlight(themeId)} style={topBand(KEY_HIGHLIGHT_HEIGHT)} />
          {spinner ? <ActivityIndicator color={fg} style={{ marginEnd: 10 }} /> : null}
          <Text variant="h3" numberOfLines={2} style={{ color: fg, textAlign: 'center', flexShrink: 1 }}>{label}</Text>
        </Animated.View>
      </View>
    </Pressable>
  );
}

/** The bar under the button while the store is answering: a segment that loops once a second; still and solid when motion is off. */
function ProgressBar({ animate }: { animate: boolean }) {
  const { t, accent } = useTheme();
  const x = useSharedValue(0);
  useEffect(() => {
    x.set(0);
    if (animate) x.set(withRepeat(withTiming(1, { duration: 1000, easing: Easing.linear }), -1, false));
  }, [animate, x]);
  const seg = useAnimatedStyle(() => ({ left: `${x.get() * 70}%` }));
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ height: 10, marginTop: 12, borderWidth: geometry.borderThin, borderColor: t.border, backgroundColor: t.surface, overflow: 'hidden' }}>
      {animate
        ? <Animated.View style={[{ position: 'absolute', top: 0, bottom: 0, width: '30%', backgroundColor: accent }, seg]} />
        : <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: accent }} />}
    </View>
  );
}

/** One colourway in the hero strip. Tapping it retints this screen only; nothing is saved. `unlocked` is the success screen. */
function ColorSwatch({ id, selected, onPick, unlocked, disabled }: { id: ColorwayId; selected: boolean; onPick: (id: ColorwayId) => void; unlocked?: boolean; disabled?: boolean }) {
  const { t } = useTranslation();
  const { t: th } = useTheme();
  const cw = colorways[id];
  const label = t(`settings.cw_${id}`);
  const face = (
    <View style={{ aspectRatio: 1, backgroundColor: cw.fill, borderWidth: selected && !unlocked ? 4 : geometry.border, borderColor: th.border, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: 18, height: 18, backgroundColor: cw.accent, borderWidth: 2, borderColor: palette.ink, alignItems: 'center', justifyContent: 'center' }}>
        {unlocked ? <Text variant="micro" style={{ color: palette.paper, lineHeight: 14 }}>✓</Text> : null}
      </View>
    </View>
  );
  const name = <Text variant="micro" numberOfLines={1} adjustsFontSizeToFit style={{ marginTop: 4, textAlign: 'center' }}>{label}</Text>;
  if (unlocked) {
    return <View style={{ flex: 1, paddingHorizontal: 3 }} accessible accessibilityLabel={label}>{face}{name}</View>;
  }
  return (
    <Press
      kind="select"
      onPress={() => onPick(id)}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled: !!disabled }}
      accessibilityLabel={label}
      style={{ flex: 1, paddingHorizontal: 3, minHeight: geometry.hit }}
    >
      {face}
      {name}
    </Press>
  );
}

/** One plan row: a round mark, the name and what it is, the billed price and its period. Dimmed and not tappable while the store answers. */
function PlanRow({ offer, selected, fill, savePct, dim, onPick }: { offer: PlanOffer; selected: boolean; fill: string; savePct: number; dim: boolean; onPick: () => void }) {
  const { t } = useTranslation();
  const { accent } = useTheme();
  const period = t(offer.id === 'yearly' ? 'paywall.perYear' : offer.id === 'monthly' ? 'paywall.perMonth' : 'paywall.once');
  const best = offer.id === 'yearly' && savePct > 0;
  return (
    <Press
      kind="select"
      sink
      disabled={dim}
      onPress={onPick}
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled: dim }}
      accessibilityLabel={`${t(`paywall.${offer.id}`)}, ${offer.priceString} ${period}${best ? `, ${t('paywall.save', { pct: savePct })}` : ''}`}
      style={{ marginBottom: 8, opacity: dim ? 0.45 : 1 }}
    >
      <Card fill={selected ? fill : undefined} style={{ padding: 12, flexDirection: 'row', alignItems: 'center', minHeight: 64 }}>
        <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: geometry.border, borderColor: palette.ink, backgroundColor: selected ? accent : palette.paperLift, marginEnd: 12 }} />
        <View style={{ flex: 1, marginEnd: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' }}>
            <Text variant="h3">{t(`paywall.${offer.id}`)}</Text>
            {best ? (
              <View style={{ marginStart: 8, paddingHorizontal: 6, borderRadius: 9, borderWidth: geometry.borderThin, borderColor: palette.ink, backgroundColor: palette.paperLift }}>
                <Text variant="micro" style={{ color: palette.ink }}>{t('paywall.best')}</Text>
              </View>
            ) : null}
          </View>
          {best ? <Text variant="micro" tone="soft">{t('paywall.save', { pct: savePct })}</Text> : null}
        </View>
        {/* The billed price is the largest text on the screen. */}
        <View style={{ alignItems: 'flex-end' }}>
          <Text variant="h2">{offer.priceString}</Text>
          <Text variant="micro" tone="soft">{period}</Text>
        </View>
      </Card>
    </Press>
  );
}

export default function Paywall() {
  const { t } = useTranslation();
  const { t: th } = useTheme();
  const params = useLocalSearchParams<{ cw?: string | string[] }>();
  const saved = useSettings((s) => s.colorway);
  // The preview is local to this screen: the saved colourway is never changed here.
  const [previewId, setPreviewId] = useState<ColorwayId>(() => initialPreview(params.cw, saved));
  const cw = colorways[previewId];
  const fill = cw.fill;
  const [offers, setOffers] = useState<PlanOffer[]>([]);
  const [sel, setSel] = useState<PlanOffer['id']>('yearly');
  const [status, setStatus] = useState<'buying' | 'restoring' | null>(null);
  const busy = status !== null;
  const [msg, setMsg] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  /** A second tap while a purchase is in flight must not start another one. */
  const busyRef = useRef(false);
  const leftRef = useRef(false);
  const mode = useMotionMode();

  useEffect(() => {
    let alive = true;
    purchases
      .getOffers()
      .then((list) => {
        if (!alive) return;
        setOffers(list);
        if (list.length === 0) setMsg(t('paywall.offline'));
        else setSel((cur) => (list.some((o) => o.id === cur) ? cur : list[0].id));
      })
      .catch(() => { if (alive) setMsg(t('paywall.offline')); });
    return () => { alive = false; };
  }, [t]);

  const offer = offers.find((o) => o.id === sel);
  const monthly = offers.find((o) => o.id === 'monthly');
  const yearly = offers.find((o) => o.id === 'yearly');
  const savePct = monthly && yearly ? Math.round((1 - yearly.price / (monthly.price * 12)) * 100) : 0;

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };
  /** Leave once, however it was asked for. */
  const leave = () => {
    if (leftRef.current) return;
    leftRef.current = true;
    goBack();
  };
  const finished = (d: Done) => {
    usePro.getState().setPro(true);
    feel('land'); // the one success buzz
    AccessibilityInfo.announceForAccessibility(t('paywall.thanks'));
    setDone(d); // the success screen stays until it is tapped away; the burst only plays under full motion (Confetti decides)
  };
  const buy = async () => {
    if (busyRef.current) return;
    if (!offer) { setMsg(t('paywall.offline')); return; }
    busyRef.current = true;
    setStatus('buying');
    setMsg(null);
    AccessibilityInfo.announceForAccessibility(t('paywall.buying'));
    try {
      // a cancelled sheet comes back as false and shows nothing; a real failure throws
      if (await purchases.purchase(sel)) finished({ kind: 'bought', offer });
    } catch {
      setMsg(t('paywall.failed'));
      AccessibilityInfo.announceForAccessibility(t('paywall.failed'));
    } finally {
      busyRef.current = false;
      setStatus(null);
    }
  };
  const restore = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setStatus('restoring');
    setMsg(null);
    AccessibilityInfo.announceForAccessibility(t('paywall.restoring'));
    try {
      // no offers means the store never answered: do not report 'nothing to restore' for it
      const outcome = await runRestore({ reachable: () => purchases.isReachable(), restore: () => purchases.restore() });
      if (outcome === 'restored') finished({ kind: 'restored' });
      else { setMsg(t(RESTORE_MESSAGE[outcome])); AccessibilityInfo.announceForAccessibility(t(RESTORE_MESSAGE[outcome])); }
    } finally {
      busyRef.current = false;
      setStatus(null);
    }
  };

  // The button names the selected offer, its billed price and its period, all from the store's own strings. The trial
  // wording appears only when the store says this person is eligible for an introductory offer.
  const copy = offer ? buyCopy(offer.id) : null;
  const trial = trialCopy(offer);
  const buyLabel = status === 'buying' ? t('paywall.buying')
    : status === 'restoring' ? t('paywall.restoring')
    : offer && copy && trial ? t(trial.key, { trial: trial.trial ?? '', price: offer.priceString, period: copy.periodKey ? t(copy.periodKey) : '' })
    : offer && copy ? t(copy.key, { plan: t(copy.planKey), price: offer.priceString, period: copy.periodKey ? t(copy.periodKey) : '' })
    : t('paywall.continue');
  // accent text on the page: the first of the accent ink, the accent and the plain ink that reads at 4.5 to 1 on this theme's page
  const titleColor = [cw.accentInk, cw.accentInkNight, cw.accent].find((c) => contrast(c, th.bg) >= 4.5) ?? th.ink;
  const linkStyle = { minHeight: 44, justifyContent: 'center' as const };
  const strip = (unlocked: boolean) => (
    <View accessibilityRole={unlocked ? undefined : 'radiogroup'} style={{ flexDirection: 'row', marginHorizontal: -3, marginTop: 12 }}>
      {proColorways().map((id) => <ColorSwatch key={id} id={id} selected={previewId === id} onPick={setPreviewId} unlocked={unlocked} disabled={busy} />)}
    </View>
  );

  const close = (
    <GlassChip onPress={busy ? () => {} : done ? leave : goBack} accessibilityLabel={t(done ? 'paywall.done' : 'paywall.notNow')} style={{ opacity: busy ? 0.5 : 1 }}>
      <Text variant="small" style={{ color: th.ink }}>{done ? t('paywall.done') : `✕  ${t('paywall.notNow')}`}</Text>
    </GlassChip>
  );
  const restoreLink = done ? <View /> : (
    <Press kind="key" onPress={restore} disabled={busy} accessibilityRole="button" accessibilityLabel={t('paywall.restore')} accessibilityState={{ disabled: busy }} style={[linkStyle, { opacity: busy ? 0.5 : 1 }]}>
      <Text variant="small" style={{ color: titleColor, textDecorationLine: 'underline' }}>{t('paywall.restore')}</Text>
    </Press>
  );
  const legal = (
    <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 12 }}>
      <Press kind="open" onPress={() => Linking.openURL(TERMS_URL)} accessibilityRole="link" accessibilityLabel={t('paywall.terms')} style={[linkStyle, { marginEnd: 24 }]}>
        <Text variant="small" tone="accent" style={{ textDecorationLine: 'underline' }}>{t('paywall.terms')}</Text>
      </Press>
      <Press kind="open" onPress={() => Linking.openURL(PRIVACY_URL)} accessibilityRole="link" accessibilityLabel={t('paywall.privacy')} style={linkStyle}>
        <Text variant="small" tone="accent" style={{ textDecorationLine: 'underline' }}>{t('paywall.privacy')}</Text>
      </Press>
    </View>
  );

  // ---- success: "you're in", the unlocked colourways, a small receipt, and a key to carry on ----
  if (done) {
    const bought = done.kind === 'bought' ? done.offer : null;
    const row = (k: string, v: string) => (
      <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 }}>
        <Text variant="small" style={{ color: palette.inkSoft }}>{k}</Text>
        <Text variant="bodyBold" style={{ color: palette.ink, flexShrink: 1, textAlign: 'right', marginStart: 8 }}>{v}</Text>
      </View>
    );
    return (
      <View style={{ flex: 1 }}>
        <SafeAreaView style={{ flex: 1 }}>
          <ScreenBackground colorway={previewId} />
          <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>{close}{restoreLink}</View>
            <Card fill={palette.paperLift} gradient={paywallHero(previewId)} style={{ padding: 16, marginTop: 8 }}>
              <Text variant="h1" accessibilityRole="header" accessibilityLiveRegion="polite" style={{ color: deepInk(previewId) }}>{t('paywall.thanks')}</Text>
              <Text variant="small" style={{ color: deepInk(previewId), marginTop: 6 }}>{t('paywall.unlocked')}</Text>
              {strip(true)}
            </Card>
            <Card fill={palette.paperLift} style={{ padding: 14, marginTop: 16 }}>
              <Text variant="micro" style={{ color: palette.inkSoft, marginBottom: 4 }}>{t('paywall.title')}</Text>
              {bought ? row(t('paywall.receipt.plan'), t(`paywall.${bought.id}`)) : row(t('paywall.receipt.plan'), t('paywall.receipt.restored'))}
              {bought ? row(t('paywall.receipt.paid'), bought.priceString) : null}
              {bought ? row(t('paywall.receipt.renews'), t(renews(bought.id) ? 'paywall.receipt.renewsYes' : 'paywall.receipt.renewsNo')) : null}
              <View style={{ borderTopWidth: 1, borderColor: palette.inkSoft, borderStyle: 'dashed', marginVertical: 8 }} />
              <Text variant="micro" style={{ color: palette.inkSoft }}>{t('paywall.manage')}</Text>
            </Card>
            <View style={{ flexDirection: 'row', marginTop: 16 }}>
              <BuyButton label={t('paywall.startUsing')} onPress={leave} disabled={false} busy={false} accent={cw.accent} cwId={previewId} />
            </View>
            {legal}
          </ScrollView>
        </SafeAreaView>
        {/* skippable: a tap on the key or Done ends the moment; the burst never takes a touch */}
        <Confetti colors={[cw.accent, cw.fill, palette.butter, palette.mint, palette.sky]} />
      </View>
    );
  }

  const cta = (
    <GlassCta
      onPress={buy}
      disabled={busy || !offer}
      busy={busy}
      accessibilityLabel={buyLabel}
      fallback={<BuyButton label={buyLabel} onPress={buy} disabled={busy || !offer} busy={busy} accent={cw.accent} cwId={previewId} spinner={busy && mode === 'full'} />}
    >
      <Text variant="h3" numberOfLines={2} style={{ color: palette.ink, textAlign: 'center' }}>{buyLabel}</Text>
    </GlassCta>
  );

  return (
    <View style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }}>
        <ScreenBackground colorway={previewId} />
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>{close}{restoreLink}</View>
          {/* soft light: the title sits on a hero of white washed toward the colourway's accent, in its deep ink; the hairline under it is one hue */}
          <Card fill={palette.paperLift} gradient={paywallHero(previewId)} style={{ padding: 16, marginTop: 8 }}>
            <Text variant="h1" accessibilityRole="header" style={{ color: deepInk(previewId) }}>{t('paywall.title')}</Text>
            <Text variant="small" style={{ color: deepInk(previewId), marginTop: 6 }}>{t('paywall.sub')}</Text>
            {/* The first feature is the proof: tap a colourway and this screen takes its accent. Nothing is saved. */}
            <Text variant="bodyBold" style={{ color: deepInk(previewId), marginTop: 12 }}>{t('paywall.f1')}</Text>
            {strip(false)}
          </Card>
          <View style={{ height: 4, marginTop: 6, marginBottom: 12, overflow: 'hidden' }}><GradientFill spec={hairline(previewId)} /></View>

          <Card fill={fill} style={{ padding: 12, flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ width: 40, height: 40, backgroundColor: cw.accentInk, borderWidth: geometry.border, borderColor: palette.ink, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
              <GradientFill spec={equals(previewId, 'paper')} />
              <Text variant="key" style={{ color: equalsText('paper') }}>=</Text>
            </View>
            <View style={{ flex: 1, marginStart: 12 }}>
              <Text variant="bodyBold" accessibilityLiveRegion="polite">{t('paywall.previewing', { name: t(`settings.cw_${previewId}`) })}</Text>
              <Text variant="micro" tone="soft">{t('paywall.previewBody')}</Text>
            </View>
          </Card>

          <View style={{ marginTop: 12 }}>
            {[...FEATURES, ...(canChangeIcon() ? [ICONS] : [])].map((k) => (
              <Text key={k} variant="body" style={{ marginBottom: 4 }}>• {t(k)}</Text>
            ))}
          </View>

          <View style={{ marginTop: 16 }} accessibilityRole="radiogroup">
            {offers.map((o) => <PlanRow key={o.id} offer={o} selected={sel === o.id} fill={fill} savePct={savePct} dim={busy} onPick={() => setSel(o.id)} />)}
          </View>
          {/* Store rule: subscriptions must say how they renew and how to cancel, next to the purchase. */}
          {offer && offer.id !== 'lifetime' ? <Text variant="micro" tone="soft" style={{ marginTop: 8 }}>{t('paywall.renewal')}</Text> : null}
          {msg ? <Text variant="small" tone="danger" accessibilityLiveRegion="polite" style={{ marginTop: 8 }}>{msg}</Text> : null}
          <View style={{ flexDirection: 'row', marginTop: 12 }}>{cta}</View>
          {status === 'buying' ? <ProgressBar animate={mode === 'full'} /> : null}
          {legal}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}
