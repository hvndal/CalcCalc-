# CalcCalc — status

> Pictures under `docs/screens/` that older entries mention were removed on 2026-12-25 to tidy the repo. They are in git history (before that date).

Updated on every push. "Done" = exists, checked, pushed.

## Done
- Design system, logo/icons, poster, Figma + Express exports
- Exact engine (bigint rationals): parser, locale number syntax, formatting, units, cooking (64 densities, region cups), inch fractions, money, school steps, lab — 385 tests green, `tsc` clean, lint 0 errors
- Screens: Calculator, Cooking, Build, Money, School, Lab (Pro), Settings (language/region/theme/colourway), onboarding, paywall
- Pro = logic, lab, the five extra colourways and their five app icons (the paywall lists four lines, `paywall.f1` to `f4`); everything else free
- 40 in-app locales (checked by `scripts/check-locales.mjs`), script-aware fonts, RTL, plural data
- Store pack: `store/metadata` (50 App Store Connect locales, `check-store-metadata` passes), 5 custom product pages, `docs/STORE_UPLOAD.md`
- Store screenshots: 338 PNGs (1320×2868, no alpha, 38 locales), `manifest.json`, `store/UPLOAD_RUNBOOK_FOR_LLM.md` for a manual uploader
- `npm run check-release` gate for the placeholders below

## Not done / needs the owner
- **RevenueCat iOS key** is not set (bundle id is now `tech.mander.calccalc`, and terms / privacy / support point at mander.tech). `check-release` fails until you set them (env: `EXPO_PUBLIC_TERMS_URL`, `EXPO_PUBLIC_PRIVACY_URL`, `EXPO_PUBLIC_SUPPORT_URL`, `EXPO_PUBLIC_REVENUECAT_IOS_KEY`; bundle id in `app.json`)
- Apple Developer / App Store Connect record, subscriptions, EAS build: not touched (needs your go-ahead)
- Nothing run on a native device; screenshots are web renders composed into store frames
- Translations (app, store text, captions) are machine-written and unreviewed by native speakers
- Known defects: repeating-decimal bar not shown (calculator shows ≈ approximation); Lab shot has empty space; recipe unit words untranslated in some shots; lab digits keep "." in comma locales (full list: `store/screenshots/QA.md`)
- Subscription field limits and Guideline 3.1.2 Terms placement unverified (see `docs/STORE_UPLOAD.md`)

## Update 2026-12-07 (first launch and answer-based home)

Built and checked on the web build (screenshots `docs/screens/p1b-*.png`, sheet `p1b-sheet.png`):
- First launch: logo (about 3 s, tap to skip), who / age-or-grade / purpose questions, the "numbers are hard for me" switch, and a "your setup" summary. `app/onboarding.tsx`.
- Home: search by task or tool ("what do you want to do?"), up to four tools chosen from the answers, four plain-words task rows when the switch is on, "all tools" to show everything. `app/index.tsx`, `src/features/profile.ts`, `src/modules/tasks.ts`.
- Choosing a task opens its tool with the example filled in (`src/modules/pending.ts`).
- Module registry, tool switcher, "?" sheet, repeating-decimal bar, grams toggle, ratio and step-explain engines (see commit 7b03973).

Not done:
- **The switch promises more than exists.** Today it only changes Home (four rows). Words under keys, steps with reasons, the "why" card, rough answer and copy check are designed (docs/mockups) and their logic is tested, but they are not on any screen.
- Logic (argument checker), Calc 1 to 3, Fractions screen, Homeschool log and PDF, Siri: not built.
- New English strings are not translated: `node scripts/check-locales.mjs` fails for the other 39 languages (they fall back to English). The three old onboarding strings (`onboarding.s1` to `s3`) are now unused.
- Pixel-font digits (2 reads as 8) are still used on the Cooking servings stepper.
- Nothing has run on a device. The logo hold, the keyboard on Home and the switch were only seen in Chromium.
- Settings has a "your setup" section (calm view on or off, change my answers); it was type-checked but not screenshotted.
- Drawings are back: every tool tile, task row and purpose answer has an original line drawing (`src/design/illustrations/tiles.ts`, shown through `src/ui/Art.tsx`). The earlier design board had them; the built app had dropped them. Tool screens themselves (calculator, cooking and so on) still have no drawings.

