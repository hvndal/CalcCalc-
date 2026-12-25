# Upload the header and search results images

For the agent uploading them. 32 languages, one pair each, in `store/creative/<App Store locale>/`
(the folder name is the App Store Connect locale code).

| file | where it goes | size | art safe area |
|---|---|---|---|
| `header-21x9.png` | product page header | 3840 x 1646, PNG | 1646 x 661 at (1097, 493) |
| `search-3x2.jpg` | search results | 3840 x 2560, JPEG | up to 2168 x 1030 at (836, 765) |

`store/creative/art/` holds the source layers for the renderer. Do not upload it.

Specs: https://developer.apple.com/help/app-store-connect/reference/app-information/creative-assets-specifications/

## Rules
- App `tech.mander.calccalc`, iOS version 1.0. Do not submit for review, and do not change prices, the build or anything else.
- Upload each locale's own pair. Do not put English on a language that has its own folder.
- These appear on iOS 27 and later only. Screenshots still cover older versions.

## By hand in App Store Connect
1. Open the app, then **Asset Library**, and upload the images (help page:
   https://developer.apple.com/help/app-store-connect/manage-app-information/manage-your-app-store-assets).
2. On the version page, pick a language, set `header-21x9.png` as the product page header and `search-3x2.jpg`
   as the search results asset. Repeat per language. The menu labels were not checked in the live UI.
3. Use App Store Connect's preview to check that the "calcCalc Pro" block is not cut off, then stop and report.

## Or with fastlane
`fastlane deliver` has a `creative_assets` option (https://docs.fastlane.tools/actions/deliver/); use a current
fastlane. Each entry is `{locale, path, placement_type, placement_group}` with `placement_type`
`PRODUCT_PAGE_HEADER_ASSET` or `APP_STORE_SEARCH_RESULTS_ASSET`. Read the placement group ids from Apple's
catalog as that page shows. Set `skip_screenshots: true`, `skip_metadata: true`, `skip_binary_upload: true`,
`submit_for_review: false`. The key comes from `scripts/asc-api-key.py`, as in
`.github/workflows/store-screenshots.yml`. This route has not been run for this app.

## To re-render
`node scripts/make-creative-assets.mjs` (needs Playwright and Python with Pillow).

## Before it goes live
The people illustrations are ElevenLabs image generations (see `store/screenshots-art/README.md`). Check that
the plan's licence covers store use. Tool names are the app's own translations and the "+ many more" tag is
machine-written; neither was reviewed by native speakers.
