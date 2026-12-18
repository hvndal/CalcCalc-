import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Linking, Pressable, ScrollView, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { colorways, geometry, palette, type ColorwayId } from '../src/design/tokens';
import { purchases } from '../src/entitlements/purchases';
import { RESTORE_MESSAGE, runRestore } from '../src/entitlements/restore';
import { canChangeIcon } from '../src/feel/appIcon';
import { feel } from '../src/feel/feel';
import type { PlanOffer } from '../src/entitlements/types';
import { usePro } from '../src/state/pro';
import { useSettings } from '../src/state/settings';
import { Card, Text, useTheme } from '../src/ui';
import { Confetti } from '../src/ui/Confetti';
import { celebrationPlan } from '../src/ui/confettiPlan';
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

/**
 * The buy button, in the colourway being previewed. It looks and presses like a primary key (a face that sinks into its
 * hard shadow) but takes its accent from the preview, which the shared Key cannot do: Key reads the saved colourway.
 */
function BuyButton({ label, onPress, disabled, busy, accent, cwId }: { label: string; onPress: () => void; disabled: boolean; busy: boolean; accent: string; cwId: ColorwayId }) {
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
      style={{ height: 64, flex: 1, opacity: disabled ? 0.5 : 1 }}
    >
      <View style={{ flex: 1, marginRight: sh, marginBottom: sh }}>
        <View style={{ position: 'absolute', left: sh, top: sh, right: -sh, bottom: -sh, backgroundColor: t.shadow }} />
        <Animated.View style={[{ flex: 1, backgroundColor: accent, borderWidth: geometry.border, borderColor: t.border, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 }, sink]}>
          <GradientFill spec={equals(cwId, themeId)} />
          <GradientFill spec={keyHighlight(themeId)} style={topBand(KEY_HIGHLIGHT_HEIGHT)} />
          <Text variant="h3" numberOfLines={2} style={{ color: fg, textAlign: 'center' }}>{label}</Text>
        </Animated.View>
      </View>
    </Pressable>
  );
}

