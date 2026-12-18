"""Brief v2, part C: palette, conversion, store, build plan, validation, open questions, sources."""

PART_C = [
    # ------------------------------------------------------------------ 10
    ('h1', '10. The palette: keep it, with eight small fixes'),
    ('p', 'The owner likes the palette and fonts. They stay. A contrast check of every colourway against the '
          'WCAG 2.2 rules (1.4.3 text 4.5:1, large text 3:1; 1.4.11 non-text 3:1) found failures that '
          'are small, invisible to the eye, and cheap to fix. The ratios below were computed twice, once by '
          'the research pass and once by the build script, and agree. The table at the end of this section is computed at every build.'),
    ('table', ['Colourway and pair', 'Ratio now', 'Rule', 'Smallest fix that keeps the look', 'Ratio after'], [
        ['zine: accent #5465F6 on rose fill #ECC7D1 (control edge)', '2.99', '1.4.11, needs 3', 'Accent #5364F6 (one value of green changes)', '3.02'],
        ['zine: accentInk #3F4FE0 as text on rose fill', '4.01', '1.4.3, needs 4.5', 'Use #3344DE for text on the fill, or use blueDeep', '4.52'],
        ['blueprint: accentInk #3F4FE0 as text on blue fill #C9D1FA', '4.11', '1.4.3', 'Use blueDeep #2B37B8 (already in the tokens)', '5.97'],
        ['strawberry: accent #D9577A on rose fill (edge)', '2.44', '1.4.11', 'Accent #D23A63', '3.02'],
        ['strawberry: accentInk #B3335A as text on rose fill', '3.86', '1.4.3', 'accentInk #A12E51', '4.51'],
        ['mint: accent #3E9A6B on mint fill #D4E7D9 (edge)', '2.69', '1.4.11', 'Accent #3A9064', '3.03'],
        ['butter: accent #E5A000 on paper or cream (edge)', '2.11 / 1.99', '1.4.11', 'A saturated amber cannot reach 3:1 on pale paper without turning brown. Keep it as a fill only; the 2 pt ink outline is the boundary; put ink text on it', 'Ink on amber 7.67'],
        ['slate: ink text on accent #5B6B7F', '3.16', '1.4.3', 'Put paper-coloured text on the slate accent', '5.13'],
    ], [54, 18, 24, 56, 22]),
    ('ul', [
        'The 2 pt ink outline on every key and card is itself a boundary with ink-to-fill contrast of 11:1 or more, so most edge failures above are not user-visible failures; they matter where an accent fill is the only boundary (a selected state, a dot, a chart mark).',
        'Inactive page dots (#DBDFE4 on paper) are 1.26:1. They are exempt if they do not carry the state alone. Show the active dot by size or shape as well as colour (onboarding dots, audit item).',
        'The existing contrast test covers only ink on fill, so it would not catch the slate failure. Extend scripts/contrast.mjs to assert every pair in this table.',
        'Owner decision: the fixes change a hex value by two to four steps. If the owner wants the exact sampled colours kept, keep the accent as a fill and never use it as the sole boundary or as text.',
    ]),
    ('h2', 'Dark theme and glass'),
    ('p', 'The Carbon theme has its own failures: carbon inactive dots 1.59:1 and the danger fill #5A2A3A on the '
          'background 1.60:1. The danger text uses dangerInk, so the fill edge is the only issue. Glass chips (section 4) '
          'inherit the system contrast settings; the flat fallback uses ink outlines, which pass.'),
    ('palette',),

    # ------------------------------------------------------------------ 11 is the palette table; 12 is conversion
    ('h1', '11. Conversion: what the sources say'),
    ('p', 'The owner is not asking for a revenue target; this section is the sourced baseline for the paywall. '
          'Where a figure is a vendor benchmark or a single case study, it is labelled as such.'),
    ('h2', 'Rules from Apple (sourced; App Review Guidelines, read 2026-12-18)'),
    ('ul', [
        '3.1.2(a): an auto-renewing subscription must provide ongoing value and run at least seven days. A free trial must be configured in App Store Connect. No bait-and-switch.',
        '3.1.2(c): before asking someone to subscribe, describe what they get for the price. Show price, billing period and what happens after a trial before the purchase button.',
        '3.1.2(b): no accidental duplicate subscriptions; the paywall must make switching plans clear.',
        '2.3.2 and 2.3.7: store text, screenshots and previews must not mislead about paid content or include prices or trial terms that are wrong.',
        'Introductory offers: each person can redeem one per subscription group. Put monthly and yearly in one group and design one trial. Re-subscribers see the regular price, so copy must not promise a trial to everyone.',
        'A visible Restore Purchases control (StoreKit documentation; guideline 3.1.1). This matters more in an app with no accounts: restore is the only way back.',
    ]),
    ('h2', 'Reported data (sourced; RevenueCat State of Subscription Apps 2026, published 2026-03-19)'),
    ('table', ['Reported figure', 'Source', 'What it means for calcCalc'], [
        ['Median day-35 trial-to-paid: hard paywall 10.7%, freemium 2.1%', 'revenuecat.com/blog/growth/subscription-app-trends-benchmarks-2026', 'A hard paywall converts better early. calcCalc is freemium by design (zine free, other colourways Pro); this is a test to run, not a rule to copy'],
        ['Trials of 17 to 32 days: 42.5% median trial-to-paid; under 4 days: 25.5%', 'same', 'Longer trials correlate with better conversion across apps. A correlation, not a test on calcCalc'],
        ['About 72% of annual subscribers cancelled in year one in 2026 (56% in 2025); 35% of annual cancellations happen in the first month', 'same', 'Annual plans carry early-churn risk; support the first month with real value and a renewal reminder'],
        ['After one year, freemium retains 28% of yearly subscribers and hard paywall 27%', 'same', 'Paywall type changes early conversion and churn more than long-term retention'],
        ['A 7-day versus 14-day trial test: 14 days brought slightly more starts but fewer paying users; the team reverted to 7', 'revenuecat.com/blog/growth/7-day-trial-subscription-app (found in a search summary; date unconfirmed)', 'One case. Test trial length; do not copy the average'],
        ['Mojo moved monthly behind "view all plans" and saw a 15 to 20% lift in yearly take-up', 'revenuecat.com/blog/growth/how-to-increase-your-annual-subscription-uptake', 'A tested pattern: show yearly as a monthly-equivalent price and lead with it. Check the exact framing before use'],
        ['Case figures such as a paywall moved earlier lifting sign-up-to-trial from 3% to 15%', 'revenuecat.com/blog/growth/paywall-placement (search summary only)', 'Self-reported single cases. Treat as hypotheses'],
    ], [64, 50, 60]),
    ('h2', 'What the sources do not give'),
    ('ul', [
        'No utility-specific benchmark for lifetime versus subscription was found. One indie developer\'s post chose freemium plus a one-time purchase for four utility apps; it is one self-reported case.',
        'No verified figure for onboarding length. RevenueCat links onboarding length to paywall timing but gives no screen counts.',
        'The 339-page report itself was not read; figures come from the RevenueCat post and search summaries.',
    ]),
    ('h2', 'Paywall design brief (judgement, built on the above)'),
    ('ol', [
        'Lead with proof: the five Pro colourways as live swatches that change the paywall\'s own accent as the user taps them. The colourways are the main Pro feature and the clearest visual evidence of value.',
        'One button that names the action and price: for example "Start with Yearly, 24.99 a year" built from the selected offer, never the bare word "continue". The price is read from the store, never hard-coded.',
        'Three products on one screen, yearly selected, with the monthly equivalent shown for yearly. A single sentence on how switching plans works (guideline 3.1.2(b)).',
        'Restore Purchases visible on the paywall and in Settings.',
        'Placement is a test: first locked colourway tap, first locked tool tap, or after onboarding. Start with the first locked tap (a value-first placement) and measure.',
        'An in-progress state while buying, a success moment (pixel confetti, success haptic), and a review request only after a success moment, never from the paywall.',
        'Show a free example before the lock in Lab and Discrete (canOpenTask already supports it).',
    ]),

    # ------------------------------------------------------------------ 12
    ('h1', '12. The product page'),
    ('p', 'Sourced from Apple\'s product page guidance and live fetches of five competitor pages on 2026-12-18. '
          'The first screenshot of each competitor was viewed directly. Preview videos could not be confirmed '
          'on any page, because a video player does not appear in scraped text; "none" is not claimed for them.'),
    ('table', ['App', 'Price model', 'Subtitle', 'First screenshot', 'Observation'], [
        ['PCalc', '$9.99, tips', 'The Best Calculator', 'Dense RPN screen, no caption', 'Declares Reduced Motion in accessibility. Powerful but unexplained in shot 1'],
        ['Calcbot 2', 'Free, Pro $1.99', 'Calculator and Unit Converter', 'Full-bleed UI, blue operator column, no caption', 'Description names "Sounds and Animations" as a feature, in text only'],
        ['Numerical3', 'Free', 'The Calculator Without Equal', 'Bold caption on cream with hand-drawn doodles; live expression', 'Closest style rival: caption plus one product image; lists Themes, Icons, haptics, 14+ languages'],
        ['Soulver 4', 'Free, one-time purchase', 'Notepad, meet calculator.', 'Caption over worked examples', 'Opens the description with a problem, then shows it solved'],
        ['Calculi', 'Free, Pro $2.99', 'Unit and Currency Conversion', 'Two-line caption on orange', 'Feature-list subtitle, lower rating (4.39 from 383)'],
    ], [22, 30, 36, 44, 42]),
    ('ul', [
        'Apple: up to 10 screenshots, the first one to three appear in search when there is no preview, so each carries one benefit. Up to three previews of 30 seconds each, muted autoplay. Include a dark appearance screenshot among the first ten. Screenshots must have no alpha (the repo already writes RGB).',
        'The gap: calcCalc has no preview video (store/screenshots/PLAN.md says none planned for v1). Every competitor checked either has none visible or one that could not be seen. A short motion preview is the one place motion shows without a tap, and it is where the design effort pays on the listing.',
        'Plan: a 12-second preview showing the answer travel, the ruler measuring and a fraction cancelling, produced as Figma keyframe prototypes exported to MP4 and captured on a device for the final.',
        'Keep captions one line (store/screenshots/captions/README.md sets 40 characters). Add a screenshot whose caption is the cancelling frame, and one whose caption is the colourway change.',
        'Accessibility: PCalc declares Reduced Motion. Once the app honours Reduce Motion everywhere, declare it. Do not declare what the app does not do.',
        'No prices, discounts or trial terms in screenshots (guidelines 2.3.2, 2.3.7).',
    ]),

    # ------------------------------------------------------------------ 13
    ('h1', '13. The build plan'),
    ('p', 'Organised by shared component first, because the audit shows the same gap repeated on every '
          'screen. Each phase ends with something that can be shipped and checked on its own.'),
    ('h2', 'Phase 1: the feel layer (shared components, no new dependencies)'),
    ('table', ['Change', 'Files', 'Acceptance'], [
        ['Add motion.tier1, settle, tell, shadow tokens; two tuned springs', 'src/design/tokens.ts', 'Tokens documented as tuned on a device; docs/DESIGN.md updated to match code'],
        ['Press and Key: animate the shadow offset; one haptic on touch-down; digits keep tier 1', 'Press.tsx, Key.tsx, Card.tsx', 'No spring on digits; "=" gives exactly one haptic'],
        ['Pill, tab underline, calm knob, swatch: settle transitions with kind "select" haptics', 'Pill.tsx, index.tsx, onboarding.tsx, settings.tsx', 'Every selection animates and uses selection haptics'],
        ['Result landing: one shared ResultLand in a fixed-height box, used by money, school, cooking, build, lab', 'new ui component, discrete.tsx pattern', 'All results land once; layout never jumps'],
        ['Sheet: slide-up, grabber, drag to dismiss', 'Sheet.tsx', 'All four sheets share it; Reduce Motion fades'],
        ['Settings: Haptics and Sounds rows; Restore purchases row', 'settings.tsx, feel.ts', 'Rows work and persist'],
        ['Calculator: delete key, error on invalid "=", fraction toggle as a visible two-state pill', 'calculator.tsx', 'Audit items closed'],
        ['Field keyboardType; build quote and foot keys', 'Field.tsx, build.tsx', 'Right keyboard per field'],
    ], [78, 52, 44]),
    ('h2', 'Phase 2: Liquid Glass on the floating layer'),
    ('table', ['Change', 'Files', 'Acceptance'], [
        ['GlassChip and GlassBar components with flat fallback', 'new src/ui/Glass.tsx', 'Flat on web, iOS below 26, Reduce Transparency, and when the API check fails'],
        ['Module header back control and switcher as glass chips', 'ModuleHeader.tsx', 'Device-checked on iOS 26'],
        ['Result action bar in a GlassContainer', 'calculator, money, discrete, new on others', 'Share added to cooking, build, school, lab'],
        ['Transient glass under knobs and tabs while touched', 'index.tsx, onboarding.tsx', 'Fades back to zine pill on release'],
    ], [78, 52, 44]),
    ('h2', 'Phase 3: signature interactions'),
    ('table', ['Interaction', 'Engine hook', 'Files', 'Acceptance'], [
        ['Living ruler', 'length.ts (formatFeetInches), build.ts', 'new src/ui/Ruler.tsx, build.tsx', 'Draws, drags, snaps; selection haptic per tick; works with Reduce Motion'],
        ['Fraction cancelling', 'school.ts fractionSteps (simplify step)', 'new src/ui/Cancel.tsx, school.tsx', 'Factor, pair, cut, close; tap to step; reduced-motion panels'],
        ['Argument flow', 'logic.ts checkArgument (form, supporting, counterexamples)', 'new src/ui/Flow.tsx, discrete.tsx', 'Names each valid form and each slip; counterexample row lights'],
        ['Answer travel', 'calculator state', 'calculator.tsx', 'Cancels on next key'],
        ['Receipt, cup, sieve, pen graph', 'money, cooking, lab', 'money.tsx, cooking.tsx, lab.tsx', 'Land once; skip on tap'],
        ['Colourway print run, paywall swatches and confetti', 'tokens, purchases', 'settings.tsx, paywall.tsx', 'Success haptic; no confetti under Reduce Motion'],
    ], [32, 52, 44, 46]),
    ('h2', 'Phase 4: reading support, assets, preview'),
    ('ul', [
        'Reading-support settings group (section 8), defaults off, each option previewed.',
        'Paper grain tile, halftone strip, seal mark and illustration set from Figma and image generation, reviewed before use.',
        'Store preview video and updated screenshots, with ?motion=1 where motion is shown.',
    ]),
    ('h2', 'How each phase is tested'),
    ('ul', [
        'Unit tests for logic that is not presentation: step generation, tick rounding, argument form naming (the engine tests already cover several).',
        'A web screenshot export (the existing pipeline) for layout; a Reduce Motion pass over every screen to confirm correct end states.',
        'A device pass on iOS 26 for glass, haptics, sound and frame rate. Nothing about how it feels is claimed before that.',
    ]),

    # ------------------------------------------------------------------ 14
    ('h1', '14. Measuring it'),
    ('p', 'No revenue target is set. These are the signals that would show the redesign helps people and is not '
          'only prettier. Establish two weeks of baseline before the first change ships.'),
    ('ul', [
        'First launch to first answer, per module. It must not rise.',
        'Share of sessions that use a teaching interaction (ruler cursor drag, cancel step-through, argument flow) and their completion.',
        'Paywall views to trial starts to purchases, by placement; restore attempts and failures.',
        'Day-1 and day-7 return. The owner\'s own stated goal, that people do not leave, is a retention goal; it is measurable.',
        'Crash-free sessions and frame rate on the oldest supported iPhone after Phase 3.',
        'Direct feedback from people with dyslexia on the reading-support options; no claim of benefit before then.',
    ]),

    # ------------------------------------------------------------------ 15
    ('h1', '15. Open questions and what is not verified'),
    ('h2', 'Decisions for the owner'),
    ('ol', [
        'Is "cutting" the visible cancelling of common factors in fractions (section 7.2)? Confirm or correct.',
        'May the accent and fill hexes move by two to four steps to meet WCAG (section 10), or must the sampled values stay exact?',
        'Which iPhone and iOS versions are the oldest supported? The performance budget and glass fallback depend on it.',
        'Where should the paywall first appear: at the first locked tap, or after onboarding?',
        'Sound: confirm the licence for the ElevenLabs clips and decide whether sound ships on.',
        'Which reading font, if any, and its licence, before bundling.',
    ]),
    ('h2', 'Not verified in this research'),
    ('ul', [
        'How anything feels on a device: press timing, haptic strength, glass rendering, frame rate. All read from code or from documentation.',
        'Apple Reduce Motion, Reduce Transparency, Increase Contrast and Dynamic Type behaviour: the Apple pages returned titles only. Dynamic Type and React Native font scaling were not researched; the type tokens are fixed point sizes and may not scale. This needs its own pass.',
        'The Reanimated shared-transition API on version 4.7.1 for the answer travel; confirm in the docs and on a device before relying on it.',
        'Shaders: the research returned. Expo SDK 58 pins Skia v2 (2.14.0); Skia v3 needs a development build and Android Vulkan. No source gave frame-rate, battery or app-size figures, so measure on a device. The Figma shader code export format and whether lottie-react-native runs in Expo Go are unverified. The order of work (linear gradients and static grain tiles first, Skia v2 only if needed) is a judgement, not a sourced claim.',
        'Preview videos on competitor pages, and screenshots after the first. The top-grossing ranking of any app.',
        'The evidence base for specific dyslexia fonts and overlays.',
    ]),

    # ------------------------------------------------------------------ 16
    ('h1', '16. Sources'),
    ('table', ['Topic', 'Source'], [
        ['Apple HIG: Motion', 'https://developer.apple.com/design/human-interface-guidelines/motion'],
        ['Apple HIG: Accessibility', 'https://developer.apple.com/design/human-interface-guidelines/accessibility'],
        ['Apple HIG: Playing haptics', 'https://developer.apple.com/design/human-interface-guidelines/playing-haptics'],
        ['Apple HIG: Materials (Liquid Glass)', 'https://developer.apple.com/design/human-interface-guidelines/materials'],
        ['Apple WWDC23: Animate with springs', 'https://developer.apple.com/videos/play/wwdc2023/10158/'],
        ['Apple UIFeedbackGenerator and subclasses', 'https://developer.apple.com/documentation/uikit/uifeedbackgenerator'],
        ['Material Design 3 motion', 'https://m3.material.io/styles/motion/overview/specs'],
        ['Reanimated: accessibility guide', 'https://docs.swmansion.com/react-native-reanimated/docs/guides/accessibility/'],
        ['Reanimated: withSpring', 'https://docs.swmansion.com/react-native-reanimated/docs/animations/withSpring/'],
        ['React Native AccessibilityInfo', 'https://reactnative.dev/docs/accessibilityinfo'],
        ['Expo GlassEffect', 'https://docs.expo.dev/versions/latest/sdk/glass-effect/'],
        ['Emil Kowalski: 7 practical animation tips; You don\'t need animations', 'https://emilkowal.ski/ui/7-practical-animation-tips ; https://emilkowal.ski/ui/you-dont-need-animations'],
        ['Rauno Freiberg: Interaction design', 'https://rauno.me/craft/interaction-design'],
        ['WCAG 2.2 (1.4.3, 1.4.11, 1.4.12, 2.3.3, 2.5.5, 2.5.8)', 'https://www.w3.org/TR/WCAG22/ ; https://www.w3.org/WAI/WCAG22/Understanding/'],
        ['BDA guide for employers', 'https://cdn.bdadyslexia.org.uk/uploads/documents/Downloadable-Guides/British-Dyslexia-Association-Guide-for-Employers.pdf'],
        ['Apple App Review Guidelines', 'https://developer.apple.com/app-store/review/guidelines/'],
        ['Apple introductory offers', 'https://developer.apple.com/help/app-store-connect/manage-subscriptions/set-up-introductory-offers-for-auto-renewable-subscriptions/'],
        ['Apple product page guidance', 'https://developer.apple.com/app-store/product-page/'],
        ['RevenueCat: State of Subscription Apps 2026 (blog)', 'https://www.revenuecat.com/blog/growth/subscription-app-trends-benchmarks-2026.md'],
        ['RevenueCat: paywall placement; annual uptake; 7-day trial', 'https://www.revenuecat.com/blog/growth/paywall-placement.md ; .../how-to-increase-your-annual-subscription-uptake.md ; .../7-day-trial-subscription-app.md'],
        ['App Store pages checked 2026-12-18', 'PCalc id284666222; Calcbot 2 id376694347; Numerical id804548449; Soulver 4 id1508732804; Calculi id452182503'],
        ['Repo facts', 'src/design/tokens.ts; src/ui/*; src/feel/*; app/*.tsx; src/engine/logic.ts; src/engine/school.ts; docs/DESIGN.md (audit run on HEAD 9d252bb, 2026-12-18)'],
    ], [64, 110]),
    ('small', 'Quotes from Apple pages were read through a fetch tool; re-check them against the rendered page '
              'before printing them in public material.'),
]