## Update 2026-12-08 (tool colours, bigger drawings, share with watermark)

Built and checked on the web build (screenshots `docs/screens/p1c-*.png`):
- **A colour per tool** instead of three colours in rotation: calculator pink, cooking peach, build sky, money sage, school butter, lab aqua, and colours reserved for the planned tools. The colour follows the tool everywhere: home tile, task row, the tool's own screen and its share card. Rule and table in `docs/DESIGN.md` section 2a.
- **Paid colourways now change less.** Before, a colourway repainted every card. Now it changes the accent, the calculator's colour and the non-tool surfaces; the other tools keep their own colours. The paywall still says "more colors", which is still true, but the owner should know the effect is smaller.
- **Drawings are bigger on tiles and are now on every tool screen** (beside the title; inside the display on the calculator).
- **Share**: a "share" link under the result on the calculator and on both money panels opens a sheet that shows the picture first, then "share as a picture" (phone only) or "share as text". The picture is always the light look, in the tool's colour, with the CalcCalc mark, name and tagline along the bottom; the text version ends with the same line. The watermark cannot be turned off. `src/ui/ShareCard.tsx`, `src/features/share.ts` (tested), `src/features/capture.native.ts`.
- The Cooking servings numbers are now in the typewriter face (the pixel 2 read as 8).
- **Long answers are no longer cut off on the calculator.** Before, `123456789×98765` lost its first digit off the left edge of the display. Now the digits shrink to fit (`src/ui/fitExact.ts`, tested) and, past the smallest size, the answer scrolls sideways starting from its first digit. The share card sizes its answer the same way.
- The watermark name on the share card is the logo artwork (`assets/brand/wordmark-name.png`, cut from `wordmark.png`), not live text: at that size the pixel "c" closed up and the name read as "oalcOalc".

Not done / not proven:
- **Making the picture and opening the share sheet have not been run.** They need a phone build (`react-native-view-shot` and `expo-sharing` are native). In the browser only the sheet, the card and the text path were seen; the browser has no "share as a picture" button at all.
- The JavaScript for the phone (`npx expo export -p ios`) bundles with the share code in it, so the two native packages resolve. That is the only check the picture path has had.
- Share is on the calculator and money only. Cooking, build, school and lab do not have it yet; they can reuse the same card.
- The picture is not saved to the photo library by the app; the person does that from the iOS share sheet ("Save Image"), so no photo permission is asked for.
- The seven new share strings and `calc.answer` are English only (the other 39 languages fall back).
- In the paid "blueprint" colourway the calculator turns periwinkle, next to the sky-blue build tile. They are different colours but close cousins (`docs/screens/p1c-home-blueprint-colorway.png`).
- The "visuals are the reason to stay" goal is only partly met by colour and drawings. The stronger visuals are the picture views designed in `docs/mockups` (fraction bars, number line, place-value colours); none of those is on a screen yet.

## Update 2026-12-08, later (spaces, calm layer on the calculator, logic)

Built and checked on the web build (boards `docs/screens/p2-board-*.png`):

**Two spaces and a calm layer**
- Home has a two-way switch, **everyday | study**, and a separate **calm** toggle. Calm is a layer over either space, not a third choice (someone can need calm and study logic at once).
- Everyday: four big colour tiles. Study: a numbered course list with each course's symbols. Calm: four plain-words task rows for the space in use, a larger search box, no Pro card.
- The first-launch answers choose which space Home opens on; switching on Home is remembered. `src/features/profile.ts` (`spaceOf`, `homeTools`), `src/features/mode.ts`.

**The calculator now differs by mode, and shows its work**
- Everyone: a "steps" link opens the working, from the same engine that gives the answer (`src/modules/steps/Steps.tsx`). The tile's "shows its work" is now true.
- Study: the working is written into the display as you type, each line with its rule named.
- Calm: a word under each operator key, a rough answer beside the exact one, steps one at a time on tap with the reason in plain words, an unfinished line described instead of shown in the error colour, and a long-press "why is this here?" card that opens with a real situation and says the method need not be remembered.
- Calm only adds to a key (a word, a long press). No key moves, goes away or changes what it does. A test checks the engine imports nothing outside itself, so no mode can change an answer.

