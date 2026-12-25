# store/

Everything that goes into App Store Connect, kept in the repo.

| path | what | how it is checked |
|---|---|---|
| `metadata/<asc-locale>/*.txt` | name, subtitle, promotional text, description, keywords, what's new for 50 locales | `node scripts/check-store-metadata.mjs` |
| `screenshots/<asc-locale>/iphone-6.9/*.png` | real store-sized screenshots (1320 x 2868, no alpha) for the 38 locales that ship in-app translation | `node scripts/check-store-shots.mjs` |
| `screenshots/captions/<in-app-locale>.json` | caption text composed into the images (machine-translated, unreviewed) | `node scripts/check-captions.mjs` |
| `creative/<asc-locale>/` | product page header (21:9) and search results (3:2) images; upload steps in `creative/README.md` | `node scripts/make-creative-assets.mjs` |
| `cpp/*.json` | 5 custom product page definitions (slots, deep link, promo text) | `check-store-metadata.mjs` |
| `UPLOAD_RUNBOOK_FOR_LLM.md` | literal, self-contained steps for an LLM that uploads all of it in the ASC web UI | n/a |

Start with `UPLOAD_RUNBOOK_FOR_LLM.md` to upload, `docs/STORE_UPLOAD.md` for the owner's checklist.