function ColorSwatch({ id, selected, onPick }: { id: ColorwayId; selected: boolean; onPick: (id: ColorwayId) => void }) {
  const { t } = useTranslation();
  const { t: th } = useTheme();
  const cw = colorways[id];
  const label = t(`settings.cw_${id}`);
  return (
    <Press
      kind="select"
      sink
      onPress={() => onPick(id)}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      style={{ width: '33.33%', padding: 4, minHeight: geometry.hit }}
    >
      <Card fill={cw.fill} shadow={3} style={{ padding: 10, minHeight: 72, justifyContent: 'space-between', borderWidth: selected ? 4 : geometry.border, borderColor: th.border }}>
        <View style={{ width: 22, height: 22, backgroundColor: cw.accent, borderWidth: 2, borderColor: palette.ink }} />
        <Text variant="small" style={{ color: palette.ink }}>{selected ? `✓ ${label}` : label}</Text>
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
  const [celebrating, setCelebrating] = useState(false);
  /** A second tap while a purchase is in flight must not start another one. */
  const busyRef = useRef(false);
  const leftRef = useRef(false);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mode = useMotionMode();

  useEffect(() => () => { if (holdTimer.current) clearTimeout(holdTimer.current); }, []);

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
  /** Leave once, however it was asked for (the timer, a tap on the celebration, or no celebration at all). */
  const leave = () => {
    if (leftRef.current) return;
    leftRef.current = true;
    if (holdTimer.current) clearTimeout(holdTimer.current);
    goBack();
  };
  const done = (ok: boolean) => {
    if (!ok) return;
    usePro.getState().setPro(true);
    feel('land'); // the one success buzz
    AccessibilityInfo.announceForAccessibility(t('paywall.thanks'));
    const plan = celebrationPlan(mode);
    if (plan.confetti) {
      setCelebrating(true);
      holdTimer.current = setTimeout(leave, plan.holdMs);
    } else {
      leave();
    }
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
      done(await purchases.purchase(sel));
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
      const outcome = await runRestore({ reachable: offers.length > 0, restore: () => purchases.restore() });
      if (outcome === 'restored') done(true);
      else { setMsg(t(RESTORE_MESSAGE[outcome])); AccessibilityInfo.announceForAccessibility(t(RESTORE_MESSAGE[outcome])); }
    } finally {
      busyRef.current = false;
      setStatus(null);
    }
  };

  const copy = offer ? buyCopy(offer.id) : null;
  const buyLabel = status === 'buying' ? t('paywall.buying')
    : status === 'restoring' ? t('paywall.restoring')
    : offer && copy ? t(copy.key, { plan: t(copy.planKey), price: offer.priceString, period: copy.periodKey ? t(copy.periodKey) : '' })
    : t('paywall.continue');
  // accent text on the page: the first of the accent ink, the accent and the plain ink that reads at 4.5 to 1 on this theme's page
  const titleColor = [cw.accentInk, cw.accent].find((c) => contrast(c, th.bg) >= 4.5) ?? th.ink;
  const linkStyle = { minHeight: 44, justifyContent: 'center' as const };

  return (
    <View style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }}>
        <ScreenBackground colorway={previewId} />
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
          <Press kind="key" onPress={goBack} accessibilityRole="button" accessibilityLabel={t('paywall.notNow')} style={linkStyle}>
            <Text variant="small" style={{ color: titleColor }}>{t('paywall.notNow')}</Text>
          </Press>
          {/* soft light: the title sits on a hero of white washed toward the colourway's accent, in its deep ink; the hairline under it is one hue */}
          <Card fill={palette.paperLift} gradient={paywallHero(previewId)} style={{ padding: 16, marginTop: 8 }}>
            <Text variant="h1" accessibilityRole="header" style={{ color: deepInk(previewId) }}>{t('paywall.title')}</Text>
          </Card>
          <View style={{ height: 4, marginTop: 6, marginBottom: 12, overflow: 'hidden' }}><GradientFill spec={hairline(previewId)} /></View>

          {/* The first feature is the proof: tap a colourway and this screen takes its accent. Nothing is saved. */}
          <Text variant="bodyBold" style={{ marginBottom: 4 }}>{t('paywall.f1')}</Text>
          <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 }}>
            {proColorways().map((id) => <ColorSwatch key={id} id={id} selected={previewId === id} onPick={setPreviewId} />)}
          </View>
          <Card fill={fill} style={{ padding: 12, marginTop: 8, flexDirection: 'row', alignItems: 'center' }}>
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
            {offers.map((o) => (
              <Press key={o.id} kind="select" sink onPress={() => setSel(o.id)} accessibilityRole="radio" accessibilityState={{ selected: sel === o.id }} style={{ marginBottom: 8 }}>
                <Card fill={sel === o.id ? fill : undefined} style={{ padding: 14 }}>
                  <Text variant="small" tone="soft">{t(`paywall.${o.id}`)}</Text>
                  {/* The billed price is the largest text on the screen. */}
                  <Text variant="hero">{o.priceString}</Text>
                  <Text variant="small" tone="soft">{t(o.id === 'yearly' ? 'paywall.perYear' : o.id === 'monthly' ? 'paywall.perMonth' : 'paywall.once')}</Text>
                  {o.id === 'yearly' && savePct > 0 ? <Text variant="micro" tone="accent">{t('paywall.save', { pct: savePct })}</Text> : null}
                </Card>
              </Press>
            ))}
          </View>
          {/* Store rule: subscriptions must say how they renew and how to cancel, next to the purchase. */}
          {offer && offer.id !== 'lifetime' ? <Text variant="micro" tone="soft" style={{ marginTop: 8 }}>{t('paywall.renewal')}</Text> : null}
          {msg ? <Text variant="small" tone="danger" accessibilityLiveRegion="polite" style={{ marginTop: 8 }}>{msg}</Text> : null}
          <View style={{ flexDirection: 'row', marginTop: 12 }}>
            <BuyButton label={buyLabel} onPress={buy} disabled={busy || !offer} busy={busy} accent={cw.accent} cwId={previewId} />
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 20, opacity: busy ? 0.5 : 1 }}>
            <Press kind="key" onPress={restore} accessibilityRole="button" accessibilityLabel={t('paywall.restore')} accessibilityState={{ disabled: busy }} style={linkStyle}>
              <Text variant="small" tone="accent">{t('paywall.restore')}</Text>
            </Press>
            <Press kind="open" onPress={() => Linking.openURL(TERMS_URL)} accessibilityRole="link" accessibilityLabel={t('paywall.terms')} style={linkStyle}>
              <Text variant="small" tone="accent">{t('paywall.terms')}</Text>
            </Press>
            <Press kind="open" onPress={() => Linking.openURL(PRIVACY_URL)} accessibilityRole="link" accessibilityLabel={t('paywall.privacy')} style={linkStyle}>
              <Text variant="small" tone="accent">{t('paywall.privacy')}</Text>
            </Press>
          </View>
        </ScrollView>
      </SafeAreaView>

      {celebrating ? (
        <>
          <Confetti colors={[cw.accent, cw.fill, palette.butter, palette.mint, palette.sky]} />
          {/* A tap anywhere finishes the moment at once; it never blocks. */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('paywall.done')}
            onPress={leave}
            style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'flex-end', padding: 24 }}
          >
            <Card fill={fill} style={{ padding: 14 }}>
              <Text variant="h3" accessibilityLiveRegion="polite">{t('paywall.thanks')}</Text>
              <Text variant="micro" tone="soft">{t('paywall.tapToContinue')}</Text>
            </Card>
          </Pressable>
        </>
      ) : null}
    </View>
  );
}