**Logic (the first new tool)**
- `app/discrete.tsx`, engine `src/engine/logic.ts` (28 tests). Check an argument: name your letters, write the starting lines and the last line, see "it follows" or "it does not follow" at the top, the rule or the slip named and explained every time, the case that breaks it in your own sentences, and the truth table with the rows that matter lit. Truth table tab: always / never / sometimes true.
- Named: modus ponens, modus tollens, hypothetical syllogism, disjunctive syllogism, contraposition; slips: affirming the consequent, denying the antecedent. Anything else is still judged, by trying every case, just without a name.
- JetBrains Mono Bold is bundled for ¬ ∧ ∨ → ↔ (open licence, `assets/fonts/JetBrainsMono-OFL.txt`); confirmed drawing in the screenshots.
- **Logic is part of Pro, as the plan decided; the first example (modus ponens) is free to read.** Without Pro the lines are read-only and the truth table tab is hidden. The paywall and the Pro card now mention logic.

Not done / not proven:
- Nothing has run on a phone. Long-press, the keyboard over the logic lines and the symbol keys were only exercised in Chromium.
- The symbol keys add to the end of the focused line; they do not insert at the cursor.
- At most 6 letters and 5 starting lines. Remainder / gcd (planned for this tool) is not built; its task entry was removed until it is.
- Calm features exist on the calculator and logic only. Money, cooking, build, school and lab look the same in every mode. Place-value colours, the number line, copy check and say-it-back are still not on any screen.
- The study space changes the calculator and the logic table (T/F). The other tools do not yet differ between everyday and study.
- Fractions and ratios (engine exists) and Calc 1 to 3 have no screens.
- All strings added today are English only; the store text and store screenshots do not mention logic, spaces or sharing.
- Settings has no control for the space (it is on Home only).


### Follow-up the same day: what a person without Pro sees

- **Calm Home never leads to a locked screen.** Its four rows are built only from tasks that open for this person: free tools, plus a paid tool's free example (`freeExample` on the task; only "is this argument right?" has it). `openTasks` / `canOpenTask` in `src/modules/tasks.ts`, with tests.
- **Search rows carry the "pro" tag** when they open a locked tool, like tiles and course lines already did.
- **The free logic screen says what it is.** A short "this example is free / unlock" strip sits right under the verdict, and the example's lines are drawn as text in dashed boxes instead of fields that will not type. Naming the letters still works without Pro.
- **A task picked on Home is always used up** by the logic screen, so it cannot fire on a later visit.
- **Small phones.** Home's everyday | study tabs shrink their drawing and word under 400pt wide and drop the drawing under 350pt. Checked in the browser at 375×667 (calculator with calm words under keys, logic, Home) and 320×568 (Home). On the web the word ends in "…" at 320; on a phone it should shrink instead (not seen on a phone).

## Update 2026-12-11 (languages trimmed, modes in money and cooking)

- **Languages.** 33 in the app, 34 store listings: Latin-script languages plus Japanese, Korean, Chinese (both) and Hebrew. Hindi, Russian, Ukrainian, Bulgarian, Greek, Thai and Arabic are gone from the app and the store files; a Hindi phone gets English (India). Listings already in App Store Connect are not touched by this and are the owner's to remove. `app.json` now lists the same languages; that takes a new build.
- **Money by mode.** Study adds "the working" under the result (each line as a sum). Calm adds the same in short sentences and drops the red on a half-typed number. Everyday is unchanged.
- **Cooking by mode.** Study shows the factor and each amount's sum; calm says it in a sentence and shows what each amount was.
- **Settings** has the everyday / study choice next to the calm switch.
- **Still the same in every mode:** build, school, lab.
- **Release blocker:** about 310 strings per language are English-only. Translate once the wording stops changing (see PLAN §9).
- Checked in a browser only. 746 tests pass.


## Update 2026-12-11, later (motion, touch, sound)

- **One press behaviour** (`src/ui/Press.tsx`): every tappable thing gives under the finger and comes back. Cards and keys sink into their own hard shadow. Motion rules live in `tokens.ts` (`motion`): short, stepped, hard stops.
- **Motion** (`src/ui/Motion.tsx`): Home tiles and course lines step in one after another; tile drawings shift between two poses; the answer lands on "=" and on a logic verdict. Reduce Motion turns all of it off. Calm keeps only the press.
- **Touch** (`src/feel/feel.ts`): one haptic scale: key, select, open, equals, land.
- **Sound** (`src/feel/sound.native.ts`, package `expo-audio`): the `key`, `equals`, `toggle` clips play quietly under touches. On by default, silent-switch obeyed, mixes with music. Settings has switches for sounds and taps. `error` and `tryagain` are never played.
- **Unproven:** haptics and sound cannot run in a browser, and nobody has heard the clips. Motion was recorded in a browser (`docs/screens/p4-motion.gif`). `expo-audio` needs a new native build.

