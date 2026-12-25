# Upload runbook for an LLM: App Store screenshots and custom product pages

You are an LLM driving a web browser (or computer-use tool) to upload ready-made files into App Store Connect (ASC) for the app **calcCalc**. Every file you need is in this repository. Follow the steps literally. Do not improvise.

## 0. Rules that override everything

1. **Never ask the owner for a password, 2FA code, recovery key or API key in chat.** The owner logs in to ASC themselves in the browser you control (or hands you an already logged-in session). If a login or 2FA screen appears, stop and say: "Please sign in yourself; tell me when the dashboard is visible."
2. **Do not invent anything.** No URLs, bundle IDs, SKUs, Apple IDs, prices, support URLs, review contact details. If a field needs a value that is not in this repo, stop and ask the owner.
3. **Do not click Submit for Review / Add for Review / Submit to App Review.** Do not change pricing, availability, subscriptions' prices, App Privacy answers, age rating or the build. You only upload screenshots, set promotional text, and create/fill custom product pages, then **stop and report**.
4. **Stop and ask the owner** at every point marked STOP below, and whenever the screen differs from this runbook (a button is named differently, a field is missing, an error appears). Quote the exact on-screen text when you ask.
5. Work on **one localization at a time**. Finish, verify (section 6), then go on.
6. Menu names below are those documented in `docs/STORE_UPLOAD.md` (sections 3.4, 3.7, 3.8). Apple renames things; match by meaning if a label differs slightly, but STOP if you are unsure.

## 1. Preconditions (check all; STOP if any is false)

- [ ] The owner has an Apple Developer Program account and is signed in to https://appstoreconnect.apple.com in this browser.
- [ ] The app record for calcCalc **already exists** in ASC (App Store tab shows it). If not, STOP: creating the app record is the owner's job (`docs/STORE_UPLOAD.md` section 3.1).
- [ ] An editable version exists (for example 1.0, status "Prepare for Submission"). If the version is "In Review" or "Pending", STOP.
- [ ] You can read this repository's files and attach files in the browser's file picker (or drag them).
- [ ] Run these two commands first and expect both to exit 0 (they are read-only):
  `node scripts/check-store-shots.mjs`  and  `node scripts/check-store-metadata.mjs`

## 2. What is in the pack

