import React, { useEffect, useRef, useState } from 'react';
import { Linking, ScrollView, View } from 'react-native';
import { Press } from '../src/ui/Press';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { purchases } from '../src/entitlements/purchases';
import { canChangeIcon } from '../src/feel/appIcon';
import type { PlanOffer } from '../src/entitlements/types';
import { usePro } from '../src/state/pro';
import { Card, Key, Text, useTheme } from '../src/ui';

import { TERMS_URL, PRIVACY_URL } from '../src/config';

/** Only features that actually ship. Keep in sync with the app, not with marketing. */
const FEATURES = ['paywall.f1', 'paywall.f3', 'paywall.f2'] as const;
/** The Home Screen icons exist only where the phone can change its icon. */
const ICONS = 'paywall.f4' as const;

export default function Paywall() {
  const { t } = useTranslation();
  const { fill } = useTheme();
  const [offers, setOffers] = useState<PlanOffer[]>([]);
  const [sel, setSel] = useState<PlanOffer['id']>('yearly');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  /** A second tap while a purchase is in flight must not start another one. */
  const busyRef = useRef(false);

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
  const done = (ok: boolean) => {
    if (ok) {
      usePro.getState().setPro(true);
      goBack();
    }
  };
  const buy = async () => {
    if (busyRef.current) return;
    if (!offer) { setMsg(t('paywall.offline')); return; }
    busyRef.current = true;
    setBusy(true);
    setMsg(null);
    try {
      // a cancelled sheet comes back as false and shows nothing; a real failure throws
      done(await purchases.purchase(sel));
    } catch {
      setMsg(t('paywall.failed'));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };
  const restore = async () => {
    if (busyRef.current) return;
    // no offers means the store never answered: do not report 'nothing to restore' for it
    if (offers.length === 0) { setMsg(t('paywall.offline')); return; }
    busyRef.current = true;
    setBusy(true);
    setMsg(null);
    try {
      const ok = await purchases.restore();
      if (ok) done(true); else setMsg(t('paywall.nothingToRestore'));
    } catch {
      setMsg(t('paywall.restoreFailed'));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        <Text variant="small" tone="accent" onPress={goBack} accessibilityRole="button" style={{ minHeight: 44, textAlignVertical: 'center' as const }}>{t('paywall.notNow')}</Text>
        <Text variant="h1" style={{ marginVertical: 8 }}>{t('paywall.title')}</Text>
        {[...FEATURES, ...(canChangeIcon() ? [ICONS] : [])].map((k) => (
          <Text key={k} variant="body" style={{ marginBottom: 4 }}>• {t(k)}</Text>
        ))}
        <View style={{ marginTop: 16 }}>
          {offers.map((o) => (
            <Press key={o.id} onPress={() => setSel(o.id)} accessibilityRole="radio" accessibilityState={{ selected: sel === o.id }} style={{ marginBottom: 8 }}>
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
        {msg ? <Text variant="small" tone="danger" style={{ marginTop: 8 }}>{msg}</Text> : null}
        <View style={{ height: 64, flexDirection: 'row', marginTop: 12, opacity: busy ? 0.5 : 1 }}>
          <Key kind="primary" label={t('paywall.continue')} onPress={buy} disabled={busy || !offer} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 20 }}>
          <Text variant="small" tone="accent" onPress={restore} accessibilityRole="button" style={{ minHeight: 44, textAlignVertical: 'center' as const }}>{t('paywall.restore')}</Text>
          <Text variant="small" tone="accent" onPress={() => Linking.openURL(TERMS_URL)} accessibilityRole="link" style={{ minHeight: 44, textAlignVertical: 'center' as const }}>{t('paywall.terms')}</Text>
          <Text variant="small" tone="accent" onPress={() => Linking.openURL(PRIVACY_URL)} accessibilityRole="link" style={{ minHeight: 44, textAlignVertical: 'center' as const }}>{t('paywall.privacy')}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
