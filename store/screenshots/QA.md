# Screenshot QA

Rendered 2026-12-25 from the web build with `EXPO_PUBLIC_SHOT=1`: 1320 x 2868 RGB PNG, 32 locales. `check-store-shots.mjs` and the per-image checks in the renderer pass.

## Looked at by eye
Frames 01-08 in English; contact sheets of some frames in de-DE, ja, he, fi and es-ES; the lifestyle set in English, German and Japanese. Every other file was made by the same code and relies on the automatic checks.

## Known limits
- Web renders, not device captures.
- Captions are machine translated and unreviewed outside English.
- Recipe unit words (tbsp, tsp) stay in English in several languages; that is the app.
- The stepped edges and number line only join up in the default page order. On custom product pages the frames are mixed, so neighbouring edges do not match.
- Hebrew is laid out right to left, assuming the store swipes that way. Check the upload preview.
