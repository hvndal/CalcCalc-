import React, { useRef, useState } from 'react';
import { Image, Share, useWindowDimensions, View } from 'react-native';
import { Press } from './Press';
import { useTranslation } from 'react-i18next';
import { geometry, palette } from '../design/tokens';
import { canSharePicture, sharePicture, type ViewRef } from '../features/capture';
import { canShare, shareFileName, shareText, type ShareCard } from '../features/share';
import { Art } from './Art';
import { Card } from './Card';
import { fitChars } from './fitExact';
import { Sheet } from './Sheet';
import { OnFill, Text } from './Text';
import { toolFillOf, useBrandFill, useTheme } from './theme';

const DIGITS = { fontFamily: 'CourierPrime_700Bold' } as const;
const SHADOW = geometry.shadow.card;

/**
 * The picture that gets shared: the tool's colour and drawing, the lines from the screen, and the
 * CalcCalc mark along the bottom. It is always the light "paper" look, also in Night, because the
 * picture leaves the app and the logo is ink on clear.
 *
 * `hero` replaces the text of the answer line with a richer view (a stacked fraction, say).
 */
export function ShareCardView({ card, hero }: { card: ShareCard; hero?: React.ReactNode }) {
  const { t } = useTranslation();
  const fill = toolFillOf(card.tool, useBrandFill());
  const lines = card.lines.filter((l) => l.value.trim());
  const small = lines.filter((l) => !l.big);
  const face = card.symbols ? ({ fontFamily: 'JetBrainsMono_700Bold' } as const) : DIGITS;
  const big = lines.find((l) => l.big);
  // the answer shrinks to fit rather than being cut: card width less its paddings, less the label beside it
  const { width } = useWindowDimensions();
  const room = Math.min(360, width - 40) - 65 - (big?.label ? Math.min(140, big.label.length * 9 + 12) : 0);
  const bigSize = big ? fitChars(big.value.length, 36, room, 14) : 36;
  return (
    <OnFill.Provider value>
      {/* the paper margin is part of the picture, so the hard shadow is not cut off */}
      <View style={{ backgroundColor: palette.paper, padding: 14, paddingEnd: 14 + SHADOW, paddingBottom: 14 + SHADOW }}>
        <View style={{ position: 'absolute', left: 14 + SHADOW, top: 14 + SHADOW, right: 14, bottom: 14, backgroundColor: palette.ink }} />
        <View style={{ borderWidth: geometry.border, borderColor: palette.ink, backgroundColor: palette.paperLift }}>
          <View style={{ backgroundColor: fill, borderBottomWidth: geometry.border, borderColor: palette.ink, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center' }}>
            <Art kind={card.tool} size={54} />
            <Text variant="h2" style={{ flex: 1, marginStart: 12 }}>{card.title}</Text>
          </View>
          <View style={{ paddingHorizontal: 14, paddingTop: 10, paddingBottom: 12 }}>
            {small.map((l, i) => (
              <View key={i} style={{ flexDirection: 'row', justifyContent: l.label ? 'space-between' : 'flex-end', alignItems: 'baseline', paddingVertical: 3 }}>
                {l.label ? <Text variant="body" tone="soft" style={{ flexShrink: 1, marginEnd: 12 }}>{l.label}</Text> : null}
                <Text variant="bodyBold" style={[face, l.label ? null : { fontSize: 18, lineHeight: 24 }]}>{l.value}</Text>
              </View>
            ))}
            {big ? (
              <>
                {small.length ? <View style={{ height: geometry.border, backgroundColor: palette.ink, marginVertical: 8 }} /> : null}
                <View style={{ flexDirection: 'row', justifyContent: big.label ? 'space-between' : 'flex-end', alignItems: 'center' }}>
                  {big.label ? <Text variant="bodyBold" style={{ flexShrink: 1, marginEnd: 12 }}>{big.label}</Text> : null}
                  {hero ?? <Text variant="digits" style={[DIGITS, { fontSize: bigSize, lineHeight: Math.round(bigSize * 1.17), flexShrink: 1, textAlign: 'right' }]}>{big.value}</Text>}
                </View>
              </>
            ) : null}
            {card.note?.trim() ? <Text variant="small" tone="soft" style={{ marginTop: 6, textAlign: 'right' }}>{card.note.trim()}</Text> : null}
          </View>
          {/* the watermark: always on the picture, never optional */}
          <View style={{ borderTopWidth: geometry.borderThin, borderColor: palette.ink, backgroundColor: palette.cream, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center' }}>
            <Image source={require('../../assets/brand/mark.png')} style={{ width: 38, height: 38 }} resizeMode="contain" accessibilityIgnoresInvertColors />
            <View style={{ marginStart: 10, flex: 1 }}>
              {/* the name is the logo artwork, large enough that the pixel "c" stays open (as live text at this size it read as "o") */}
              <Image source={require('../../assets/brand/wordmark-name.png')} accessibilityLabel={t('app.name')} style={{ width: 120, height: 20 }} resizeMode="contain" accessibilityIgnoresInvertColors />
              <Text variant="micro" tone="soft" style={{ marginTop: 3 }} numberOfLines={1}>{t('app.tagline')}</Text>
            </View>
          </View>
        </View>
      </View>
    </OnFill.Provider>
  );
}

function SheetButton({ label, primary, onPress }: { label: string; primary?: boolean; onPress: () => void }) {
  const { accent } = useTheme();
  return (
    <Press onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={{ marginTop: 10 }}>
      <Card fill={primary ? accent : undefined} shadow={geometry.shadow.key} style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 }}>
        {/* the accent is a strong colour: its label takes the theme's on-accent ink, not the pastel-card ink */}
        <OnFill.Provider value={false}>
          <Text variant="bodyBold" tone={primary ? 'onAccent' : 'ink'}>{label}</Text>
        </OnFill.Provider>
      </Card>
    </Press>
  );
}

interface ShareProps {
  /** What to share; `null` (nothing worth sharing yet) hides the link. */
  card: ShareCard | null;
  hero?: React.ReactNode;
}

/**
 * The "share" link plus its sheet. The sheet shows the picture first, so what leaves the phone is
 * seen before it goes; then "share picture" (phone) or "share as text".
 */
export function ShareLink({ card, hero }: ShareProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const shot = useRef<ViewRef>(null);
  if (!canShare(card)) return null;

  const brand = { name: t('app.name'), tagline: t('app.tagline') };
  const asText = async () => {
    try {
      await Share.share({ message: shareText(card, brand) });
      setNote(null);
    } catch {
      // no share sheet here (some browsers): say so instead of doing nothing
      setNote(t('share.noSheet'));
    }
  };
  const asPicture = async () => {
    try {
      const done = await sharePicture(shot, shareFileName(card), t('share.title'));
      if (done === 'unavailable') await asText(); else setNote(null);
    } catch {
      setNote(t('share.failed'));
    }
  };

  return (
    <>
      <Press onPress={() => { setNote(null); setOpen(true); }} accessibilityRole="button" accessibilityLabel={t('share.button')} style={{ minHeight: geometry.hit, justifyContent: 'center' }}>
        <Text variant="small" tone="accent">{t('share.button')} ↗</Text>
      </Press>
      <Sheet visible={open} onClose={() => setOpen(false)} title={t('share.title')}>
        <View style={{ alignItems: 'center', marginTop: 4 }}>
          <View style={{ width: '100%', maxWidth: 360 }}>
            {/* collapsable={false}: Android must keep this as a real view or there is nothing to snapshot */}
            <View ref={shot} collapsable={false}>
              <ShareCardView card={card} hero={hero} />
            </View>
            {canSharePicture ? <SheetButton primary label={t('share.picture')} onPress={asPicture} /> : null}
            <SheetButton primary={!canSharePicture} label={t('share.text')} onPress={asText} />
            <Text variant="small" tone={note ? 'danger' : 'soft'} style={{ marginTop: 10, textAlign: 'center' }} accessibilityLiveRegion="polite">
              {note ?? t('share.hint')}
            </Text>
          </View>
        </View>
      </Sheet>
    </>
  );
}
