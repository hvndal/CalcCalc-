/** Sounds are wired in sound.native.ts. Here (web, tests) they are silent. */
export type SoundName = 'key' | 'equals' | 'toggle' | 'correct' | 'error';
export function play(_name: SoundName): void {}
export function setSoundOn(_on: boolean): void {}