## Update 2026-12-11, evening (bug check, product-page pictures, English screenshots)

**Bug check.** One pass over the whole app in the web build: about 500 taps across 13 screens in three set-ups (everyday, study with calm and night and Pro, study in Hebrew), plus the sheets and the first-launch flow. No page or console errors. First launch was also walked in a normal build (not the screenshot build): splash, three questions, summary, start, Home shows the chosen set-up, and a reload stays on Home. Four things found and fixed:

- A tap gave its buzz and click on finger-down, so scrolling a list buzzed. Feedback now fires on a completed tap.
- The sound package needed `expo-asset`, which was not installed; a phone build could have crashed. Installed.
- The sound package's Android microphone permission is turned off.
- An empty number box showed its hint in the same bold as a typed value, so the hint read as an entry (visible in store screenshot 09). Hints are now in the lighter weight; screenshot 09 is re-rendered for en-US and en-GB.

Type check clean, lint 0 errors, 746 tests pass, `expo-doctor` 20/20, web and iOS bundles export.

**Product-page pictures.** `store/screenshots-art/` now holds six pictures (sofa, kitchen, café, workshop, homework, desk), each with a fresh screenshot on the phone. Board: `docs/screens/p6-board-store-art.png`. The logic picture carries a "pro" tag.

**English store screenshots.** en-US, en-GB and en-AU in `store/screenshots/` are re-rendered from the current app (33 pictures). `check-store-shots`, `check-captions` and `check-store-metadata` pass.

**Still open.**

- `npm run check-release` says NOT READY: placeholder bundle id, no terms / privacy / support links, no RevenueCat key. These need the owner.
- Store screenshots in the other 29 languages still show the older interface.
- About 310 strings per non-English language are untranslated (English shows instead).
- Nothing has run on a phone: taps you can feel, sound, long-press and picture sharing are unproven until a device build.
- The licence for bundling generated pictures and sounds in a paid app is unconfirmed.

## Update 2026-12-11, night (public pages, translations, TestFlight set-up)

- **Public pages.** Overview, privacy, terms and support for calcCalc are live on the owner's site (repo `hvndal/ManderLabs`, `mander-site/lib/apps.js` and `lib/app-docs.js`): `https://www.mander.tech/apps/calccalc` and `/privacy`, `/terms`, `/support`. `src/config.ts` points at them. The privacy page says purchases are checked through RevenueCat; if the app gains any other network service, that page must change in the same release.
- **Translations.** The 320 strings that were English-only are translated in all 32 other languages (machine translation by a smaller model, checked for missing strings and placeholders, not read by native speakers). Recipe examples stay in English because the recipe reader only knows English ingredient names. `check-locales` passes for every language.
- **Build set-up.** Bundle id is `tech.mander.calccalc`. The project is registered on the owner's Expo account (`@hermanify/calccalc`), with `eas.json` and `.easignore`.
- **TestFlight is blocked on two owner steps.** (1) Apple signing: `eas build -p ios --profile production` must be run once interactively so Expo can create the certificate and profile with the owner's Apple sign-in; a non-interactive build stops with "Credentials are not set up". (2) `EXPO_PUBLIC_REVENUECAT_IOS_KEY` is not set, so a build made now would use mock purchases; fine for a first TestFlight look, not for review.
- **Pricing (owner, 2026-12-11): monthly, yearly and one-time.** The Pro screen shows all three; the one-time option is RevenueCat's `lifetime` package in the current offering, unlocking the same `pro` entitlement. Prices on screen come from the store; $3.99 / $24.99 / $39.99 in the mock are placeholders. The store text has no prices. All 34 `store/metadata/*/description.txt` files now name the one-time option and app icons (grep on 2026-12-14; see "Store descriptions" in the late-night update).
- **Store pictures in local languages.** All 290 store screenshots (32 languages) are re-rendered from the current, translated app. The six product-page pictures also exist in German, French, Spanish (Spain and Mexico), Brazilian Portuguese, Italian, Japanese, Korean and Simplified Chinese under `store/screenshots-art/<locale>/` (JPEG), from `store/screenshots-art/captions.json` and `screens/<language>/`.
- **Bug fixed on the way.** The recipe reader ignored the language's decimal mark, so "2,5 dl" in Finnish scaled as 2 and left ",5" in the name. It now reads amounts the way the language writes them and still accepts a pasted "1.5".
- **Seen, not fixed.** In Hebrew the school fraction sum is mirrored (reads right to left). Maths is normally written left to right in Hebrew, so this needs a decision.

