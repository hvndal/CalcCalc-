import React, { useEffect, useRef, useState } from 'react';
import { Platform, Share, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { geometry } from '../../design/tokens';
import { canSharePicture, sharePicture, type ViewRef } from '../../features/capture';
import { canShare, shareFileName, shareText, type ShareCard } from '../../features/share';
import { GlassBar, GlassChip } from '../../ui/Glass';
import { Press } from '../../ui/Press';
import { Card } from '../../ui/Card';
import { Sheet } from '../../ui/Sheet';
import { ShareCardView } from '../../ui/ShareCard';
import { OnFill, Text } from '../../ui/Text';
import { useTheme } from '../../ui/theme';
import { entryText } from './history';

/**
 * Puts text on the clipboard. expo-clipboard is not a dependency of this app, so on the web the browser clipboard is
 * used, and on the phone the share sheet (whose first action is "Copy") carries the same text. 'copied' is only said when
 * the text really is on the clipboard.
 */
export async function copyText(text: string): Promise<'copied' | 'shared' | 'failed'> {
  const nav = (globalThis as { navigator?: { clipboard?: { writeText?: (s: string) => Promise<void> } } }).navigator;
  if (Platform.OS === 'web' && nav?.clipboard?.writeText) {
    try {
      await nav.clipboard.writeText(text);
      return 'copied';
    } catch {
      // fall through to the share sheet
    }
  }
  try {
    await Share.share({ message: text });
    return 'shared';
  } catch {
    return 'failed';
  }
}

function SheetButton({ label, primary, onPress }: { label: string; primary?: boolean; onPress: () => void }) {
  const { accent } = useTheme();
  return (
    <Press onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={{ marginTop: 10 }}>
      <Card fill={primary ? accent : undefined} shadow={geometry.shadow.key} style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 }}>
        <OnFill.Provider value={false}>
          <Text variant="bodyBold" tone={primary ? 'onAccent' : 'ink'}>{label}</Text>
        </OnFill.Provider>
      </Card>
    </Press>
  );
}

interface Props {
  /** The sum as typed and its answer as the display shows it. */
  line: string;
  answer: string;
  /** What Share carries (the same card the old "share" link made). */
  card: ShareCard | null;
  hero?: React.ReactNode;
  /** Save pins the answer in the history. */
  onSave: () => void;
}

/**
 * The result action bar: Copy / Share / Save on the floating layer. Glass where it can be drawn (iOS 26), otherwise the
 * flat paper chips with the ink outline and hard shadow. Each is a 44 pt target. Copy and Save say what happened in the
 * label for a moment, and a polite live region speaks it.
 */
export function ResultActions({ line, answer, card, hero, onSave }: Props) {
  const { t } = useTranslation();
  const [said, setSaid] = useState<'copied' | 'saved' | null>(null);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const shot = useRef<ViewRef>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const say = (s: 'copied' | 'saved') => {
    setSaid(s);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setSaid(null), 1600);
  };

  const copy = async () => { if ((await copyText(entryText({ expr: line, answer }))) === 'copied') say('copied'); };
  const save = () => { onSave(); say('saved'); };

  const brand = { name: t('app.name'), tagline: t('app.tagline') };
  const asText = async () => {
    if (!canShare(card)) return;
    try {
      await Share.share({ message: shareText(card, brand) });
      setNote(null);
    } catch {
      setNote(t('share.noSheet'));
    }
  };
  const asPicture = async () => {
    if (!canShare(card)) return;
    try {
      const done = await sharePicture(shot, shareFileName(card), t('share.title'));
      if (done === 'unavailable') await asText(); else setNote(null);
    } catch {
      setNote(t('share.failed'));
    }
  };

  const label = (text: string) => <Text variant="small" tone="ink" style={{ fontFamily: 'CourierPrime_700Bold' }}>{text}</Text>;
  return (
    <>
      <GlassBar spacing={10} style={{ columnGap: 6 }}>
        <GlassChip kind="select" onPress={copy} accessibilityLabel={t('calc.copy')}>{label(said === 'copied' ? t('calc.copied') : t('calc.copy'))}</GlassChip>
        <GlassChip kind="select" onPress={() => { setNote(null); setOpen(true); }} accessibilityLabel={t('calc.share')}>{label(t('calc.share'))}</GlassChip>
        <GlassChip kind="select" onPress={save} accessibilityLabel={t('calc.save')}>{label(said === 'saved' ? t('calc.saved') : t('calc.save'))}</GlassChip>
      </GlassBar>
      <View accessibilityLiveRegion="polite" style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }}>
        <Text variant="micro">{said === 'copied' ? t('calc.copied') : said === 'saved' ? t('calc.saved') : ''}</Text>
      </View>
      <Sheet visible={open} onClose={() => setOpen(false)} title={t('share.title')}>
        {canShare(card) ? (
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
        ) : null}
      </Sheet>
    </>
  );
}
