import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Platform, Share, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { geometry } from '../../design/tokens';
import { canSharePicture, sharePicture, type ViewRef } from '../../features/capture';
import { canShare, shareFileName, shareText, type ShareCard } from '../../features/share';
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
  /** What Share carries. */
  card: ShareCard | null;
  hero?: React.ReactNode;
  /** Save pins the answer in the history. */
  onSave: () => void;
}

/**
 * Copy / share / save for the answer on screen, as the actions the answer's menu (and a screen reader) call. Copy and
 * save say what happened (`said`) for a moment. `sheet` is the share sheet: draw it once.
 */
export function useResultActions({ line, answer, card, hero, onSave }: Props) {
  const { t } = useTranslation();
  const [said, setSaid] = useState<'copied' | 'saved' | null>(null);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const shot = useRef<ViewRef>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const say = (s: 'copied' | 'saved') => {
    setSaid(s);
    // iOS has no live region, so it is spoken here; Android reads the card's polite region
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(t(s === 'copied' ? 'calc.copied' : 'calc.saved'));
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setSaid(null), 1600);
  };

  const copy = async () => { if ((await copyText(entryText({ expr: line, answer }))) === 'copied') say('copied'); };
  const save = () => { onSave(); say('saved'); };
  const share = () => { setNote(null); setOpen(true); };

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

  const sheet = (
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
  );
  return { copy, share, save, said, sheet };
}
