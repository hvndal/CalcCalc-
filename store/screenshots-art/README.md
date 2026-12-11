# Product-page pictures (art set)

Six 1320×2868 pictures: a print-style scene of someone holding a phone, with a **real app screenshot** on the phone and a caption above.

| File | Scene | Screen on the phone | Caption |
|---|---|---|---|
| `sofa.png` | on the sofa | calculator | exact fractions |
| `kitchen.png` | kitchen | cooking | scale any recipe |
| `cafe.png` | café | money, split the bill | split the bill |
| `workshop.png` | workshop | build | add up inches |
| `homework.png` | homework at the table | school | show every step |
| `study.png` | desk | logic (part of Pro, tagged "pro") | check your logic |

- `source/*.png`: the scenes, generated with ElevenLabs image (gpt-image-2.5-sunburst) on 2026-12-11 with blank phone screens. One take each. Kitchen, café and study were made at the default quality; sofa, workshop and homework at medium quality.
- The app screenshots are `docs/screens/p6-art-*.png`, taken from the web build in everyday mode, paper theme, English.
- `scripts/make-art-shots.py` finds the blank screen, places the screenshot, and adds the caption in the app's fonts. Every phone screen is 660 px wide and every card is the same size. Rerun it after changing a screenshot or caption.
- English at the top level (PNG). Nine more languages in `<App Store locale>/` folders (JPEG): captions in `captions.json`, app screenshots in `screens/<language>/`. `python3 scripts/make-art-shots.py de ja` renders chosen languages. Not uploaded anywhere. The regular screenshot set in `store/screenshots/` is separate.
- To retake the app screenshots for the other languages: `node scripts/art-screen-jobs.mjs jobs.json`, then `node scripts/shoot-screens.js <screenshot web export> jobs.json --out store/screenshots-art/screens`, then `python3 scripts/make-art-shots.py`.
- Before using on the store: confirm the ElevenLabs plan's licence covers this use. Apple wants pictures that show the app in use; these do, on the phone screen.