- Screenshots: `store/screenshots/<asc-locale>/iphone-6.9/<slot-id>.png`, **1320 x 2868, PNG, no alpha**. This is the "iPhone with Dynamic Island (large display)" size. Apple scales it down for the smaller iPhone sizes, so **upload only this size**. (Apple's page says: if the interface is consistent you only need the highest required resolution.) Do **not** upload anything to iPad.
- `store/screenshots/manifest.json`: every file with locale, slot id, order, dimensions, caption, page and sha256. Use it as the source of truth for order.
- Metadata text: `store/metadata/<asc-locale>/{name,subtitle,promotional_text,description,keywords}.txt`.
- Custom product pages: `store/cpp/*.json` (5 pages: cooking, diy-build, lab, money-split, school-fractions).
- Captions on the images are **MACHINE-TRANSLATED, UNREVIEWED** for every locale except en-US/en-GB/en-AU (see `store/screenshots/captions/README.md`). Tell the owner this before uploading a non-English locale.

### Default page order (always this order, 8 files per localization)

1. 01-fractions-exact.png  2. 02-every-tool.png  3. 03-number-help.png  4. 04-calculus-steps.png  5. 05-cooking-scale.png  6. 06-diy-inch-fractions.png  7. 07-money-tip-split.png  8. 08-private-offline.png

The eight join into one long picture (a number line runs through them), so upload them in exactly this order. The first three show without scrolling. For he and ar-SA the picture is laid out right to left, on the assumption that the store swipes that way there: check it in the upload preview.

## 3. Which localizations get which files

Only localizations whose **in-app translation ships in the build** may be added. The 38 below all have it. All other ASC languages (bn-BD, gu-IN, kn-IN, ml-IN, mr-IN, or-IN, pa-IN, ta-IN, te-IN, ur-PK, sl-SI) have no in-app translation and **must not be added**: they automatically fall back to the primary language (en-US) listing and its screenshots. Bulgarian (bg) and Indian English (en-IN) exist in-app but are not App Store Connect languages: skip them.

| ASC localization | in-app locale | metadata folder | default page (slots 01-08) | extra slots 09-15 (CPP only) |
|---|---|---|---|---|
| ar-SA | ar | store/metadata/ar-SA/ | 8 files in store/screenshots/ar-SA/iphone-6.9/ | none |
| ca | ca | store/metadata/ca/ | 8 files in store/screenshots/ca/iphone-6.9/ | none |
| cs | cs | store/metadata/cs/ | 8 files in store/screenshots/cs/iphone-6.9/ | none |
| da | da | store/metadata/da/ | 8 files in store/screenshots/da/iphone-6.9/ | none |
| de-DE | de | store/metadata/de-DE/ | 8 files in store/screenshots/de-DE/iphone-6.9/ | 7 files (09-15) |
| el | el | store/metadata/el/ | 8 files in store/screenshots/el/iphone-6.9/ | none |
| en-AU | en-AU | store/metadata/en-AU/ | 8 files in store/screenshots/en-AU/iphone-6.9/ | none |
| en-GB | en-GB | store/metadata/en-GB/ | 8 files in store/screenshots/en-GB/iphone-6.9/ | 7 files (09-15) |
| en-US | en | store/metadata/en-US/ | 8 files in store/screenshots/en-US/iphone-6.9/ | 7 files (09-15) |
| es-ES | es | store/metadata/es-ES/ | 8 files in store/screenshots/es-ES/iphone-6.9/ | 7 files (09-15) |
| es-MX | es-MX | store/metadata/es-MX/ | 8 files in store/screenshots/es-MX/iphone-6.9/ | 7 files (09-15) |
| fi | fi | store/metadata/fi/ | 8 files in store/screenshots/fi/iphone-6.9/ | none |
| fr-CA | fr-CA | store/metadata/fr-CA/ | 8 files in store/screenshots/fr-CA/iphone-6.9/ | none |
| fr-FR | fr | store/metadata/fr-FR/ | 8 files in store/screenshots/fr-FR/iphone-6.9/ | 7 files (09-15) |
| he | he | store/metadata/he/ | 8 files in store/screenshots/he/iphone-6.9/ | none |
| hi | hi | store/metadata/hi/ | 8 files in store/screenshots/hi/iphone-6.9/ | none |
| hr | hr | store/metadata/hr/ | 8 files in store/screenshots/hr/iphone-6.9/ | none |
| hu | hu | store/metadata/hu/ | 8 files in store/screenshots/hu/iphone-6.9/ | none |
| id | id | store/metadata/id/ | 8 files in store/screenshots/id/iphone-6.9/ | none |
| it | it | store/metadata/it/ | 8 files in store/screenshots/it/iphone-6.9/ | 7 files (09-15) |
| ja | ja | store/metadata/ja/ | 8 files in store/screenshots/ja/iphone-6.9/ | 7 files (09-15) |
| ko | ko | store/metadata/ko/ | 8 files in store/screenshots/ko/iphone-6.9/ | 7 files (09-15) |
| ms | ms | store/metadata/ms/ | 8 files in store/screenshots/ms/iphone-6.9/ | none |
| nl-NL | nl | store/metadata/nl-NL/ | 8 files in store/screenshots/nl-NL/iphone-6.9/ | none |
| no | nb | store/metadata/no/ | 8 files in store/screenshots/no/iphone-6.9/ | none |
| pl | pl | store/metadata/pl/ | 8 files in store/screenshots/pl/iphone-6.9/ | none |
| pt-BR | pt-BR | store/metadata/pt-BR/ | 8 files in store/screenshots/pt-BR/iphone-6.9/ | 7 files (09-15) |
| pt-PT | pt-PT | store/metadata/pt-PT/ | 8 files in store/screenshots/pt-PT/iphone-6.9/ | none |
| ro | ro | store/metadata/ro/ | 8 files in store/screenshots/ro/iphone-6.9/ | none |
| ru | ru | store/metadata/ru/ | 8 files in store/screenshots/ru/iphone-6.9/ | 7 files (09-15) |
| sk | sk | store/metadata/sk/ | 8 files in store/screenshots/sk/iphone-6.9/ | none |
| sv | sv | store/metadata/sv/ | 8 files in store/screenshots/sv/iphone-6.9/ | none |
| th | th | store/metadata/th/ | 8 files in store/screenshots/th/iphone-6.9/ | none |
| tr | tr | store/metadata/tr/ | 8 files in store/screenshots/tr/iphone-6.9/ | none |
| uk | uk | store/metadata/uk/ | 8 files in store/screenshots/uk/iphone-6.9/ | none |
| vi | vi | store/metadata/vi/ | 8 files in store/screenshots/vi/iphone-6.9/ | none |
| zh-Hans | zh-Hans | store/metadata/zh-Hans/ | 8 files in store/screenshots/zh-Hans/iphone-6.9/ | 7 files (09-15) |
| zh-Hant | zh-Hant | store/metadata/zh-Hant/ | 8 files in store/screenshots/zh-Hant/iphone-6.9/ | none |

Locales with 13 files also have extra slots 08-13; those are **only** used by custom product pages (section 5), never on the default page.

## 4. Default product page, per localization

Repeat for each row of the table in section 3, primary language (en-US) first.

1. ASC > **Apps** > calcCalc > **App Store** tab (left sidebar, under "iOS App") > click the version (for example **1.0 Prepare for Submission**).
2. **Add the localization first** (skip for the primary language, which already exists): at the top-left of the version page open the **language dropdown** (shows the current language) > **Add Language** > pick the language (for example "German") > confirm. Do this **before** touching screenshots; screenshots for a language that was not added cannot be attached.
3. In that localization paste the metadata from `store/metadata/<asc-locale>/`:
   - **Promotional Text** <- `promotional_text.txt`
   - **Description** <- `description.txt`
   - **Keywords** <- `keywords.txt`
   - Name and Subtitle live under **App Information > Localizable Information** (use that page's language dropdown): `name.txt`, `subtitle.txt`.
   - Paste the file contents exactly, no edits, no trailing blank line. Do **not** fill Support URL, Marketing URL, Copyright, review contact: those are the owner's (STOP and ask if empty and required).
4. Scroll to **Previews and Screenshots**. Choose the **iPhone** tab. If ASC shows several size tabs/dropdown entries, pick the one for the **6.9-inch / "Dynamic Island (large)"** display (ASC may label it 6.9" or 6.7"; the accepted pixel size is 1320 x 2868). Do not add the other sizes.
5. Drag the 7 files from `store/screenshots/<asc-locale>/iphone-6.9/` into the drop area **in the order of section 2**. After dropping, check the thumbnails read left to right 01..07; drag thumbnails to reorder if needed. If ASC uploads them in a different order, fix the order by dragging.
6. Click **Save** (top right). Wait for every thumbnail to finish processing.
7. Verify (section 6). Then move to the next row.

If a localization already contains screenshots, STOP and ask the owner whether to replace them. Do not delete without an answer.

## 5. Custom product pages (CPPs)

Do this only when the owner says the app is live or in pre-order (ASC requires that: "Ready for Distribution" in at least one region). Otherwise STOP; this is optional and not a launch blocker.

Each page is defined by `store/cpp/<id>.json`:

| file | Reference Name | Deep link | Screenshots, in this order |
|---|---|---|---|
| cooking.json | Cooking scaler | calccalc://cooking | 05-cooking-scale, 09-cooking-cups-grams, 01-fractions-exact, 08-private-offline |
| diy-build.json | DIY inch fractions | calccalc://build | 06-diy-inch-fractions, 10-diy-round-1-16, 01-fractions-exact, 08-private-offline |
| lab.json | Maths lab (Pro) | calccalc://lab | 04-calculus-steps, 14-lab-primes-digits, 15-lab-matrices, 08-private-offline |
| money-split.json | Tip, split and discount | calccalc://money | 07-money-tip-split, 13-money-discount, 01-fractions-exact, 08-private-offline |
| school-fractions.json | School fractions with steps | calccalc://school | 11-school-steps, 12-school-common-denominator, 01-fractions-exact, 08-private-offline |

(The JSON is authoritative; if it differs from this table, follow the JSON and tell the owner.)

For each page:

1. ASC > calcCalc > **App Store** tab > **Custom Product Pages** (left sidebar) > **Create Custom Product Page**.
2. **Reference Name** = `reference_name` from the JSON (internal name, not shown to users).
3. Choose the localizations to customise. Start with en-US. The JSON has `promotional_text` for en-US, en-GB, de-DE, fr-FR, es-ES, es-MX, pt-BR, it, ja, ko, zh-Hans, ru. Those 12 are exactly the locales that have all 13 slots, so every CPP localization has its images.
4. In each CPP localization set **Promotional Text** = `promotional_text[<locale>]` from the JSON (exact text).
5. **Screenshots**: iPhone > 6.9-inch size > upload the slots listed in the JSON `screenshots` array **in that order**, from `store/screenshots/<asc-locale>/iphone-6.9/`. A CPP page for a locale uses that locale's own files.
6. **Deep link** (needs iOS 18+): paste the `deep_link` from the JSON, for example `calccalc://cooking`. Do not change it. STOP if ASC rejects the scheme and ask the owner (Apple prefers universal links; this app has none configured).
7. Keywords tab: assign keywords only if the owner asks. If asked, use `organic_keywords_en-US` from the JSON for en-US, and words from that locale's `store/metadata/<locale>/keywords.txt` otherwise; each keyword may belong to one page only.
8. **Save.** Do **not** click Add for Review / Submit. Report the page and tell the owner it still needs review submission. Do not invent or copy a page URL; the URL (`?ppid=...`) appears in ASC after creation, and only the owner should publish it.

## 5b. Subscription review screenshot (NOT in this pack)

ASC requires a screenshot of the paywall for each auto-renewable subscription (**Monetization > Subscriptions > calcCalc Pro > each subscription > Review Information > Screenshot**). This repo does **not** contain a store-sized paywall image: the paywall's prices come from the store, which a web render cannot show truthfully. The owner must take it from a real TestFlight/simulator build (1320 x 2868 or what ASC asks), showing the real price. STOP here and tell the owner. Do not use `docs/screens/web-paywall.png`: it is a 440 x 956 web render with placeholder content.

## 6. Verification (do for every localization you touched)

- [ ] Count: the iPhone 6.9" set shows exactly **7** screenshots (default page) or exactly **4** (each CPP localization).
- [ ] Order: thumbnails are 01, 02, 03, 04, 05, 06, 07 left to right (CPP: the JSON order).
- [ ] Dimensions: ASC shows no red "dimensions wrong" badge; hover or open a thumbnail if unsure. Files are 1320 x 2868.
- [ ] No alpha: ASC accepted them without a transparency error (the files have none; `node scripts/check-store-shots.mjs` proves it locally).
- [ ] The language of the on-image caption matches the localization (open one thumbnail to look).
- [ ] The Pro slot (06) caption band shows a "calcCalc Pro" pill: that is intentional (Guideline 2.3.2).
- [ ] Re-run `node scripts/check-store-shots.mjs` if you touched files locally; it must say OK.

Report to the owner: a table of localization, files uploaded, any STOP you hit.

## 7. What NOT to do

- Do not submit anything for review; do not press Add for Review, Submit for Review or Release.
- Do not change pricing, availability, subscriptions, App Privacy, age rating, the build, version number or "What's New".
- Do not add languages that are not in the section 3 table; do not add bg or en-IN (not ASC languages).
- Do not invent URLs, IDs, support or privacy links, or review contacts.
- Do not edit, resize, convert or re-compress the PNGs. Do not upload iPad, 6.3-inch or other sizes.
- Do not replace existing screenshots or delete a localization without the owner's yes.
- Do not paste secrets or ask for them.

## 8. Common errors and fixes

| symptom in ASC | cause | fix |
|---|---|---|
| "The dimensions of one or more screenshots are wrong" | wrong display size tab selected | select the 6.9" (Dynamic Island large) iPhone tab; the pixel size is 1320 x 2868 |
| "Screenshots cannot contain an alpha channel" | not our files (they are RGB) | you uploaded a different file; use only the PNGs from `store/screenshots/<locale>/iphone-6.9/` |
| Order is wrong after drop | ASC sorts by upload completion | drag the thumbnails into the section 2 order and Save |
| Language not in the dropdown | not added yet | Add Language first (step 4.2); check the locale is in the section 3 table |
| Upload stalls or thumbnail spins | network | wait 1 minute, reload, re-check which files landed; re-upload only the missing ones |
| "Add Language" offers no Bulgarian or Indian English | they are not ASC languages | skip them (expected) |
| Custom Product Pages is greyed out or missing | the app is not yet Ready for Distribution | STOP, tell the owner |
| ASC asks for Support URL, copyright, contact | owner-only fields | STOP and ask the owner for the values |
| Page layout differs from this runbook | Apple renamed or moved something | STOP, quote the on-screen text, ask |

## 9. Locales without an in-app translation

Languages with no in-app translation are not uploaded. App Store Connect then shows the **primary language** (en-US) screenshots and text on those storefronts, which is the intended behaviour; users who install the app also get an English interface there. Do not copy English images into other localizations.

Regenerating files (not needed for upload): see `store/screenshots/README.md`.
