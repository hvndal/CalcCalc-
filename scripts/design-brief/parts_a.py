"""Brief v2, part A: mission, the bar, the app as audited, the benchmark rubric, iOS nativeness and Liquid Glass."""

PART_A = [
    # ------------------------------------------------------------------ 0
    ('h1', '0. Read this first'),
    ('p', 'This is the prompt for a design and motion overhaul of calcCalc. It is written to be handed '
          'to a designer, a design tool, or a coding agent. It has three jobs: say what "good" means for '
          'an app at this level, measure the current app against it, and specify what to build.'),
    ('p', 'It was written by a Python script from plain data (scripts/design-brief/), not by a generative '
          'model at build time. Every factual statement is one of four kinds, and the brief marks which: '
          '**repo fact** (read from the code on 2026-12-18, with file and line), **sourced** (from an '
          'official page or a published report, with its URL), **computed** (calculated by the build '
          'script), or **judgement** (a design opinion, labelled as one).'),
    ('callout', 'About the benchmark',
     'The owner asked for a baseline: what an app that earns around $10,000 a month would have, checked '
     'against calcCalc. No source in this research publishes what such apps contain, so this brief does '
     'not claim to know it. The bar in section 2 is built instead from sourced standards (Apple, '
     'WCAG, RevenueCat data, the best-known interaction writing), and each item says where it comes from. '
     'It is a floor, not a forecast. Revenue is not promised anywhere in this document.'),
    ('h2', 'The direction in one paragraph'),
    ('p', 'Keep the palette and the fonts, which are good. Change how they are used. The interface should '
          'feel like it was made for iOS: Liquid Glass on the floating layer, springs that carry '
          'velocity, haptics that match what the eye sees, and sheets that move like sheets. Every tool '
          'should have one interaction that teaches while it works: the ruler that measures, the '
          'fraction that visibly cancels, the argument that visibly flows from premises to conclusion. '
          'Reading support for dyslexia should be built in, not bolted on. The look stays printed and '
          'hand-made; the behaviour becomes physical and native.'),

    # ------------------------------------------------------------------ 1
    ('h1', '1. What the owner asked for'),
    ('ul', [
        'The palette and fonts stay. The implementation of them feels static and does not feel like an iOS app.',
        'Every tool and every interaction becomes interactive, including rulers that move and animate.',
        'Expand the Lab and the logic tool so they teach: how modus ponens works, shown, not only stated.',
        'Show cancelling in fractions (for example 10 over 20 times 2 over 5 cutting down to 1 over 5), and use that to help people with dyslexia.',
        'More visual assets, shaders relevant to the design, touch response, motion graphics and animation.',
        'It must still be helpful first. The visuals should be good enough that people stay.',
        'Check every interaction against the standard of an app that earns well: latest iOS look, motion, liquid glass, animated rulers.',
        'Write the prompt first, with Python, about 20 pages. Then implement it. Use Figma, Adobe, shaders, palettes and image tools where they help.',
    ]),
    ('p', 'Two of these need an honest note now. Adobe: the Adobe connector in this session offers outpainting, '
          'edits, fonts and Express export, but not text-to-image generation (its own documentation lists '
          'generative image creation as unavailable). Figma: shaders, vector illustration and file creation '
          'are available. Image generation is available through the ElevenLabs connector. Section 9 sets out '
          'which tool makes which asset.'),

    # ------------------------------------------------------------------ 2
    ('h1', '2. The bar: a rubric for a premium iOS utility'),
    ('p', 'Each row is one check. Status is calcCalc today, taken from the code audit (repo fact) and '
          'marked pass, partial or fail. Source says where the standard comes from. Nothing here has been '
          'felt on a device: press timing, haptic strength and sound quality are read from code only.'),
    ('table', ['#', 'Check', 'Source of the standard', 'calcCalc today'], [
        ['1', 'Frequent interactions (digit keys) carry little or no decorative motion', 'Apple HIG Motion: avoid adding motion to UI interactions that occur frequently', 'Partial: 3 pt over 50 ms press on every key (tokens.ts:173)'],
        ['2', 'Motion never makes people wait; typing ahead works during an animation', 'Apple HIG Motion: let people cancel motion; do not make them wait', 'Unknown on device; the 180 ms land must not block input'],
        ['3', 'Result and error are readable at the end state with motion off', 'Apple HIG Motion: make motion optional', 'Partial: invalid "=" shows nothing (calculator.tsx:81-90)'],
        ['4', 'Reduce Motion respected, repetitive motion stopped', 'Apple HIG Accessibility (Cognitive); Reanimated accessibility guide', 'Pass in design (useQuiet, useReducedMotion in Motion.tsx:12-28)'],
        ['5', 'Springs for anything interruptible; bounce at most about 0.4', 'Apple WWDC23 "Animate with springs"', 'Fail: spring token defined but no withSpring call exists'],
        ['6', 'One haptic per visible event; matched in sharpness to the animation', 'Apple HIG Playing haptics', 'Partial: "=" fires two haptics (Key.tsx:32 and calculator.tsx:84)'],
        ['7', 'Notification haptics only for outcomes (success, error), not ordinary keys', 'Apple HIG Playing haptics', 'Pass in design; verify on device'],
        ['8', 'A way to turn haptics off', 'Apple HIG Playing haptics: avoid overusing haptics', 'Not found by the audit; confirm in Settings'],
        ['9', 'Native controls keep native haptics; no doubled haptics', 'Apple HIG Playing haptics', 'Custom controls throughout; selection rows use the wrong kind (feel.ts:7-9, Press.tsx:47-50)'],
        ['10', 'Liquid Glass on the functional layer only, never the content layer', 'Apple HIG Materials', 'Fail: expo-glass-effect installed, not imported anywhere'],
        ['11', 'Glass used sparingly; clear variant only over rich backgrounds', 'Apple HIG Materials', 'Not applicable yet'],
        ['12', 'Respect Reduce Transparency and Increase Contrast for glass', 'Expo docs: GlassEffect; HIG Materials', 'Not applicable yet'],
        ['13', 'Sheets slide, have a grabber, and dismiss by drag', 'iOS convention; judgement', 'Fail: Sheet opens with a fade, no drag (Sheet.tsx:27)'],
        ['14', 'Selection changes animate (pill fill, tab underline, switch knob)', 'Judgement; HIG: realistic feedback motion', 'Fail: all snap (Pill.tsx:34, index.tsx:174, :221)'],
        ['15', 'Gestures: swipe back, swipe to delete, drag where the object invites it', 'HIG: follow people\'s gestures', 'Fail: gesture-handler installed, 0 imports'],
        ['16', 'A delete key or a swipe to delete in an entry field', 'Utility convention; judgement', 'Fail: no delete key, KeyDef "del" unused (calculator.tsx:29)'],
        ['17', 'Every result lands once, the same way, on every screen', 'Judgement', 'Partial: only calculator and discrete use Land'],
        ['18', 'Designed empty states with a one-tap example', 'Judgement', 'Partial: ModuleHeader auto-fill exists; cooking and build have none'],
        ['19', 'Locked features show their value before asking for money', 'Apple guideline 3.1.2(c): describe what the user gets before asking', 'Partial: lab shows a bare Locked view (lab.tsx:254-255)'],
        ['20', 'Paywall states price, period and what happens after a trial', 'Apple guidelines 3.1.2(a), (c)', 'Pass in copy; button says "continue" (paywall.tsx:118)'],
        ['21', 'Restore Purchases reachable on the paywall and in Settings', 'Apple StoreKit documentation; guideline 3.1.1', 'Partial: paywall only; Settings has none'],
        ['22', 'Purchase success is a moment (confetti, haptic)', 'Judgement; docs/DESIGN.md section 6 promises it', 'Fail: no confetti, no success haptic (paywall.tsx:53-58)'],
        ['23', 'Sound honours the silent switch and is optional', 'Judgement', 'Partial: playsInSilentMode false (sound.native.ts:23)'],
        ['24', 'Touch targets at least 44 pt', 'Apple HIG; WCAG 2.5.8 minimum 24 pt', 'Pass: geometry.hit = 44'],
        ['25', 'Text contrast 4.5:1, large text and controls 3:1', 'WCAG 2.2 criteria 1.4.3 and 1.4.11', 'Computed in section 10; see failures'],
        ['26', 'Keyboard matches the input (fractions, lengths, money)', 'Judgement', 'Fail: Field has no keyboardType (Field.tsx:17-46)'],
        ['27', 'Screenshots and previews show motion where the product moves', 'Judgement; section on store', 'Pending the store research'],
        ['28', 'Docs describe the code (design doc matches tokens)', 'Judgement', 'Fail: docs/DESIGN.md says 70 ms and confetti; code says 50 ms and none'],
    ], [8, 62, 54, 50]),
    ('p', 'Score: of 28 checks, 4 are a clear pass, 9 are a clear fail, 11 are partial or unverified on '
          'a device, and 4 cannot be scored yet (glass, contrast, store). The fails are the work in this brief. Most are small, '
          'and several are the same change in one shared component, which is why the plan in section 13 is '
          'organised by shared component first and screens second.'),

    # ------------------------------------------------------------------ 3
    ('h1', '3. The app as audited'),
    ('p', 'These are repo facts from a read-only audit of every screen and shared component on '
          '2026-12-18, with file and line for each finding. They are the baseline the redesign changes.'),
    ('h2', 'The shared layer: where static comes from'),
    ('table', ['Finding', 'Evidence', 'Consequence'], [
        ['The zine identity is entirely static: hard shadows (card 5, key 3, pill 2) change only through one "sink" on press', 'tokens.ts:130-137; Card.tsx:15-39; Press.tsx', 'The one distinctive device never moves. Animating the shadow offset itself is the cheapest bold move.'],
        ['motion.spring and confettiPixels are defined and never used; no withSpring call anywhere', 'tokens.ts:171-180; grep over app/ and src/', 'No physical release exists. Every motion is a fixed-time tween.'],
        ['Press fires on release; Key fires on touch-down', 'Key.tsx:32; Press.tsx:50', 'Keys and other controls feel different. "=" can buzz twice.'],
        ['Selection rows use the default "open" haptic instead of "select"', 'feel.ts:7-9; Press.tsx:47-50; index.tsx:210', 'Choosing a colourway or language feels like opening a door.'],
        ['Pill, tab underline, calm knob, swatch selection change instantly', 'Pill.tsx:34; index.tsx:174, :221', 'State changes read as cuts, not as the thing moving.'],
        ['Sheet opens with a fade; no slide, no grabber, no drag', 'Sheet.tsx:27, :35, :37-47', 'Four sheets (share, switcher, how-it-works, why) all feel un-iOS.'],
        ['Art and Screen primitives have no motion', 'Art.tsx:8-23; Screen.tsx', 'Drawings do not arrive; titles do not settle.'],
        ['Field has no keyboardType; cooking duplicates Stepper without announcements', 'Field.tsx:17-46, :54; cooking.tsx:44-53', 'Wrong keyboards for fractions and lengths; accessibility differs per screen.'],
        ['Share exists on calculator, money and discrete only', 'ShareCard.tsx; per-screen', 'Cooking, build, school and lab results cannot be shared as pictures.'],
        ['correct.mp3 is loaded and never played; seven sound clips have not been auditioned', 'sound.native.ts:5-10, :38-44; assets/sounds/README.md', 'Sound is mostly off; licence unconfirmed.'],
        ['SHOT_STILL freezes motion in screenshot builds unless ?motion=1', 'Motion.tsx:9; shot/params.ts:18-21', 'Store captures of motion need that flag or show still frames.'],
    ], [64, 46, 64]),
    ('h2', 'Screen by screen: what moves today'),
    ('table', ['Screen', 'Moves today', 'Static or missing'], [
        ['Home', 'Tile stagger on enter; tile wobble 3 degrees every 2600 ms; press sink', 'Tab underline snaps; calm knob snaps; locked rows lead to a bare screen; three different calm controls'],
        ['Calculator', 'Land on the answer after "="; success haptic', 'No delete key; invalid "=" shows nothing; Art is removed with a cut; fraction toggle has no visible on or off; "3+" shows danger text while typing'],
        ['Money', 'Pills select with a sink', 'Split result updates per keystroke with no land; explanation hidden in everyday mode; example swap is a jump'],
        ['Cooking', 'Nothing', 'No Enter, Land, haptic; no empty state; unknown density marked with an asterisk'],
        ['Build', 'Nothing', 'No keyboard type; no quote or foot keys; no land; no ShareLink; no ruler'],
        ['School', 'Nothing', 'Answer card static; steps are a wall of text; no ShareLink; no cancellation drawn'],
        ['Lab', 'Nothing', 'All result cards static; locked view has no preview; matrix cells static'],
        ['Discrete', 'Land on verdict in a fixed box (the best pattern in the app)', 'Lit table row changes with no transition; no premise-to-conclusion flow'],
        ['Paywall', 'Opacity change while buying', 'No success moment; generic "continue"; features are text with no colourway preview; links without press feedback'],
        ['Onboarding', 'Logo auto-advances after 3000 ms; skip on tap', 'Dots and steps do not animate; Next advances without a choice'],
        ['Settings', 'Swatch selection border', 'No restore purchases; hard-coded ink colour at three places'],
    ], [24, 62, 88]),
    ('callout', 'The most useful single fact',
     'Discrete already has the right pattern: a result that lands in a fixed-size box so the layout never '
     'jumps. Copy it to every result card. Then the audit\'s "no motion on results" finding on cooking, '
     'build, school, lab and money closes with one shared component.'),

    # ------------------------------------------------------------------ 4
    ('h1', '4. Feeling like an iOS app: Liquid Glass'),
    ('p', 'Liquid Glass is the material Apple introduced with iOS 26. The owner asked for it. What follows '
          'is what Apple says and what the installed package can do, because the zine look and Liquid Glass '
          'pull in different directions, and the brief has to decide where each one lives.'),
    ('h2', 'What Apple says (sourced)'),
    ('p', 'From Apple\'s Human Interface Guidelines, Materials page (https://developer.apple.com/design/human-interface-guidelines/materials), read 2026-12-18:'),
    ('ul', [
        '"Liquid Glass forms a distinct functional layer for controls and navigation elements, like tab bars and sidebars, that floats above the content layer."',
        '"**Don\'t use Liquid Glass in the content layer.**" Use standard materials for the content layer. The exception is a transient interactive control in the content layer, such as a slider or toggle, which takes a glass look while it is being used.',
        '"**Use Liquid Glass effects sparingly.**" Limit them to the most important functional elements. Overuse in several custom controls distracts from the content.',
        '"**Only use clear Liquid Glass for components that appear over visually rich backgrounds.**" The regular variant is the default.',
        'Liquid Glass changes with system settings, including reduced transparency and increased contrast.',
    ]),
    ('h2', 'What the package does (sourced)'),
    ('p', 'expo-glass-effect 58.0.6 is installed. From its documentation (https://docs.expo.dev/versions/latest/sdk/glass-effect/):'),
    ('ul', [
        'GlassView renders the native effect through UIVisualEffectView. It is available on iOS 26 and above and falls back to a regular View elsewhere.',
        'Props: glassEffectStyle (clear, regular, none, or a config with animate and animationDuration), tintColor, isInteractive, colorScheme (auto, light, dark).',
        'GlassContainer merges nearby glass views, with a spacing value for when they begin to affect each other.',
        'isLiquidGlassAvailable() reports whether the compiled app can use it. It does not detect users who limited the effect; check AccessibilityInfo.isReduceTransparencyEnabled() for that.',
        'isGlassEffectAPIAvailable() guards some iOS 26 betas where the API is missing and could crash. Check it first.',
        'Apple does not recommend opacity below 1 on a glass view; the docs give a Reanimated workaround that toggles the style to none.',
    ]),
    ('h2', 'Decision: where glass lives in calcCalc (judgement)'),
    ('p', 'The zine identity (paper, ink outline, hard shadow, square corners) belongs to the content layer: '
          'cards, keys, results. Apple says not to put glass there, so it will not be. Glass belongs to the '
          'functional layer that floats above the content. That layer is small in this app, which suits '
          '"sparingly":'),
    ('table', ['Element', 'Layer', 'Treatment', 'Why'], [
        ['Module switcher and back control (ModuleHeader)', 'Functional', 'Regular glass capsule floating over the content; the text "back to home" becomes a glass chip with an arrow', 'Plain text back link is the audit\'s own finding (ModuleHeader.tsx:41-48)'],
        ['Bottom action bar on results (share, steps, copy)', 'Functional', 'GlassContainer holding three round glass buttons that merge as they approach; isInteractive on', 'Gives the share row presence without changing the card'],
        ['Sheets (share, how-it-works, why)', 'Functional', 'Sheet panel keeps paper; its grabber and top toolbar use regular glass', 'Sheets slide and drag; the glass is the handle, not the body'],
        ['Space tabs (everyday, study) and the calm switch', 'Transient control', 'Glass appears under the knob while it is touched and fades back to the zine pill when released', 'Matches Apple\'s exception for toggles and sliders'],
        ['Paywall plan chooser', 'Content over a rich background', 'Clear glass over the live colourway swatch strip behind it', 'The one place a rich background exists'],
        ['Keys, cards, results, pills, the checkered strip', 'Content', 'No glass. Zine paper, ink and hard shadow, unchanged', 'Apple: no glass in the content layer'],
    ], [48, 24, 62, 40]),
    ('h2', 'Rules'),
    ('ol', [
        'Glass is only drawn when isLiquidGlassAvailable() and isGlassEffectAPIAvailable() are both true and Reduce Transparency is off. In every other case the same element is a flat paper chip with an ink outline and a hard shadow. The flat version is the zine version and must look finished on its own.',
        'Glass tint follows the colourway accent at low strength. It never carries text; text sits on the chip in ink.',
        'No more than four glass elements on one screen.',
        'On iOS 25 and earlier, and on web, the app looks like today\'s app with the new motion. Nothing breaks.',
        'The first build with glass is tested on a real iOS 26 device with Reduce Transparency on and off. This brief does not claim how it looks until that is done.',
    ]),
    ('callout', 'Honest risk',
     'The hard-shadow, square-corner zine style and rounded translucent glass can clash when they touch. '
     'The brief keeps them on different layers on purpose. If a device test shows the glass chip clashes '
     'with the strip or the cards, the fallback is the flat chip everywhere, and the app is still correct.'),
]
