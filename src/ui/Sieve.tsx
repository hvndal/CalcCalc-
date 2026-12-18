import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { geometry } from '../design/tokens';
import { useMotionMode } from './Motion';
import { Pill } from './Pill';
import { OnFill, Text } from './Text';
import { useTheme } from './theme';
import { sieveDurationMs, sieveRun, type SieveRun } from './sieveMath';

const COLS = 10;

function Cell({ n, run, clock, highlight }: { n: number; run: SieveRun; clock: SharedValue<number>; highlight: boolean }) {
  const { t, accent } = useTheme();
  const at = run.order.get(n); // when this number is crossed out; undefined for 1 and for the primes
  const prime = n > 1 && at === undefined;
  const base = run.total; // the clock runs on one past the last crossing, and the primes light up then
  // the strike grows across the cell like a pen line; the number fades as it is crossed out
  const strike = useAnimatedStyle(() => {
    const p = at === undefined ? 0 : Math.min(1, Math.max(0, clock.get() - at));
    return { opacity: p, transform: [{ scaleX: p }] };
  });
  const face = useAnimatedStyle(() => {
    const p = at === undefined ? 0 : Math.min(1, Math.max(0, clock.get() - at));
    return { opacity: n === 1 ? 0.35 : 1 - 0.65 * p };
  });
  const lit = useAnimatedStyle(() => ({ opacity: prime ? 0.4 * Math.min(1, Math.max(0, clock.get() - base)) : 0 }));
  return (
    <View style={{ width: `${100 / COLS}%`, aspectRatio: 1, padding: 1.5 }}>
      <View
        style={{
          flex: 1, alignItems: 'center', justifyContent: 'center',
          borderWidth: highlight ? geometry.border : geometry.borderThin,
          borderColor: highlight ? t.border : t.inkSoft,
        }}
      >
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: accent, opacity: 0 }, lit]} />
        <Animated.View style={face}>
          <Text variant="micro" tone="ink" style={{ fontFamily: 'CourierPrime_700Bold', fontSize: 12 }}>{n}</Text>
        </Animated.View>
        <Animated.View
          pointerEvents="none"
          style={[{ position: 'absolute', left: 3, right: 3, top: '50%', height: 2, marginTop: -1, backgroundColor: t.ink, transform: [{ rotate: '-24deg' }] }, strike]}
        />
      </View>
    </View>
  );
}

/**
 * The sieve of Eratosthenes: a grid of the numbers from 1 to `limit` in which the composites are crossed out multiple
 * by multiple (all the multiples of 2, then of 3, then of 5 ...), so what is left standing is what is prime, and the
 * primes light up at the end. A touch skips to the end; "replay" runs it again. With Reduce Motion, calm or in a
 * screenshot build the grid simply shows the finished sieve. `highlight` rings the number the person typed.
 */
export function Sieve({ limit, highlight }: { limit: number; highlight?: number | null }) {
  const { t } = useTranslation();
  const { t: th, accent } = useTheme();
  const mode = useMotionMode();
  const run = useMemo(() => sieveRun(limit), [limit]);
  const end = run.total + 1;
  const clock = useSharedValue(mode === 'full' ? 0 : end);
  const [replays, setReplays] = useState(0);
  useEffect(() => {
    cancelAnimation(clock);
    if (mode !== 'full') { clock.set(end); return; }
    clock.set(0);
    clock.set(withTiming(end, { duration: sieveDurationMs(run.total), easing: Easing.linear }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [limit, replays, mode]);
  const skip = () => { cancelAnimation(clock); clock.set(end); };
  const numbers = Array.from({ length: run.limit }, (_, i) => i + 1);
  return (
    <View>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={t('lab.sieveAlt', { max: run.limit, primes: run.primes.join(', ') })}
        onTouchStart={skip}
        style={{ flexDirection: 'row', flexWrap: 'wrap', borderWidth: geometry.border, borderColor: th.border, backgroundColor: th.surface, padding: 4 }}
      >
        <OnFill.Provider value={false}>
          {numbers.map((n) => <Cell key={n} n={n} run={run} clock={clock} highlight={highlight === n} />)}
        </OnFill.Provider>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
        <Text variant="small" tone="soft" style={{ flex: 1, marginEnd: 8 }}>{t('lab.sieveWhy')}</Text>
        {mode === 'full' ? <Pill label={t('lab.replay')} onPress={() => setReplays((n) => n + 1)} accessibilityLabel={t('lab.replay')} /> : null}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
        <View style={{ width: 12, height: 12, backgroundColor: accent, borderWidth: geometry.borderThin, borderColor: th.border, marginEnd: 6 }} />
        <Text variant="micro" tone="soft">{t('lab.sieveKey', { max: run.limit })}</Text>
      </View>
    </View>
  );
}
