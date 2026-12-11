# UI sounds

Seven short clips generated with ElevenLabs sound effects (model `eleven_text_to_sound_v3`) on 2026-12-07:
`key`, `equals`, `error`, `toggle`, `correct`, `tryagain`, `reminder`.

- Nobody has listened to these yet. They were chosen as the first take of two; only duration and loudness were checked by machine. Listen before shipping and regenerate any that sound wrong (the other take of each is in the owner's ElevenLabs flow).
- Before release, confirm the ElevenLabs plan's licence allows bundling generated audio in a paid app.
- They are not wired into the app yet. Sounds will be off by default, follow the silent switch, and have a toggle in Settings.

## Update 2026-12-11

`key`, `equals`, `toggle` and `correct` are now wired in (`src/feel/sound.native.ts`), played quietly under touches. Sounds are **on by default** (the owner asked for the app to feel less static), obey the silent switch, mix with the person's music, and have a toggle in Settings. `error` and `tryagain` are deliberately not played anywhere. Still true: nobody has listened to these clips.
