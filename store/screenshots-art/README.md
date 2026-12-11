# Product-page pictures (art set)

Three 1320×2868 pictures: a print-style scene of someone holding a phone, with a **real app screenshot** on the phone and a caption above.

- `source/*.png`: the scenes, generated with ElevenLabs image (gpt-image-2.5-sunburst) on 2026-12-11 with blank phone screens. One take each.
- `scripts/make-art-shots.py` finds the blank screen, places the screenshot, adds the caption in the app's fonts. Rerun it after changing a screenshot or caption.
- English only. Not uploaded anywhere; the older screenshot set in `store/screenshots/` is untouched.
- Before using on the store: confirm the ElevenLabs plan's licence covers this use, and remember Apple wants pictures that show the app in use (these do, on the phone screen).
