/**
 * Number help: read aloud with the on-device voice. expo-speech is loaded only when it is really there, so web, tests
 * and a build made without the native module simply have no voice (the buttons then hide) and never crash.
 */
import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

type Speech = typeof import('expo-speech');

let loaded: Speech | null | undefined;

function speech(): Speech | null {
  if (loaded !== undefined) return loaded;
  loaded = null;
  try {
    const there = Platform.OS === 'web'
      ? typeof window !== 'undefined' && 'speechSynthesis' in window
      : !!requireOptionalNativeModule('ExpoSpeech');
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- importing at the top would throw without the module
    if (there) loaded = require('expo-speech') as Speech;
  } catch { /* no voice is never worth a crash */ }
  return loaded;
}

/** iOS lists voices under a language and a region, so each of the app's languages without one is given one. */
const VOICES: Readonly<Record<string, string>> = {
  ca: 'ca-ES', cs: 'cs-CZ', da: 'da-DK', de: 'de-DE', en: 'en-US', es: 'es-ES', fi: 'fi-FI', fr: 'fr-FR', he: 'he-IL',
  hr: 'hr-HR', hu: 'hu-HU', id: 'id-ID', it: 'it-IT', ja: 'ja-JP', ko: 'ko-KR', ms: 'ms-MY', nb: 'nb-NO', nl: 'nl-NL',
  pl: 'pl-PL', ro: 'ro-RO', sk: 'sk-SK', sv: 'sv-SE', tr: 'tr-TR', vi: 'vi-VN', 'zh-Hans': 'zh-CN', 'zh-Hant': 'zh-TW',
};

export const voiceLanguage = (lang: string): string => VOICES[lang] ?? lang;

export const canSpeak = (): boolean => speech() !== null;

/** Stops anything being read, then reads `text` in the app's language. */
export function sayAloud(text: string, lang: string): void {
  const s = speech();
  if (!s || !text) return;
  try {
    // stop first and only then speak, or a late stop could cut off the new sentence.
    // Its own audio session, so a button pressed on purpose is heard with the silent switch on.
    s.stop()
      .catch(() => {})
      .then(() => s.speak(text, { language: voiceLanguage(lang), useApplicationAudioSession: false }))
      .catch(() => {});
  } catch { /* same */ }
}

export function stopSaying(): void {
  try { speech()?.stop().catch(() => {}); } catch { /* same */ }
}
