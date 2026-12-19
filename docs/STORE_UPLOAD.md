# CalcCalc: App Store Connect upload guide

Companion to `store/` (metadata, custom product pages, screenshot plan) and `scripts/check-store-metadata.mjs`.
All `<PLACEHOLDER>` tokens are values only the owner can supply; nothing here is a real ID, URL or key.

Fetch date for every source below: **2026-12-07** (the date this guide was written). Apple changes these pages; re-check anything marked "re-verify" before relying on it.

---

## 1. Verified facts and sources

### 1.1 Screenshots (iPhone only; `app.json` has `supportsTablet: false`, so no iPad set)

Source: https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications

- Required: "At least one screenshot for iPhone with **Dynamic Island (medium display)**" (1206 x 2622 or 1179 x 2556 portrait).
- **Face ID (large display)** (1284 x 2778 or 1242 x 2688) is required only if **Dynamic Island (large display)** screenshots are not provided. Dynamic Island (large): 1320 x 2868, 1290 x 2796 or 1260 x 2736.
- 1 to 10 screenshots per size; `.jpeg`, `.jpg`, `.png`; **no alpha channel or transparency**.
- "If your app's user interface is consistent across multiple device sizes and localizations, you only need to provide screenshots for the highest required resolution. App Store Connect automatically scales them down."
- Upcoming: "iPhone Duo" sizes (1398 x 2034 outer, 2007 x 2853 inner) become required for apps using the iOS 27.1 SDK or later, starting April 2027.
- Older display categories (Face ID medium, Home Button large/medium/4"/3.5") exist as optional/fallback sizes.
- The page does **not** use the labels "6.9-inch" or "6.5-inch"; it names categories by notch/Dynamic Island and "large/medium". Those inch labels are not on Apple's current page.
- iPad (not used here): at least one 13-inch screenshot (2064 x 2752 or 2048 x 2732) is required only if the app runs on iPad.

### 1.2 App previews

Source: https://developer.apple.com/help/app-store-connect/reference/app-information/app-preview-specifications

Up to 3 per device size and language; 15 to 30 seconds; max 500 MB; max 30 fps; H.264 (`.mov`, `.m4v`, `.mp4`, 10-12 Mbps, stereo AAC 256 kbps) or ProRes 422 HQ; portrait or landscape on iOS; processing can take up to 24 hours. Accepted iPhone resolutions: **886 x 1920** portrait (1920 x 886 landscape) for 6.9"/6.7"/6.1"/5.8" displays; 1080 x 1920 for 5.5"; 750 x 1334 for 4.7"; 3.5" not supported. Upload at the accepted resolution, not the device resolution. No previews are planned for v1.

### 1.3 Field limits

Sources: https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information and https://developer.apple.com/help/app-store-connect/reference/app-information/app-information

| field | limit | stated by Apple? |
|---|---|---|
| Name | 2-30 characters | yes (App Information page) |
| Subtitle | 30 characters | yes (App Information page) |
| Promotional Text | 170 characters | yes |
| Description | 4000 characters, plain text, no HTML | yes |
| Keywords | 100 **bytes**; each keyword longer than two characters; "Your app is searchable by app name and company name, so you shouldn't duplicate these values in the keyword list. Names of other apps or companies aren't allowed." | yes |
| What's New | 4000 characters; not available for an app's first version | yes |
| Support URL | must include the protocol and lead to real contact information | yes |
| Marketing URL | full URL including protocol | yes |
| Privacy Policy URL | required for iOS apps; no length stated | yes (required); length from the EAS schema: 255 |
| Copyright | format "2026 Your Name"; the (c) sign is added automatically | yes |

