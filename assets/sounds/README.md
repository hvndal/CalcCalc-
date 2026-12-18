# UI sounds

Seven short clips generated with ElevenLabs sound effects (model `eleven_text_to_sound_v3`) on 2026-12-07:
`key`, `equals`, `error`, `toggle`, `correct`, `tryagain`, `reminder`.

- Nobody has listened to these yet. They were chosen as the first take of two; only duration and loudness were checked by machine. Listen before shipping and regenerate any that sound wrong (the other take of each is in the owner's ElevenLabs flow).
- Before release, confirm the ElevenLabs plan's licence allows bundling generated audio in a paid app.
- They are not wired into the app yet. Sounds will be off by default, follow the silent switch, and have a toggle in Settings.

## Update 2026-12-11

`key`, `equals`, `toggle` and `correct` are now wired in (`src/feel/sound.native.ts`), played quietly under touches. Sounds are **on by default** (the owner asked for the app to feel less static), obey the silent switch, mix with the person's music, and have a toggle in Settings. `error` and `tryagain` are deliberately not played anywhere. Still true: nobody has listened to these clips.

## Update 2026-12-18

`correct` now plays on every success (`land`: an answer, a purchase) and `error` on an invalid "=" (`error` feel kind). `key`, `equals` and `toggle` are unchanged. Sounds are on by default, obey the silent switch, mix with music, and can be turned off in Settings. `tryagain` and `reminder` are still not played. Still true: nobody has listened to any of these clips on a device, and the ElevenLabs licence for bundling generated audio in a paid app is unconfirmed.
