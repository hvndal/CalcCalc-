import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

export type SoundName = 'key' | 'equals' | 'toggle' | 'correct';

/* eslint-disable @typescript-eslint/no-require-imports */
const FILES: Record<SoundName, number> = {
  key: require('../../assets/sounds/key.mp3'),
  equals: require('../../assets/sounds/equals.mp3'),
  toggle: require('../../assets/sounds/toggle.mp3'),
  correct: require('../../assets/sounds/correct.mp3'),
};
/* eslint-enable @typescript-eslint/no-require-imports */

// Quiet on purpose: these sit under the touch, they are not the point of it.
const VOLUME: Record<SoundName, number> = { key: 0.35, equals: 0.5, toggle: 0.35, correct: 0.5 };

let on = true;
let ready = false;
const players: Partial<Record<SoundName, AudioPlayer>> = {};

/** Loads each clip once. Sounds obey the silent switch and never stop the person's music. */
function prepare() {
  if (ready) return;
  ready = true;
  setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
  for (const name of Object.keys(FILES) as SoundName[]) {
    try {
      const p = createAudioPlayer(FILES[name]);
      p.volume = VOLUME[name];
      players[name] = p;
    } catch { /* a missing sound is never worth a crash */ }
  }
}

export function setSoundOn(next: boolean): void {
  on = next;
  if (on) prepare();
}

export function play(name: SoundName): void {
  if (!on) return;
  prepare();
  const p = players[name];
  if (!p) return;
  try { p.seekTo(0).catch(() => {}); p.play(); } catch { /* same */ }
}