**Not stated on Apple's pages (conventions, enforced by our checker but not "Apple rules")**: comma separator with no spaces after commas; no duplicate keywords; do not repeat category names; no "free"; keywords are not matched against the subtitle by Apple's text, but the name/subtitle/keyword fields are all indexed so repeating a word wastes bytes. Guideline 2.3.7 (https://developer.apple.com/app-store/review/guidelines/) does forbid prices and trademarked terms or popular app names in metadata and says "App names must be limited to 30 characters"; it also says metadata "should not include prices, terms, or descriptions that are not specific to the metadata type".

### 1.4 Locales

Source: https://developer.apple.com/documentation/appstoreconnectapi/managing-metadata-in-your-app-by-using-locale-shortcodes.md ("The App Store is available in 175 regions and 50 languages"). Also https://developer.apple.com/help/app-store-connect/reference/app-information/app-store-localizations (lists the same 50 language names).

**All 50 shortcodes**: ar-SA, bn-BD, ca, zh-Hans, zh-Hant, hr, cs, da, nl-NL, en-AU, en-CA, en-GB, en-US, fi, fr-FR, fr-CA, de-DE, el, gu-IN, he, hi, hu, id, it, ja, kn-IN, ko, ms, ml-IN, mr-IN, no, or-IN, pl, pt-BR, pt-PT, pa-IN, ro, ru, sk, sl-SI, es-MX, es-ES, sv, ta-IN, te-IN, th, tr, uk, ur-PK, vi.

The assumed 38-locale list was checked: **all 38 are valid shortcodes** (including `ar-SA`, `ca`, `nl-NL`, `no`, `ms`, `he`, `zh-Hans`, `zh-Hant`). It is **incomplete**: Apple has 12 more, which this pack also covers: `pl` (Polish), `sl-SI` (Slovenian), `bn-BD` (Bengali), `gu-IN`, `kn-IN`, `ml-IN`, `mr-IN`, `or-IN` (Oriya, Apple's label for Odia), `pa-IN`, `ta-IN`, `te-IN`, `ur-PK`. There is no `bg` and no `en-IN` in Apple's list: Bulgarian is not an App Store Connect language, and Indian English is not a separate locale (use `en-GB` or `en-US`). The localizations page spells Slovenian as "Slovenia" and Bengali as "Bangla"; the shortcode table says "Slovenian" and "Bengali" and is the one used.

### 1.5 Custom Product Pages

Sources: https://developer.apple.com/app-store/custom-product-pages/ , https://developer.apple.com/help/app-store-connect/create-custom-product-pages/configure-multiple-product-page-versions , https://developer.apple.com/tutorials/data/documentation/appstoreconnectapi/post-v1-appcustomproductpages.md

- **Up to 70 custom product pages per app.** (Apple's older Tech Talk said 35; that is the old count, not a name limit.)
- Can differ from the default page: **screenshots, app previews, promotional text** (the page-versions help page also lists **keywords**, assigned per localization). **Not** the name, subtitle, icon or description.
- Localizable; each page has its own URL (`...?ppid=<id>`, generated on Create).
- **Name limit: not stated by Apple.** The help page only says you enter a "reference name" to identify the page in App Analytics; the API example shows `name` with no stated maximum. Our checker keeps `reference_name` <= 35 characters as a safe working limit. **Unverified.**
- **Deep link (optional)**: sends users on **iOS 18 / iPadOS 18 or later** to specific in-app content when they tap Open. Universal link (recommended) or custom URL scheme. No URL shorteners/redirects. **The deep link must be approved**, so submit the page for review after adding it. Test it (for example paste it into Notes and tap).
- **Visibility**: pages must be approved by App Review. Users see a page only via its link, an ad, or (if you assign keywords and Publish) organic search. Keywords come from your **latest approved app version, per localization**, each keyword combination unique to one page. Keyword assignment only takes effect after the page is approved and visible.
- **Apple Search Ads / Apple Ads**: ads can lead to a specific page; you can create search-results ad variations per page and add a deep link to the page used by an ad. Organic keywords (above) and ad targeting are **independent**: the ads side is configured in Apple Ads (https://ads.apple.com), not in App Store Connect.
- Eligibility: app must be Ready for Distribution in at least one region (or pre-order). Pages are available on iOS 15+; **metadata can be submitted independently of an app update**.
- Analytics (impressions, downloads, conversion) appear per page after at least 5 first-time downloads.
- Roles: Account Holder, Admin, App Manager or Marketing.

### 1.6 EAS Metadata

Sources: https://docs.expo.dev/eas/metadata/ and https://docs.expo.dev/eas/metadata/schema/ and the machine schema https://raw.githubusercontent.com/expo/eas-cli/main/packages/eas-cli/schema/metadata-0.json

- `eas metadata:push` sends `store.config.json` to App Store Connect; `eas metadata:pull` writes the dashboard values back (run it after manual edits or the next push may overwrite them). The page says the tool is **in beta**; "not all App Store features are implemented". Screenshots upload is explicitly **not supported**.
- Per-locale `info`: `title` (2-30), `subtitle` (30), `description` (10-4000), `keywords` (an **array** of strings, unique; the CLI joins them), `releaseNotes` (<= 4000), `promoText` (<= 170), `marketingUrl`, `supportUrl`, `privacyPolicyUrl`, `privacyChoicesUrl`.
- Also: `copyright`, `version`, `categories` (1-2, e.g. `UTILITIES`, `EDUCATION`), `advisory` (age-rating questionnaire answers), `release` (`automaticRelease`, `phasedRelease`), `review` (contact first/last name, email, phone, demo account, notes).
- **Not in the schema**: screenshots, app previews, custom product pages, in-app purchases / subscriptions, subscription localizations and review screenshots, App Privacy answers (the data-collection questionnaire), pricing and availability, Small Business Program, EULA text, TestFlight.
- **Locale keys**: the schema's `info` accepts a fixed list of **39** locale keys: ar-SA, ca, zh-Hans, zh-Hant, hr, cs, da, nl-NL, en-AU, en-CA, en-GB, en-US, fi, fr-FR, fr-CA, de-DE, el, he, hi, hu, id, it, ja, ko, ms, no, pl, pt-BR, pt-PT, ro, ru, sk, es-MX, es-ES, sv, th, tr, uk, vi. **The other 11 Apple locales (`sl-SI`, `bn-BD`, `gu-IN`, `kn-IN`, `ml-IN`, `mr-IN`, `or-IN`, `pa-IN`, `ta-IN`, `te-IN`, `ur-PK`) are not in the EAS schema and must be entered by hand in App Store Connect.** The schema reflects eas-cli `main` on the fetch date; the version installed on your machine may differ (`eas metadata:lint` is not confirmed by the docs page; the EAS docs page did not mention it).
- Whether the app record must exist first: the docs page does not say; in practice the app and a version in "Prepare for Submission" must already exist in App Store Connect (create it by hand once; `eas submit` can also create the record on first upload). **Unverified.**
- This repo has no `store.config.json`. If you want EAS Metadata, a small script can generate it from `store/metadata/<locale>/*.txt` (keywords split on commas into the array). That is not written yet.

### 1.7 Other facts

- **Small Business Program** (https://developer.apple.com/app-store/small-business-program/): 15% commission on paid apps and in-app purchases for developers with up to USD 1M proceeds in the prior calendar year (and under 1M in the current year); 10% for subscriptions after their first year is listed on that page for some conditions (read the page; the wording there is the contract). Account Holder must accept the latest Paid Apps agreement and list any associated developer accounts; reduced commission starts 15 days after the end of the fiscal month in which enrolment is approved. **Enrol before the first paid sale** (enrolment is not automatic).
- **Age rating** (https://developer.apple.com/help/app-store-connect/manage-app-information/set-an-app-age-rating and https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions): values are **4+, 9+, 13+, 16+, 18+** (plus Unrated, which can't be published). The questionnaire has in-app controls, capabilities (unrestricted web access, user-generated content, messaging, advertising, ...), mature themes, medical/wellness, sexuality, violence, chance-based activities (gambling, loot boxes). A calculator with none of these should come out at **4+** (the page: in-app purchases alone do not change the rating; Apple computes the final value in the questionnaire, confirm there). Answer "None" everywhere and "No" to web access, UGC, messaging, advertising. Do not tick "Made for Kids".
- **Guideline 3.1.2** (https://developer.apple.com/app-store/review/guidelines/): subscriptions must provide ongoing value, last at least 7 days, be available on all the user's devices; before asking to subscribe clearly describe what the user gets for the price. Guideline **5.1.1(i)**: a privacy policy link in the App Store Connect metadata field **and** in the app. Guideline **2.3.3**: screenshots show the app in use. Guideline **2.3.2**: descriptions, screenshots and previews must say whether featured items or subscriptions require additional purchases.
- **Terms of Use link** (subscriptions): the fetched summary of the guidelines did not quote a Terms-of-Use placement rule, and the subscriptions pages I could read did not either, so the exact wording is **unverified**. Apple's long-standing App Review practice (and the Schedule 2 requirement named in 3.1.2(c)) is a functional link to the Terms of Use (EULA) in the app **and** in the App Store metadata, either in the description or in the EULA field. This pack satisfies it both ways: every `description.txt` contains the Apple standard EULA URL (https://www.apple.com/legal/internet-services/itunes/dev/stdeula/ , confirmed to be the "Licensed Application End User License Agreement" on the fetch date), and the paywall links `TERMS_URL`. If you instead use a **custom EULA**, replace that URL in all 50 descriptions and paste the custom text in App Information > License Agreement; the checker then needs its `EULA` constant changed.
- **Subscription field limits** (display name, description, group name): the Apple pages I could read did not state numbers. From memory, a display name is 30 characters and a description 45; **unverified, re-check in App Store Connect when you type them** (the form enforces them). Apple's page says group and subscription display names must not contain control characters, markup, "emoticons, diacritics, or other special Unicode characters": use plain ASCII display names (`calcCalc Pro`, `calcCalc Pro Monthly`, `calcCalc Pro Yearly`) in every locale. Review-screenshot pixel size for a subscription: **unverified**; a 1320 x 2868 iPhone screenshot of the paywall is what to try.

### 1.8 Facts that differ from the original assumptions

1. Locales: 38 -> **50** valid; Polish, Slovenian and ten South Asian locales were missing; no `bg`, no `en-IN`.
2. EAS Metadata accepts only **39** of the 50 locales and cannot push screenshots, custom product pages, subscriptions or App Privacy.
3. Screenshots: not "6.9" and 6.5" mandatory". Apple's current page requires **Dynamic Island (medium)** (1206 x 2622 / 1179 x 2556) and Face ID (large) only when the Dynamic Island (large) set is missing. The inch names are not used by the page. New iPhone Duo sizes become mandatory from April 2027 for iOS 27.1 SDK apps.
4. Custom Product Pages: limit is **70**, not 35. Name limit is not stated. Pages may also differ in **keywords**, not just promo text/screenshots/previews. Deep links need iOS 18+ and approval.
5. App Preview: 15-30 s, up to 3 per size/language, accepted iPhone size is 886 x 1920 (portrait).
6. Keyword formatting rules (commas, no spaces, no "free") are conventions, not printed on Apple's field page.
7. Age rating scale now includes 13+, 16+, 18+ (no 12+ / 17+).

### 1.9 Could not verify

- Name limit for a custom product page (kept <= 35 as a working limit).
- Subscription display-name / description / group-name character limits and the subscription review-screenshot size.
- Exact Terms-of-Use placement wording in Guideline 3.1.2 (the fetched text was an excerpt).
- RevenueCat's own guidance for App Privacy answers (their docs URL returned 404). See section 5.
- Whether an app record must exist before `eas metadata:push` works; whether `eas metadata:lint` exists in your installed version.
- Real search volume or ranking for any keyword (no tool available). What we do have: the App Store's own search suggestions, per country, from `python3 scripts/store-search-hints.py <storefront> <term>...`. A suggestion proves people type that phrase; the order is Apple's and is not a volume figure. Subtitles and keywords were rewritten from these on 2026-12-11 (see docs/STATUS.md).
- Whether the app's six feature screens are complete in the build you submit (they appear uncommitted in the working tree at the time of writing).

---

## 2. What the owner must do themselves (honest checklist)

Nothing in this repo can do these for you.

- [ ] **Apple Developer Program** membership (paid), as an individual or organisation. The **Account Holder** accepts the Paid Apps agreement and sets up banking and tax. Needed before any in-app purchase can be sold.
- [ ] **Bundle ID**: replace `com.example.calccalc` in `app.json` (`ios.bundleIdentifier`) with `<BUNDLE_ID>` (for example `com.<yourdomain>.calccalc`), register it in Certificates, Identifiers & Profiles, create the App Store Connect app record with the same ID. The `check-release` script refuses placeholders.
- [ ] **App Store Connect app record**: name `calcCalc: Fraction Calculator` (check it is available; names are unique across the store), primary language, SKU `<SKU>`.
- [ ] **RevenueCat**: create the project, add the iOS app, App Store Connect API key/In-App Purchase key, products and an offering; put the public SDK key in EAS secrets as `<REVENUECAT_IOS_PUBLIC_KEY>` (never commit it). Entitlement id `pro`; products per `docs/ARCHITECTURE.md`: `calccalc.pro.monthly`, `calccalc.pro.yearly`, `calccalc.pro.lifetime` (placeholders until created). Attach the lifetime product to entitlement `pro` and to the current offering's `lifetime` package: `src/entitlements/purchases.ts` reads `cur.lifetime`, so without it the paywall never shows the one-time option.
- [ ] **Host three public pages**: Terms of Use (only if using a custom EULA), **Privacy Policy** (required, `EXPO_PUBLIC_PRIVACY_URL`), **Support** with a real contact (`EXPO_PUBLIC_SUPPORT_URL`). `src/config.ts` currently points at `https://example.com/calccalc/...` placeholders; do not submit with them. The privacy policy must be true: it must mention RevenueCat processing anonymous purchase data. Do not claim "no data collected".
- [ ] **Support email** and (optional) Marketing URL.
- [ ] **EAS**: `eas init`, an Expo account, build profiles, an App Store Connect API key for `eas submit` (this repo has not run `eas init`; `docs/STATUS.md` says not to without a go-ahead).
- [ ] **Small Business Program** enrolment (Account Holder; section 1.7).
- [ ] **Copyright holder name** for the Copyright field: `<COPYRIGHT_HOLDER>`.
- [ ] **Native-speaker review** of every locale you actually ship (`store/metadata/README.md`: 46 of 50 are machine-translated and unreviewed).
- [ ] Real **screenshots** from the other step, rendered from a build that contains every feature shown.
- [ ] Decide: free trial or not, final prices including the lifetime price `<PRICE_LIFETIME>` (Lifetime is in: owner decision of 2026-12-11 in `docs/STATUS.md`; `docs/ARCHITECTURE.md` section 15 is still open on prices and trial). The store text contains **no prices and no trial wording**, so nothing there depends on the decision; the paywall and the subscription records must match each other.

---

## 3. Step-by-step: where every asset goes in App Store Connect

Menu names are as of the fetch date; Apple renames things.

### 3.1 Create the app (once)

Apps > + > New App. Platform iOS; Name (30 max) `<from store/metadata/en-US/name.txt>`; Primary language English (U.S.); Bundle ID `<BUNDLE_ID>`; SKU `<SKU>`; User Access full.

### 3.2 App Information (sidebar General > App Information)

| field | source | notes |
|---|---|---|
| Localizable: Name | `store/metadata/<loc>/name.txt` | per localization; set when you add the localization |
| Localizable: Subtitle | `subtitle.txt` | per localization |
| Privacy Policy URL | `<PRIVACY_POLICY_URL>` (same as `EXPO_PUBLIC_PRIVACY_URL`) | **required** for iOS; localizable |
| Category: Primary | **Utilities** | per `docs/ARCHITECTURE.md` |
| Category: Secondary | **Education** | optional; EAS value `EDUCATION` |
| Content Rights | "Does your app contain, show, or access third-party content?": **No** (assuming the OFL fonts bundled in the app are licensed for embedding; see the pending LICENSES note in `docs/STATUS.md`) | |
| Age Rating | Set Up Age Ratings: answer every question None/No; expect **4+**; do not select Made for Kids | section 1.7 |
| License Agreement (Edit) | leave the **Apple standard EULA** unless you have a custom one | custom EULA: paste text here and update the 50 descriptions |

### 3.3 Pricing and Availability (General > Pricing and Availability)

- Price: the app itself at the free tier (the product is free to download; monetisation is the Pro subscription). Do not write that word in metadata; here it is just the price tier.
- Availability: all countries, or choose. Check that the in-app purchase prices were set for the same territories.
- Small Business Program is **not** set here: it is a separate enrolment (https://developer.apple.com/app-store/small-business-program/ > Enroll). Enrol before the first sale.
- Pre-orders: not used.

### 3.4 Version page (App Store > the version, e.g. 1.0)

Create version `1.0` (matches `app.json` `version`). Each localization is added via the language dropdown at the top-left of the version page (Add Language). **Add a language only if the app ships that translation in this build** (`store/metadata/README.md`).

| field | source | limit |
|---|---|---|
| Screenshots (per localization, per size) | `store/screenshots/<locale>/...` (other step) | `store/screenshots/PLAN.md`: 1320 x 2868 and 1206 x 2622, 1-10 each |
| App Previews | none for v1 | |
| Promotional Text | `promotional_text.txt` | 170; editable at any time without a new review |
| Description | `description.txt` | 4000; contains the Terms of Use link |
| Keywords | `keywords.txt` | 100 bytes |
| Support URL | `<SUPPORT_URL>` | required; real contact |
| Marketing URL | `<MARKETING_URL>` or leave empty | optional |
| Version | 1.0 | |
| Copyright | `2026 <COPYRIGHT_HOLDER>` | |
| What's New | not shown for version 1.0; use `whats_new.txt` for 1.1 | 4000 |
| Build | pick the TestFlight-processed build (section 3.9) | |
| App Review Information | contact name/phone/email `<REVIEW_CONTACT>`; no sign-in needed (no accounts); **Notes**: see below | |
| Version Release | manual / automatic / scheduled (EAS `release.automaticRelease`) | |
| Routing App Coverage, Game Center, iMessage | n/a | |

**Review notes text** (adapt): "calcCalc is an offline calculator toolbox with no accounts. The free tools (calculator, cooking, DIY, money, school) need no sign-in. The Lab, logic, extra colorways and app icons are unlocked by the auto-renewable subscriptions in the 'calcCalc Pro' group, or by the one-time 'calcCalc Pro Lifetime' purchase; please use the sandbox account provided by App Store Connect to purchase. 'Restore purchases' is on the paywall. Deep links calccalc://cooking, calccalc://build, calccalc://money, calccalc://school and calccalc://lab (used by custom product pages) open the matching screen."

### 3.5 App Privacy (sidebar App Privacy)

Required before first submission. Privacy Policy URL is shown here too (same value).

Answers must match `app.json > ios.privacyManifests`:

- **Data collection**: the manifest declares exactly one collected data type: `NSPrivacyCollectedDataTypePurchaseHistory`, **linked: false**, **tracking: false**, purpose **App Functionality** only (purchase data is used to unlock Pro, not for analytics). In App Store Connect: "Yes, we collect data from this app" > select **Purchases > Purchase History** > "Used for App Functionality" > **"Not linked to the user's identity"** > **"Not used for tracking"**.
  - Caution: RevenueCat processes purchase data and assigns an anonymous app user ID, and Apple counts identifiers sent to a third-party SDK. RevenueCat publishes its own App Privacy mapping (their docs; the URL I tried returned 404, so **unverified**): read it and add any extra data types it names (commonly a User ID / device identifier) so the labels match what the SDK actually sends. Never answer "Data Not Collected".
- **Tracking**: "Do you or your third-party partners use data for tracking?": **No**. No App Tracking Transparency prompt exists in the app.
- **Required-reason API codes** (`NSPrivacyAccessedAPITypes` in the manifest: **UserDefaults CA92.1, FileTimestamp C617.1, SystemBootTime 35F9.1, DiskSpace E174.1**) are **not entered in App Store Connect**. They travel inside the binary's `PrivacyInfo.xcprivacy`, which Expo generates from `app.json`; Apple checks them at upload. Do not look for a field for them. The only App Privacy questionnaire answer is the Purchase History declaration above (plus whatever the RevenueCat mapping adds).
- Re-open the answers whenever an SDK is added.

### 3.6 In-App Purchases / Subscriptions (sidebar Monetization > Subscriptions)

1. **Create the subscription group.** Reference name `calcCalc Pro` (internal). Group localization (display name shown in Settings): `calcCalc Pro` for each language you ship; plain ASCII.
2. **Create 2 subscriptions in that group**:

| | Monthly | Yearly |
|---|---|---|
| Reference name (internal) | `Pro Monthly` | `Pro Yearly` |
| Product ID | `calccalc.pro.monthly` (placeholder until you create it; must equal the RevenueCat product) | `calccalc.pro.yearly` |
| Duration | 1 Month | 1 Year |
| Group level (rank) | 2 | 1 (highest; yearly is the "upgrade") |
| Price | `<PRICE_MONTHLY>` (per `docs/ARCHITECTURE.md` draft: USD 3.99; open decision) | `<PRICE_YEARLY>` (draft: USD 24.99; open decision) |
| Availability | all territories you sell the app in | same |
| Family Sharing | optional (ARCHITECTURE suggests on) | same |
| Introductory offer (trial) | only if you decided to ship one; the paywall text must then say it exactly | same |

**Then create the one-time lifetime product** (App Store Connect: Monetization > In-App Purchases > +, type Non-Consumable; **UI path unverified**). It is a non-consumable in-app purchase, not a subscription, so it stays outside the group, has no duration or group rank, and never renews.

| | Lifetime |
|---|---|
| Type | Non-consumable in-app purchase |
| Reference name (internal) | `Pro Lifetime` (suggested) |
| Product ID | `calccalc.pro.lifetime` (from `docs/ARCHITECTURE.md`, placeholder until you create it; must equal the RevenueCat product for the `lifetime` package) |
| Price | `<PRICE_LIFETIME>` (**TODO for the owner:** no price is decided in the repo. `src/entitlements/mock.ts` uses $39.99 and `docs/STATUS.md` calls the mock prices placeholders; `docs/ARCHITECTURE.md` section 15 gives $49.99 only as an example) |
| Availability | same as the subscriptions |

3. **Localizations** for each subscription and the lifetime product (display name + description). Suggested en-US text: display name `calcCalc Pro Monthly` / `calcCalc Pro Yearly` / `calcCalc Pro Lifetime`; description `Colorways, logic, lab and app icons` (35 characters; keep it short, the limit is believed to be 45; **unverified**). The wording follows the paywall's four lines (all colorways, logic, the lab, five app icons). The same description works for the lifetime product. Translate the description per shipped language, ASCII-safe or short, and do not put prices or the word "free" in them. Do not promise features that are not shipped.
4. **Review Information**: upload a **screenshot of the paywall** (one per product: both subscriptions and the lifetime product; the same file is fine) and write Review Notes: where the paywall is reached (Home > the Pro card, or any locked tile) and what the subscriptions and the lifetime product unlock.
5. **Submit with the app**: the first time, the subscriptions and the lifetime product must be attached to the app version (on the version page, "In-App Purchases and Subscriptions" section: add all three) so they are reviewed with it.
6. **Paywall checklist** (also `docs/ARCHITECTURE.md`): billed price largest, billing period, what is unlocked, renewal and cancellation sentence, Restore purchases, **Terms of Use** link, **Privacy Policy** link, shipped features only: check that the four paywall lines (`paywall.f1` to `f4` in `src/i18n/locales/en.json`: all colorways, lab, logic, five more app icons; rendered in the order f1, f3, f2, f4) match the store copy, i.e. every `store/metadata/*/description.txt` names the same four things. `f4` shows only where the native icon module reports support (`canChangeIcon()` in `src/feel/appIcon.ts`), so a device build shows four lines, while the web build and Expo Go show three.

### 3.7 Localization steps

1. Decide the shipped languages: those with in-app translation in the build (`src/i18n/locales/`).
2. Run `node scripts/check-store-metadata.mjs` (must exit 0).
3. Have a native speaker read each shipped locale's six files; fix the `.txt`, rerun the check.
4. App Store Connect > version page > language dropdown > Add Language: pick the locale. Paste name/subtitle in App Information (name and subtitle are edited under App Information > Localizable Information, language dropdown there); paste promo, description, keywords, support URL on the version page; upload that locale's screenshots (or leave it to inherit nothing: a locale with no screenshots of its own shows the primary language's screenshots; **verify in the UI**).
5. The 39 EAS-supported locales can be pushed with EAS Metadata (section 4); the 11 others (`sl-SI`, `bn-BD`, `gu-IN`, `kn-IN`, `ml-IN`, `mr-IN`, `or-IN`, `pa-IN`, `ta-IN`, `te-IN`, `ur-PK`) are manual only.
6. Subscription localizations and the App Privacy Policy URL are separate localizable fields: do them for each shipped language too.

### 3.8 Custom Product Pages (App Store > Custom Product Pages; needs the app Ready for Distribution in at least one region)

Do this **after** the app is live (or pre-order). For each file in `store/cpp/`:

1. Custom Product Pages > Create Custom Product Page > Reference Name = `reference_name` from the JSON (internal; limit unverified, kept <= 35).
2. Pick the localizations to customise (start with en-US; the JSON has promo text for en-US, en-GB, de-DE, fr-FR, es-ES, es-MX, pt-BR, it, ja, ko, zh-Hans, ru).
3. Promotional Text = `promotional_text[locale]`.
4. Screenshots: upload the slot ids from the JSON `screenshots` array, in that order, in the sizes of `store/screenshots/PLAN.md`.
5. **Deep link** (iOS 18+): paste `deep_link` (for example `calccalc://cooking`). It is a custom URL scheme; Apple recommends universal links, which need an associated-domains setup the app does not have. The scheme `calccalc` is in `app.json` (`"scheme": "calccalc"`) and expo-router maps `calccalc://<route>` to `app/<route>.tsx`. The six routes `calculator, cooking, build, money, school, lab` exist in the working tree at the time of writing; the deep link is approved with the page, so confirm each route opens its screen from a cold start in the exact build under review.
6. **Keywords** (organic search): Keywords tab > assign from the version's keyword list, per localization, each unique to one page. The JSON's `organic_keywords_en-US` lists a unique subset of en-US keywords per page (cooking: scaler, converter, kitchen, cup, gram; diy-build: feet, construction; school-fractions: decimal; money-split: percentage, discount, split, bill, tax; lab: prime). For other locales pick words from that locale's `keywords.txt` the same way. Then **Publish**.
7. Save, Add for Review, Submit to App Review. Approval needed before the page is visible.
8. The page URL appears after Create: copy it for ads and links. Analytics (Acquisition tab) fill after 5 first-time downloads.

Apple Ads linkage (configured in https://ads.apple.com, not here): per page `search_ads_theme` in the JSON lists the ad group name and keyword themes. In Apple Ads, create a Search Results campaign, add the ad group, keywords from `themes`, and choose the custom product page as the "ad variation". Do not bid on competitor app names (Guideline 2.3.7 and plain good faith).

The five pages: `cooking`, `diy-build`, `school-fractions`, `money-split`, `lab` (the `lab` page's promo says it needs Pro, per Guideline 2.3.2). The pages are an optimisation to run after launch, not a launch blocker.

### 3.9 TestFlight

1. `eas build -p ios --profile production` (or `preview` for internal), once `eas init` and credentials exist (section 2).
2. `eas submit -p ios` uploads the build to App Store Connect; wait for "Processing" to finish (and for the export-compliance prompt: `app.json` sets `ITSAppUsesNonExemptEncryption: false`).
3. TestFlight tab > the build > Test Information (beta description, feedback email `<REVIEW_CONTACT>`, privacy policy URL).
4. **Internal testing** (up to 100 App Store Connect users with a role): add testers to an internal group; builds are available immediately, no beta review.
5. **External testing**: create an external group, add testers by email or public link, submit the build for **Beta App Review** (first external build only needs review once per version).
6. Test the purchase with a **sandbox tester** (Users and Access > Sandbox) or TestFlight's sandbox purchases: monthly, yearly, switch plans, Restore, cancel; confirm the paywall copy matches the products and that the Lab unlocks and re-locks.
7. Test every deep link on a clean install (cold start) and on iOS 18+.
8. Check airplane mode: calculations work; paywall shows the retry state.

### 3.10 In-App Events

None. Do not create any.

### 3.11 Submit

Version page > Add for Review > Submit to App Review. Before pressing it run the final checks (section 6).

---

## 4. What EAS Metadata can push vs what is manual

| item | EAS Metadata (`eas metadata:push`) | manual in App Store Connect |
|---|---|---|
| Name, subtitle, description, keywords, promo text, release notes, support/marketing/privacy URLs | yes, **39 of 50 locales** (section 1.6) | the other 11 locales; everything if you skip EAS Metadata |
| Copyright, version string, categories, release method (auto/phased), age-rating answers (`advisory`), App Review contact + notes + demo account | yes | optional |
| Screenshots, app previews | **no** | yes (or App Store Connect API) |
| Custom product pages (pages, promo, screenshots, deep link, keywords) | **no** | yes (or App Store Connect API) |
| App Privacy questionnaire | **no** | yes |
| Subscription group, 2 subscriptions, the lifetime product, prices, localizations, review screenshot | **no** | yes (RevenueCat links them by product ID) |
| Pricing and availability, Small Business Program, banking/tax | **no** | yes |
| EULA text | **no** | yes (only if custom) |
| TestFlight setup | **no** | yes (builds come from `eas submit`) |
| Bundle ID, certificates, app record creation | **no** | yes |

Typical split: use EAS for the text of the 39 locales you ship (after review), everything else by hand. The EAS tool is in beta; run `eas metadata:pull` after any manual edit.

---

## 5. Asset index (repo file to ASC field)

- `store/metadata/<locale>/*.txt` -> section 3.2 (name, subtitle), 3.4 (promo, description, keywords, what's new).
- `store/metadata/README.md` -> status of each locale (machine-translated), rules the checker enforces, how to run it.
- `store/cpp/*.json` -> section 3.8.
- `store/screenshots/PLAN.md` -> screenshots (section 3.4) and the paywall review screenshot (section 3.6).
- `scripts/check-store-metadata.mjs` -> run before every upload: `node scripts/check-store-metadata.mjs` (suggested package.json script, to be added by whoever owns `package.json`: `"check-store": "node scripts/check-store-metadata.mjs"`).

---

## 6. Claim to ship-gate table (store text vs the build)

The store text describes what `src/engine` can do. Do not submit until each shipped claim also exists in the UI of the exact build.

| claim in the store text | needs in the build | state at time of writing |
|---|---|---|
| exact fractions + decimals side by side; repeating decimal marked | `/calculator` | screen exists; `docs/STATUS.md` says calculator done |
| cooking: scale, cups/spoons/grams/ml, US/UK/AU/metric cups, 20 ml AU tablespoon | `/cooking` + region profile in `src/engine/units.ts` | cooking screen exists; engine has region profiles; grams-by-ingredient conversion is in the engine (`convertIngredient`); confirm the screen exposes the unit conversions the text lists |
| DIY: add/subtract inch fractions, round to 1/16, inches <-> mm | `/build` | `app/build.tsx` appears in the working tree (uncommitted); engine `length.ts` done |
| Money: tip, split, discounts | `/money` | `app/money.tsx` in working tree; engine `money.ts` done |
| School: step-by-step fractions | `/school` | `app/school.tsx` in working tree; engine `school.ts` done |
| Lab: polynomial derivative/integral, prime factors, digits of pi and square roots, exact matrices | `/lab` | `app/lab.tsx` in working tree; the engine's calculus is **polynomials in x only** (derivative, antiderivative, definite integral, tangent line); matrices are add/multiply/transpose/determinant/inverse/rank; no general calculus |
| no account, no ads, offline | no ad SDK, no sign-in; paywall/restore online | true as designed |
| Pro = logic, lab, extra colorways and app icons; everything else works without it | entitlement gating matches: `pro: true` on `discrete` (logic) and `lab` in `src/modules/registry.ts`; `app/discrete.tsx` keeps its first example readable without Pro (editing lines and the truth table need Pro); `app/lab.tsx` shows its Locked view; the five extra colorways are `pro: true` in `src/design/tokens.ts`; the five Pro app icons are locked in `app/settings.tsx` | `docs/ARCHITECTURE.md` section 2.1 draws a finer free/Pro line (e.g. cooking cups-to-grams by ingredient, stacked discounts, step-by-step working are listed as Pro there); the store text follows the Pro set the paywall lists (`paywall.f1` to `f4`); the earlier brief quoted here named only lab and colorways. **Reconcile before submission**: if any listed tool is Pro-gated, the description (Guideline 2.3.2) must say so |
| paywall lines `f1`..`f4` (`src/i18n/locales/en.json`, rendered by `app/paywall.tsx`) | "all colorways", "lab: calculus, primes, matrices, digits", "logic: check any argument, truth tables", "five more app icons" (f4 only where the phone can change its icon) | rendered in the working tree: all four keys are shown; no line about saved recipes or history exists in the paywall keys |
| any localization | in-app translation for that language | in progress by another step; see `store/metadata/README.md` |

Not claimed anywhere: saved recipes, history/tape, share-as-image, a trial, prices, a language count.

---

## 7. Final pre-submission checklist

- [ ] `node scripts/check-store-metadata.mjs` prints `errors: 0`.
- [ ] Native review done for every shipped non-English locale.
- [ ] `src/config.ts` URLs are real (not `example.com`); `app.json` bundle id is real; `check-release` passes.
- [ ] Screenshots from the final build; both required sizes; no alpha; slot order per `store/screenshots/PLAN.md`.
- [ ] Subscription group + 2 subscriptions + 1 non-consumable lifetime product exist, all three attached to the version, review screenshot + notes added, prices set, Pro purchased once in sandbox (monthly, yearly and lifetime).
- [ ] App Privacy answers saved and match the privacy manifest and RevenueCat's guidance; privacy policy mentions RevenueCat.
- [ ] Age rating computed 4+.
- [ ] Small Business Program enrolment requested.
- [ ] Review notes + deep-link note filled in; no demo account needed.
- [ ] Custom product pages are created **after** release, not before.