## Update 2026-12-11, late night (app icons for Pro, search words, final check)

**App icons for Pro.** Pro now includes five Home Screen icons, one per Pro colourway (blueprint, strawberry, mint, butter, slate). The free colourway keeps the built-in icon.

- Settings has an "app icon" section with all six. A locked icon opens the Pro screen, like a locked colourway. The Pro screen lists "five more app icons".
- The choice only appears where the phone can change its icon. The web build and Expo Go show neither the section nor the Pro-screen line.
- The phone remembers the icon; the app keeps no copy. An icon chosen during Pro stays if Pro lapses.
- Pieces: package `expo-alternate-app-icons` 11.0.0 with its plugin entry in `app.json`; `src/feel/appIcon.ts`; pictures drawn by `node scripts/make-app-icons.mjs` into `assets/brand/icons/` (light and dark; the tinted look reuses the main icon's) and small previews in `assets/icons/`. Board: `docs/screens/p9-app-icons.png`.
- Checked here: a test-generated iOS project contains the five icon sets and the build setting that registers them; six new tests; the section and the locked tap in the web build (`docs/screens/p9-settings-icons-*.png`).
- **Unproven:** the package's native code has not been compiled against this Expo version, and switching an icon has not been tried on a phone. Both need a device build. The package also re-saves the extra icons with an alpha channel (fully opaque); if an upload is ever refused over icon transparency, look there first.

**Search words (owner asked for subtitles and keywords people actually type).** Subtitle and keywords are rewritten in all 34 store languages, from the App Store's own search suggestions in each country.

- Tool: `python3 scripts/store-search-hints.py <storefront> <term>...` prints what the store suggests for a typed word. A subtitle word was kept when typing it makes the store suggest "<word> calculator" or "<word> converter".
- United States: name "calcCalc: Fraction Calculator", subtitle "Tip, Percent, Recipe & Inches", keywords `percentage,discount,feet,construction,converter,decimal,split,bill,tax,scaler,kitchen,cup,gram,prime`. Together these cover the suggested phrases fraction calculator, tip calculator, percent / percentage calculator, percent off, discount calculator, feet inch calculator, construction calculator, recipe scaler, kitchen converter, cups to grams, decimal to fraction, split bill, tax calculator.
- United Kingdom and Australia lead with "Percentage, Discount & Recipes": the UK store does not suggest a tip calculator at all and the Australian one lists it low. "tip" stays there as a keyword, with "vat" (UK) and "gst" (Australia, Canada).
- Custom product pages use the new United States keywords (`store/cpp/*.json`, `docs/STORE_UPLOAD.md` section 3.8).
- Limits: a suggestion shows that people type a phrase, not how many. Nothing here measures ranking. A new app is likely to appear first for the narrower phrases (feet inch, recipe scaler, cups to grams), not at the top of "tip calculator". Small stores (Danish, Norwegian, Finnish, Czech, Slovak, Croatian, Slovenian, Romanian, Hungarian, Malay, Catalan) return few suggestions, so those listings are best guesses.

**Store descriptions.** Every language now says Pro can be bought once or by subscription, and mentions app icons.

**Bug fixed: plural forms.** Czech, Polish, Slovak, Croatian, Romanian and Hebrew lacked some counted forms of "3 more steps" and "shared by 3", so those counts would have appeared in English. The forms are added, and `check-locales` now fails when a language lacks a form it needs.

**Scripts that lived outside the repo are now in `scripts/`:** `shoot-screens.js` (photograph screens from a web export), `click-sweep.js` (tap everything, report errors), `art-screen-jobs.mjs`, `merge-translations.py`, `store-search-hints.py`, `make-app-icons.mjs`.

**Final check.** Type check clean; lint 0 errors (6 old warnings); 752 tests pass in 28 suites; `expo-doctor` 20/20; web and iOS bundles export; `check-locales`, `check-store-metadata` (34 languages, 5 custom pages), `check-store-shots` (290 files) and `check-captions` pass. A normal web build (no screenshot flag) opens Settings and the Pro screen without errors and without the icon choice. A tap-everything sweep of the screenshot web build (`scripts/click-sweep.js`): 1,351 taps across 13 screens in seven set-ups (English everyday; English study with calm, night and Pro; German with Pro; Finnish; Japanese study; Polish; Hebrew study) with no console errors and no blank screens.

**Still open (owner).**

- TestFlight: run `npx eas-cli build -p ios --profile production` once in a terminal and sign in to Apple when asked, so the signing certificate exists.
- Purchases: create the three products (monthly, yearly, one-time) in App Store Connect and RevenueCat, then set `EXPO_PUBLIC_REVENUECAT_IOS_KEY`. `npm run check-release` says NOT READY only for this.
- A device pass: app icons, taps you can feel, sound, long-press, picture sharing, a sandbox purchase.
- Translations and store text have not been read by native speakers.
- The licence for generated pictures and sounds in a paid app is unconfirmed.
- Hebrew: the school fraction sum is mirrored; needs a decision.

## Update 2026-12-14 (TestFlight audit and fixes)

**What was done.** A read-only audit of the whole app (nine areas, 110 findings) was followed by fixes for the confirmed findings. The fixes were reviewed adversarially (10 agents, 31 findings), and the findings from that review were fixed in a second round. Nothing here is verified on a phone.

**Fixed.**
- **Purchases.** `configure()` was never called, and a build with no RevenueCat key granted Pro through the mock. Now the real store is used when the iOS key is set. The mock is used only in dev, Expo Go and the screenshot build. Any other build shows no prices and grants no Pro. The web build no longer grants Pro. Trial eligibility compared against the wrong enum value. A cancelled purchase no longer shows an error. The paywall shows renewal terms, and a restore with no store connection says so.
- **Pro state and storage.** A purchase made during the launch check is no longer overwritten by that check. An unreadable saved settings blob is no longer overwritten silently, and a failed write retries a checked read first.
- **App icons (ITMS-90717).** iOS refuses icon PNGs with transparency. `plugins/opaque-app-icons.js` rewrites every icon PNG to opaque RGB at prebuild. All 18 PNGs were checked pixel-for-pixel against the originals.
- **Packages.** `expo-router`, `expo`, `expo-sqlite` and `@expo/ui` were moved to the versions `expo-doctor` accepts (20/20).
- **Engine.** Cups-to-grams regressions from the first density change are fixed: "1 cup butter softened" is 227 g again, "sesame oil" is vegetable oil, and "ice cream" and "cream of tartar" no longer convert. Also fixed: `1e3` is scientific notation, the mixed fraction accepts the U+2044 slash, a large exponent overflows instead of returning a wrong value, the discount is clamped to 0 to 100 and the money screen shows the clamped figure, tiny results no longer underflow to zero, and a lone sign is no longer read as a length.
- **Layout and accessibility.** The home title wraps to a second line before it shrinks, so Italian, Polish and Portuguese titles are no longer cut. The calculator art sits on the start edge. The fraction/mixed toggle is a 44-point switch whose name is the text it shows. Stepper changes are spoken on iOS, and a press at the limit announces nothing. The answer after "=" is spoken on iOS.
- **Store copy and docs.** "Percent change" and "halve" were removed from all 34 descriptions and from promo text in 11 languages. The Lab line names the Pro feature. The zh-Hant "carry" became "round". Docs now list the four paywall lines and the real Pro set.
- **Hebrew store shot 01 retaken.** The calculator art had overlapped the fraction. The new image is in `store/screenshots/he/iphone-6.9/01-fractions-exact.png`.
- **Release check.** `scripts/check-release.mjs` now fails if a root `.env*` file sets `EXPO_PUBLIC_SHOT`.
- **Website (separate repo).** The calcCalc page on mander.tech shows a hero picture and "Coming soon · iPhone" (manderlabs commit `e732c41`, pushed to `main`). No store link exists, so none was added.

**Checks run after the fixes.**
- Type check: exit 0.
- Jest: 776 tests in 30 suites, all pass.
- Lint: 0 errors, 2 warnings that predate this work.
- `expo-doctor`: 20/20.
- `npm run check:content` and `check-store-metadata`: 0 errors, 0 warnings, 34 locales.
- `npm run check-release`: NOT READY only because `EXPO_PUBLIC_REVENUECAT_IOS_KEY` is unset. That is expected until the owner sets it.
- The web screenshot export built.

**Not verified on a device.** VoiceOver and TalkBack speech, sandbox purchases, the iOS title wrap at 375 points, switching app icons, and the tab-switch behaviour in the shipped build.

**Known risk to check first.** On Android, "=" no longer calls `announceForAccessibility`, and Android relies on the polite live region. That region may not speak an answer that has not changed on screen, so TalkBack may now be silent after "=". TestFlight is iOS, so this does not block it, but it must be checked before any Android release.

**Open, known, not fixed.**
- An approximate result put back into the calculator on "=" becomes a rounded decimal (`ln(2)` re-enters as 8664339757/12500000000). This is pre-existing.
- An approximate result with a large exponent prints `e+21`, which the tokenizer cannot read back.
- `(pi mod pi)^-1` reports overflow where it should report divide-by-zero.
- Contrast: several accent pills and Night accent text are below 4.5:1 (for example zine and blueprint 4.32:1, butter 2.11:1 on the accent). Fixing it would change the look and make the store art stale, so it is a design decision.
- A price minus the saved amount can differ from the "after" figure by a cent, because each is rounded separately.
- Density lines that still convert to the wrong food: "cream of mushroom soup" and "cream of wheat" (heavy cream), "pumpkin seeds" and "pumpkin pie spice" (pumpkin purée), "butter lettuce" and "cocoa butter" (butter), "almond paste" (almonds), "sugar cookie dough" (sugar). "Chickpea flour" and "barley flour" use all-purpose flour's 120 g.
- Web: the title does not shrink, because react-native-web ignores `adjustsFontSizeToFit`.
- The fraction spoken form needs new strings.
- Store copy counts disagree: `store/metadata/README.md` says 50 locales and `docs/ARCHITECTURE.md` says 40 in-app locale files. There are 34 store description folders and 33 in-app locale files.

**Owner steps before TestFlight.**
1. Run `npx eas-cli build -p ios --profile production` once in a terminal, signing in to Apple when asked, so the distribution certificate exists.
2. Create the monthly, yearly and one-time products in App Store Connect and RevenueCat, then set `EXPO_PUBLIC_REVENUECAT_IOS_KEY`. Set the lifetime price in `docs/STORE_UPLOAD.md` section 3.6.
3. Add the App Store Connect app ID to `submit.production` in `eas.json` (it is missing).
4. Decide the privacy manifest. `app.json` declares purchase history under an Analytics purpose, which contradicts the "no data collected" and no-analytics store claims. Fix whichever is wrong before submission.
5. Decide whether the Slovenian listing stays. It has store copy but no in-app Slovenian.
6. Decide the Hebrew school fraction layout (it is mirrored).
7. Confirm the licence for generated pictures and sounds in a paid app.
8. Have native speakers read the translations and store text.
9. Test on a device: icons, haptics, sound, long-press, sharing, and a sandbox purchase.

**HawkScan.** Not run. The post-change hook asked for a scan of commit `11e5aa7`, but `HAWK_API_KEY` is not set and this app is an Expo mobile app with no running HTTP service, so there is nothing to scan dynamically.

**Screenshots in this commit.** `docs/screens/audit-2026-12-14/` holds the paywall in English and German, the locked and Pro logic screens, and the Hebrew calculator store shot. Not yet captured: the Settings dark row and the German home at 375 points.

## Update 2026-12-25 (redesign)

- New Home, search, number help, lab index and calculator layout. Number help is separate from calm mode and off by default. Number words are spelled in English only.
- New strings and captions are machine translated into every language and unreviewed. `check-locales` and `check-captions` pass.
- Store pictures were retaken: eight frames that join into one picture, seven for custom product pages, and the lifestyle set. They are web renders, not device captures. Hebrew frames are laid out right to left on the assumption that the store swipes that way.
- `expo-speech` was added, so this needs a new native build. Speech, haptics, VoiceOver and large text are untested on a device.
