# calcCalc: design and motion brief

*Make the app feel native to iOS, make every tool interactive and teach while it works, and check every interaction against a sourced bar for a premium utility*

> Version 2.0: audit, motion, haptics, Liquid Glass, paywall, store and accessibility sections are sourced.
> Source of truth: src/design/tokens.ts, src/ui/, src/feel/, app/*.tsx, src/engine/ (audit of HEAD 9d252bb)
> Built by scripts/design-brief/build_brief.py from plain data. No generative model at build time.
> Open: runtime shader research (react-native-skia, Expo SDK 58) and anything that needs a real device.

> **How to use this brief.** Section 2 is the bar and where the app stands. Sections 4 to 9 are the design prompt: Liquid Glass, motion, haptics, the signature interaction for each tool, reading support, and assets. Section 13 is the build plan. Paste sections 4 to 9 into a design tool or a coding agent as the prompt.

## 0. Read this first

This is the prompt for a design and motion overhaul of calcCalc. It is written to be handed to a designer, a design tool, or a coding agent. It has three jobs: say what "good" means for an app at this level, measure the current app against it, and specify what to build.

It was written by a Python script from plain data (scripts/design-brief/), not by a generative model at build time. Every factual statement is one of four kinds, and the brief marks which: **repo fact** (read from the code on 2026-12-18, with file and line), **sourced** (from an official page or a published report, with its URL), **computed** (calculated by the build script), or **judgement** (a design opinion, labelled as one).

> **About the benchmark** The owner asked for a baseline: what an app that earns around $10,000 a month would have, checked against calcCalc. No source in this research publishes what such apps contain, so this brief does not claim to know it. The bar in section 2 is built instead from sourced standards (Apple, WCAG, RevenueCat data, the best-known interaction writing), and each item says where it comes from. It is a floor, not a forecast. Revenue is not promised anywhere in this document.

### The direction in one paragraph

Keep the palette and the fonts, which are good. Change how they are used. The interface should feel like it was made for iOS: Liquid Glass on the floating layer, springs that carry velocity, haptics that match what the eye sees, and sheets that move like sheets. Every tool should have one interaction that teaches while it works: the ruler that measures, the fraction that visibly cancels, the argument that visibly flows from premises to conclusion. Reading support for dyslexia should be built in, not bolted on. The look stays printed and hand-made; the behaviour becomes physical and native.

## 1. What the owner asked for

- The palette and fonts stay. The implementation of them feels static and does not feel like an iOS app.
- Every tool and every interaction becomes interactive, including rulers that move and animate.
- Expand the Lab and the logic tool so they teach: how modus ponens works, shown, not only stated.
- Show cancelling in fractions (for example 10 over 20 times 2 over 5 cutting down to 1 over 5), and use that to help people with dyslexia.
- More visual assets, shaders relevant to the design, touch response, motion graphics and animation.
- It must still be helpful first. The visuals should be good enough that people stay.
- Check every interaction against the standard of an app that earns well: latest iOS look, motion, liquid glass, animated rulers.
- Write the prompt first, with Python, about 20 pages. Then implement it. Use Figma, Adobe, shaders, palettes and image tools where they help.

Two of these need an honest note now. Adobe: the Adobe connector in this session offers outpainting, edits, fonts and Express export, but not text-to-image generation (its own documentation lists generative image creation as unavailable). Figma: shaders, vector illustration and file creation are available. Image generation is available through the ElevenLabs connector. Section 9 sets out which tool makes which asset.

## 2. The bar: a rubric for a premium iOS utility

Each row is one check. Status is calcCalc today, taken from the code audit (repo fact) and marked pass, partial or fail. Source says where the standard comes from. Nothing here has been felt on a device: press timing, haptic strength and sound quality are read from code only.

| # | Check | Source of the standard | calcCalc today |
|---|---|---|---|
| 1 | Frequent interactions (digit keys) carry little or no decorative motion | Apple HIG Motion: avoid adding motion to UI interactions that occur frequently | Partial: 3 pt over 50 ms press on every key (tokens.ts:173) |
| 2 | Motion never makes people wait; typing ahead works during an animation | Apple HIG Motion: let people cancel motion; do not make them wait | Unknown on device; the 180 ms land must not block input |
| 3 | Result and error are readable at the end state with motion off | Apple HIG Motion: make motion optional | Partial: invalid "=" shows nothing (calculator.tsx:81-90) |
| 4 | Reduce Motion respected, repetitive motion stopped | Apple HIG Accessibility (Cognitive); Reanimated accessibility guide | Pass in design (useQuiet, useReducedMotion in Motion.tsx:12-28) |
| 5 | Springs for anything interruptible; bounce at most about 0.4 | Apple WWDC23 "Animate with springs" | Fail: spring token defined but no withSpring call exists |
| 6 | One haptic per visible event; matched in sharpness to the animation | Apple HIG Playing haptics | Partial: "=" fires two haptics (Key.tsx:32 and calculator.tsx:84) |
| 7 | Notification haptics only for outcomes (success, error), not ordinary keys | Apple HIG Playing haptics | Pass in design; verify on device |
| 8 | A way to turn haptics off | Apple HIG Playing haptics: avoid overusing haptics | Not found by the audit; confirm in Settings |
| 9 | Native controls keep native haptics; no doubled haptics | Apple HIG Playing haptics | Custom controls throughout; selection rows use the wrong kind (feel.ts:7-9, Press.tsx:47-50) |
| 10 | Liquid Glass on the functional layer only, never the content layer | Apple HIG Materials | Fail: expo-glass-effect installed, not imported anywhere |
| 11 | Glass used sparingly; clear variant only over rich backgrounds | Apple HIG Materials | Not applicable yet |
| 12 | Respect Reduce Transparency and Increase Contrast for glass | Expo docs: GlassEffect; HIG Materials | Not applicable yet |
| 13 | Sheets slide, have a grabber, and dismiss by drag | iOS convention; judgement | Fail: Sheet opens with a fade, no drag (Sheet.tsx:27) |
| 14 | Selection changes animate (pill fill, tab underline, switch knob) | Judgement; HIG: realistic feedback motion | Fail: all snap (Pill.tsx:34, index.tsx:174, :221) |
| 15 | Gestures: swipe back, swipe to delete, drag where the object invites it | HIG: follow people's gestures | Fail: gesture-handler installed, 0 imports |
| 16 | A delete key or a swipe to delete in an entry field | Utility convention; judgement | Fail: no delete key, KeyDef "del" unused (calculator.tsx:29) |
| 17 | Every result lands once, the same way, on every screen | Judgement | Partial: only calculator and discrete use Land |
| 18 | Designed empty states with a one-tap example | Judgement | Partial: ModuleHeader auto-fill exists; cooking and build have none |
| 19 | Locked features show their value before asking for money | Apple guideline 3.1.2(c): describe what the user gets before asking | Partial: lab shows a bare Locked view (lab.tsx:254-255) |
| 20 | Paywall states price, period and what happens after a trial | Apple guidelines 3.1.2(a), (c) | Pass in copy; button says "continue" (paywall.tsx:118) |
| 21 | Restore Purchases reachable on the paywall and in Settings | Apple StoreKit documentation; guideline 3.1.1 | Partial: paywall only; Settings has none |
| 22 | Purchase success is a moment (confetti, haptic) | Judgement; docs/DESIGN.md section 6 promises it | Fail: no confetti, no success haptic (paywall.tsx:53-58) |
| 23 | Sound honours the silent switch and is optional | Judgement | Partial: playsInSilentMode false (sound.native.ts:23) |
| 24 | Touch targets at least 44 pt | Apple HIG; WCAG 2.5.8 minimum 24 pt | Pass: geometry.hit = 44 |
| 25 | Text contrast 4.5:1, large text and controls 3:1 | WCAG 2.2 criteria 1.4.3 and 1.4.11 | Computed in section 10; see failures |
| 26 | Keyboard matches the input (fractions, lengths, money) | Judgement | Fail: Field has no keyboardType (Field.tsx:17-46) |
| 27 | Screenshots and previews show motion where the product moves | Judgement; section on store | Pending the store research |
| 28 | Docs describe the code (design doc matches tokens) | Judgement | Fail: docs/DESIGN.md says 70 ms and confetti; code says 50 ms and none |

Score: of 28 checks, 4 are a clear pass, 9 are a clear fail, 11 are partial or unverified on a device, and 4 cannot be scored yet (glass, contrast, store). The fails are the work in this brief. Most are small, and several are the same change in one shared component, which is why the plan in section 13 is organised by shared component first and screens second.

## 3. The app as audited

These are repo facts from a read-only audit of every screen and shared component on 2026-12-18, with file and line for each finding. They are the baseline the redesign changes.

### The shared layer: where static comes from

| Finding | Evidence | Consequence |
|---|---|---|
| The zine identity is entirely static: hard shadows (card 5, key 3, pill 2) change only through one "sink" on press | tokens.ts:130-137; Card.tsx:15-39; Press.tsx | The one distinctive device never moves. Animating the shadow offset itself is the cheapest bold move. |
| motion.spring and confettiPixels are defined and never used; no withSpring call anywhere | tokens.ts:171-180; grep over app/ and src/ | No physical release exists. Every motion is a fixed-time tween. |
| Press fires on release; Key fires on touch-down | Key.tsx:32; Press.tsx:50 | Keys and other controls feel different. "=" can buzz twice. |
| Selection rows use the default "open" haptic instead of "select" | feel.ts:7-9; Press.tsx:47-50; index.tsx:210 | Choosing a colourway or language feels like opening a door. |
| Pill, tab underline, calm knob, swatch selection change instantly | Pill.tsx:34; index.tsx:174, :221 | State changes read as cuts, not as the thing moving. |
| Sheet opens with a fade; no slide, no grabber, no drag | Sheet.tsx:27, :35, :37-47 | Four sheets (share, switcher, how-it-works, why) all feel un-iOS. |
| Art and Screen primitives have no motion | Art.tsx:8-23; Screen.tsx | Drawings do not arrive; titles do not settle. |
| Field has no keyboardType; cooking duplicates Stepper without announcements | Field.tsx:17-46, :54; cooking.tsx:44-53 | Wrong keyboards for fractions and lengths; accessibility differs per screen. |
| Share exists on calculator, money and discrete only | ShareCard.tsx; per-screen | Cooking, build, school and lab results cannot be shared as pictures. |
| correct.mp3 is loaded and never played; seven sound clips have not been auditioned | sound.native.ts:5-10, :38-44; assets/sounds/README.md | Sound is mostly off; licence unconfirmed. |
| SHOT_STILL freezes motion in screenshot builds unless ?motion=1 | Motion.tsx:9; shot/params.ts:18-21 | Store captures of motion need that flag or show still frames. |

### Screen by screen: what moves today

| Screen | Moves today | Static or missing |
|---|---|---|
| Home | Tile stagger on enter; tile wobble 3 degrees every 2600 ms; press sink | Tab underline snaps; calm knob snaps; locked rows lead to a bare screen; three different calm controls |
| Calculator | Land on the answer after "="; success haptic | No delete key; invalid "=" shows nothing; Art is removed with a cut; fraction toggle has no visible on or off; "3+" shows danger text while typing |
| Money | Pills select with a sink | Split result updates per keystroke with no land; explanation hidden in everyday mode; example swap is a jump |
| Cooking | Nothing | No Enter, Land, haptic; no empty state; unknown density marked with an asterisk |
| Build | Nothing | No keyboard type; no quote or foot keys; no land; no ShareLink; no ruler |
| School | Nothing | Answer card static; steps are a wall of text; no ShareLink; no cancellation drawn |
| Lab | Nothing | All result cards static; locked view has no preview; matrix cells static |
| Discrete | Land on verdict in a fixed box (the best pattern in the app) | Lit table row changes with no transition; no premise-to-conclusion flow |
| Paywall | Opacity change while buying | No success moment; generic "continue"; features are text with no colourway preview; links without press feedback |
| Onboarding | Logo auto-advances after 3000 ms; skip on tap | Dots and steps do not animate; Next advances without a choice |
| Settings | Swatch selection border | No restore purchases; hard-coded ink colour at three places |

> **The most useful single fact** Discrete already has the right pattern: a result that lands in a fixed-size box so the layout never jumps. Copy it to every result card. Then the audit's "no motion on results" finding on cooking, build, school, lab and money closes with one shared component.

## 4. Feeling like an iOS app: Liquid Glass

Liquid Glass is the material Apple introduced with iOS 26. The owner asked for it. What follows is what Apple says and what the installed package can do, because the zine look and Liquid Glass pull in different directions, and the brief has to decide where each one lives.

### What Apple says (sourced)

From Apple's Human Interface Guidelines, Materials page (https://developer.apple.com/design/human-interface-guidelines/materials), read 2026-12-18:

- "Liquid Glass forms a distinct functional layer for controls and navigation elements, like tab bars and sidebars, that floats above the content layer."
- "**Don't use Liquid Glass in the content layer.**" Use standard materials for the content layer. The exception is a transient interactive control in the content layer, such as a slider or toggle, which takes a glass look while it is being used.
- "**Use Liquid Glass effects sparingly.**" Limit them to the most important functional elements. Overuse in several custom controls distracts from the content.
- "**Only use clear Liquid Glass for components that appear over visually rich backgrounds.**" The regular variant is the default.
- Liquid Glass changes with system settings, including reduced transparency and increased contrast.

### What the package does (sourced)

expo-glass-effect 58.0.6 is installed. From its documentation (https://docs.expo.dev/versions/latest/sdk/glass-effect/):

- GlassView renders the native effect through UIVisualEffectView. It is available on iOS 26 and above and falls back to a regular View elsewhere.
- Props: glassEffectStyle (clear, regular, none, or a config with animate and animationDuration), tintColor, isInteractive, colorScheme (auto, light, dark).
- GlassContainer merges nearby glass views, with a spacing value for when they begin to affect each other.
- isLiquidGlassAvailable() reports whether the compiled app can use it. It does not detect users who limited the effect; check AccessibilityInfo.isReduceTransparencyEnabled() for that.
- isGlassEffectAPIAvailable() guards some iOS 26 betas where the API is missing and could crash. Check it first.
- Apple does not recommend opacity below 1 on a glass view; the docs give a Reanimated workaround that toggles the style to none.

### Decision: where glass lives in calcCalc (judgement)

The zine identity (paper, ink outline, hard shadow, square corners) belongs to the content layer: cards, keys, results. Apple says not to put glass there, so it will not be. Glass belongs to the functional layer that floats above the content. That layer is small in this app, which suits "sparingly":

| Element | Layer | Treatment | Why |
|---|---|---|---|
| Module switcher and back control (ModuleHeader) | Functional | Regular glass capsule floating over the content; the text "back to home" becomes a glass chip with an arrow | Plain text back link is the audit's own finding (ModuleHeader.tsx:41-48) |
| Bottom action bar on results (share, steps, copy) | Functional | GlassContainer holding three round glass buttons that merge as they approach; isInteractive on | Gives the share row presence without changing the card |
| Sheets (share, how-it-works, why) | Functional | Sheet panel keeps paper; its grabber and top toolbar use regular glass | Sheets slide and drag; the glass is the handle, not the body |
| Space tabs (everyday, study) and the calm switch | Transient control | Glass appears under the knob while it is touched and fades back to the zine pill when released | Matches Apple's exception for toggles and sliders |
| Paywall plan chooser | Content over a rich background | Clear glass over the live colourway swatch strip behind it | The one place a rich background exists |
| Keys, cards, results, pills, the checkered strip | Content | No glass. Zine paper, ink and hard shadow, unchanged | Apple: no glass in the content layer |

### Rules

1. Glass is only drawn when isLiquidGlassAvailable() and isGlassEffectAPIAvailable() are both true and Reduce Transparency is off. In every other case the same element is a flat paper chip with an ink outline and a hard shadow. The flat version is the zine version and must look finished on its own.
2. Glass tint follows the colourway accent at low strength. It never carries text; text sits on the chip in ink.
3. No more than four glass elements on one screen.
4. On iOS 25 and earlier, and on web, the app looks like today's app with the new motion. Nothing breaks.
5. The first build with glass is tested on a real iOS 26 device with Reduce Transparency on and off. This brief does not claim how it looks until that is done.

> **Honest risk** The hard-shadow, square-corner zine style and rounded translucent glass can clash when they touch. The brief keeps them on different layers on purpose. If a device test shows the glass chip clashes with the strip or the cards, the fallback is the flat chip everywhere, and the app is still correct.

## 5. Motion system, corrected by the sources

The first version of this brief proposed more motion on keys. The research reverses that for the most frequent interaction. Apple's guidelines say to avoid adding motion to interactions that occur frequently, and two well-known interaction writers (Emil Kowalski, Rauno Freiberg) say the same from experience: removing motion from the core loop made their tools feel faster. A calculator's digit key is the most frequent interaction there is. So the motion system is split by frequency, and the richest motion goes where it is rare and meaningful.

### Sourced facts the system is built on

| Fact | Source (read 2026-12-18) |
|---|---|
| "Don't add motion for the sake of adding motion." "In apps, generally avoid adding motion to UI interactions that occur frequently." | Apple HIG, Motion: developer.apple.com/design/human-interface-guidelines/motion |
| "Let people cancel motion"; do not make people wait for an animation, especially one they will see more than once. | Apple HIG, Motion |
| "Make motion optional"; never the only way to communicate important information. | Apple HIG, Motion |
| Brief, precise feedback animation feels lightweight. Apple publishes no millisecond values. The app's 50, 90, 160 and 180 ms are design choices, not Apple numbers. | Apple HIG, Motion |
| With Reduce Motion on, reduce automatic and repetitive animation, including zooming, scaling and peripheral motion; tighten springs to reduce bounce; avoid animating depth changes. | Apple HIG, Accessibility (Cognitive) |
| A spring "uses just 2 parameters: duration and bounce." When unsure, use bounce 0. About 15% bounce is barely noticeable; 30% is noticeably bouncy; be cautious above about 0.4. Springs keep velocity when interrupted; timing curves do not. | Apple WWDC23 "Animate with springs": developer.apple.com/videos/play/wwdc2023/10158 |
| Material 3: short durations are 50, 100, 150, 200 ms; medium 250 to 400 ms. Effects motion (colour, opacity) sits at about 150 to 200 ms, spatial motion at about 350 to 500 ms. M3's current system is spring-based and the fixed-duration tokens are legacy. | m3.material.io/styles/motion |
| UI animation should generally stay under 300 ms; "the best animation is sometimes no animation." This is an essay heuristic with no measured data. | Emil Kowalski, emilkowal.ski/ui/7-practical-animation-tips and /you-dont-need-animations |
| "I removed motion from core interactions and suddenly felt like I was moving much faster." Repeated animation becomes cognitive burden by the hundredth viewing. Great interactions are interruptible. | Rauno Freiberg, rauno.me/craft/interaction-design |
| Reanimated 4: withSpring and withTiming return their target immediately under Reduce Motion; layout, entering and exiting animations jump to their endpoints. useReducedMotion is a snapshot taken when the app starts. | docs.swmansion.com/react-native-reanimated/docs/guides/accessibility |
| React Native: AccessibilityInfo.isReduceMotionEnabled() and the reduceMotionChanged event track the setting. The docs do not state the iOS mapping outright; confirm on a device. | reactnative.dev/docs/accessibilityinfo |

### Three tiers of motion (judgement, built on the facts above)

| Tier | What | Rule | Examples |
|---|---|---|---|
| 1: instant | Digit, operator, delete and AC keys | A press state only: the 3 pt drop into the shadow in 50 ms with no bounce and no scale. No spring on digits. One light haptic on touch-down. Never waits. | The keypad on every screen |
| 2: settle | State changes and selection | One spring, bounce at most 0.15, about 200 ms. Interruptible. Selection haptic where the choice changes. | Pills, tabs, knobs, swatches, steppers, example fill, colourway change |
| 3: tell | Results, sheets, screen arrivals, teaching moments | Springs with up to 0.3 bounce, 250 to 450 ms, may travel, may run once per task. Always skippable by tapping; always correct at the end state with motion off. | Answer travel, receipt print, ruler measure, fraction cancel, argument flow, paywall confetti |

| Interaction | Today (tokens) | Proposal | Why |
|---|---|---|---|
| press (digits, operators) | translate 3 pt, 50 ms; nudge 2; bounce 0.25 | Tier 1. Keep 3 pt over 50 ms, remove the bounce on digits, one light haptic on touch-down. No spring. | Apple: avoid motion on frequent interactions. Kowalski and Freiberg: removing motion from the core loop made tools feel faster. |
| release / settle | 90 ms then settle 60 ms | Tier 2. One settle spring (bounce at most 0.15, about 200 ms) for pills, tabs, knobs, swatches, steppers. | Springs keep velocity when interrupted; timing curves do not (WWDC23). Bounce above about 0.4 is discouraged. |
| enter | rise 10 pt, 160 ms, stagger 45 ms, max 8 | Keep for lists and arrivals; ease-out. Reuse for receipt lines and step reveals. | Sits in the 150 to 200 ms effects band in Material 3; under the 300 ms heuristic. |
| land (answer) | scale 1.08, 180 ms | Tier 3. The tell spring with travel from the expression line; a fixed-size result box; fade only under Reduce Motion. | Apple names scaling among motions to reduce under Reduce Motion. A fixed box keeps the layout still. |
| wobble | 3 degrees every 2600 ms | Keep on drawings. Stop under Reduce Motion and when off screen. Never rotate digits. | Apple: reduce repetitive animation under Reduce Motion. WCAG 2.3.3 asks that interaction motion can be disabled. |
| shadow offset (new) | Static; one sink on press | Animate the hard shadow: card 5 to 8 when lifted, key 3 to 0 when pressed, lock 2 to 5 when unlocked. Stays hard, never blurred. | The audit calls the static shadow the distinctive device that stays flat. Depth by distance keeps the zine look. |
| spring token | damping 14, stiffness 220, mass 0.8; never used | Replace with two named springs, settle and tell, tuned by hand on a device and recorded as tuned. | No verified conversion exists from Apple's duration and bounce to Reanimated parameters. |
| haptics | Key down fires an impact; "=" fires a second notification; selection uses "open" | One haptic per event: impact on key, selection on choices, notification only for success and error. A Haptics setting. | Apple: avoid overuse; match each haptic to one visible event; use system patterns for their documented meaning. |

> **Two corrections to the first version** First, digit keys no longer get a spring or overshoot; that was the case Apple's sentence targets. Second, the app's existing spring token (damping 14, stiffness 220, mass 0.8) is not on Apple's duration-and-bounce scale, and no verified conversion to Reanimated parameters was found. Define two named springs, settle and tell, tune them by hand on a real device, and record the final numbers in tokens.ts with a note that they are tuned, not derived.

### The animated shadow: the bold move that stays on brand

The zine look is defined by a hard offset shadow that never blurs. Today the shadow never moves except for one sink on press. The audit calls this "the distinctive move that stays flat". The proposal: animate the offset itself. A card rests at 5 pt; lifts to 8 pt when picked up (drag, long press, or being the answer); a key rests at 3 pt and drops to 0 when pressed and springs back; a Pro lock card sits at 2 pt until unlocked, then rises to 5 pt. The shadow stays hard and black (or the theme's shadow colour), so nothing becomes soft. Depth is shown by distance, as in a stack of printed cards. Reduce Motion: the offset changes without travel.

### Tokens to add (judgement; tune on device)

```
motion.tier1 = { translate: 3, durationMs: 50 }               // keys: no spring
motion.settle = { spring: tuned, bounce: <= 0.15, approxMs: 200 }  // state changes
motion.tell   = { spring: tuned, bounce: <= 0.30, approxMs: 250-450 } // results, sheets
motion.shadow = { rest: {card: 5, key: 3, pill: 2}, lift: {card: 8, key: 5} }
motion.skip   = tap anywhere or type the next key cancels a tier-3 motion
```

## 6. Haptics and sound

Haptics are the part of "feels like an iOS app" the eye cannot judge. Apple's guidance is clear and short, and the audit found the app breaks two of its rules.

### Sourced rules (Apple HIG, Playing haptics; Apple UIKit documentation)

- Avoid overusing haptics. A haptic that is right occasionally becomes tiresome when frequent. Prefer short haptics for discrete events.
- Build a clear causal link between each haptic and the action. Match the intensity and sharpness of the haptic to the animation it accompanies.
- Use system patterns for their documented meaning: notification success and error report outcomes; impact is a physical metaphor for a collision or snap; selection reports a change among discrete values.
- Native switches, sliders and pickers already play haptics. Do not add a second one.
- UIFeedbackGenerator documents prepare(): call it ahead of an expected haptic, for example at touch-down. Apple publishes no latency figure.

### Event map (proposal)

| Event | Haptic | Visual | Sound | Fixes |
|---|---|---|---|---|
| Digit, operator key down | Impact, light, once, prepared at touch-down | Tier 1 press | Optional click, default off | Keeps Key.tsx:32 timing |
| Delete key | Impact, light | Tier 1 press; last token drops out | Same click | Adds the missing key |
| "=" with a valid result | One notification-success or one medium impact, not both | Answer travel and land | Success clip after audition | Removes the double buzz (Key.tsx:32 plus calculator.tsx:84) |
| "=" with an invalid expression | Notification-error, once | Error line appears, key shakes 2 pt | None | Gives invalid "=" a reason (calculator.tsx:81-90) |
| Choose a pill, tab, swatch, language, plan | Selection | Tier 2 settle | None | Fixes the default "open" kind (feel.ts:7-9) |
| Step through ruler ticks, stepper values | Selection per tick, rate-limited | Cursor snaps | None | New |
| Open a sheet | None | Slide with grabber | None | Sheet.tsx:27 |
| Cancel a factor pair in a fraction | Selection once per pair | Pen stroke | None | New |
| Purchase success | Notification-success | Pixel confetti, 36 squares (motion.confettiPixels) | Success clip | DESIGN.md promises it; code lacks it |
| Locked row tap | Selection | Row presses; paywall or preview sheet opens | None | index.tsx:109-120 |

### Settings and silent mode (judgement)

- Add one row in Settings: Haptics (on or off). Apple's "avoid overusing" is a reason to let people turn them off.
- Add one row: Sounds (off by default until the clips are auditioned). Decide whether sound plays with the silent switch on. Today playsInSilentMode is false (sound.native.ts:23), so sound is silent when the switch is on; keep that, and say so in the row.
- Audition all seven clips on a device before wiring any; confirm their licence before release (assets/sounds/README.md).

## 7. Signature interactions: every tool teaches

This is the part where the app becomes different. Each tool gets one interaction that does the work and shows why it works. They are tier-3 motion: rare, meaningful, skippable. Each is tied to code that already exists, so most are presentation over real engine output, not new maths.

### 7.1 The living ruler (build)

The build tool converts and adds inches and feet. Today it is two text fields and a result card. The ruler makes it a measuring instrument.

- **What the user sees:** a horizontal ruler across the top of the result, ticks at 1, 1/2, 1/4, 1/8, 1/16 with taller ticks at larger fractions, in ink on paper. The entered length is a bracket from 0 to the value; the end of the bracket is a draggable cursor.
- **What moves:** typing a length draws the bracket in 300 ms ease-out, ticks first then the bracket. Dragging the cursor snaps to the chosen precision and fires one selection haptic per tick crossed, rate-limited so fast drags do not buzz continuously. The readout above the ruler updates as a mixed fraction.
- **Adding:** two lengths lay end to end as two coloured segments; the second slides to join the first and the total bracket spans both, then the readout lands. Subtracting slides the second segment back over the first and the remainder stays.
- **Zoom:** a pinch or a precision pill (1/8, 1/16, 1/32) rescales the ticks with a settle spring. Only ticks inside the visible window are drawn.
- **Rounding made visible:** when the exact value falls between ticks, a small hand-drawn arrow points to the nearest tick and the label says rounded to 1/16. The engine rounds to nearest with ties away from zero (src/engine/length.ts, formatFeetInches).
- **Reduce Motion:** bracket and total appear without travel; the cursor still drags, since direct gesture tracking is a recommended reduction, not a violation.
- **Accessibility:** the ruler is decorative to VoiceOver; the readout carries the value; adjustable role with increment and decrement for the cursor.
- **Performance:** SVG with the visible ticks only (about 40 elements); Reanimated shared values drive the bracket on the UI thread.

### 7.2 Cancelling that you can see (school, and everywhere a fraction simplifies)

**Interpretation to confirm:** the owner described "cutting", for example a fraction like 10 over 20 times 2 over 5 reducing to 1 over 5 by crossing out common factors. This brief reads it as visible cancellation of common factors. If a different "cutting" was meant, section 7.2 is the one to change.

- **The engine already knows:** fractionSteps() emits a simplify step with the gcd (src/engine/school.ts:10, :59-63). The interface draws it; it does not compute it.
- **Frame 1: factor.** Each numerator and denominator splits into prime factors as small tiles: 10 becomes 2 times 5; 20 becomes 2 times 2 times 5. Tiles of the same value share a colour and a shape (circle, square, triangle) so matching never relies on colour alone.
- **Frame 2: pair.** Matching tiles above and below the line are joined by a short line; selection haptic once per pair.
- **Frame 3: cut.** A hand-drawn pen stroke crosses out each pair in 160 ms, with the zine wobble; the struck tiles fade to 30%.
- **Frame 4: close up.** Remaining tiles slide together, the fraction line re-draws, and the reduced fraction lands. Where the gcd is 1 the app says it is already in lowest terms and plays nothing.
- **User control:** tap to advance one pair at a time (the default for the reading-support mode in section 8) or hold to play through. Tap anywhere skips to the end state.
- **Reuse:** the same component shows simplify in calculator working lines, in cooking ratios, and in money splits where a fraction appears.
- **Reduce Motion:** the four frames become four static panels the reader steps through.

### 7.3 Modus ponens and friends, shown (discrete)

The logic tool already names argument forms: modus ponens, modus tollens, hypothetical syllogism, disjunctive syllogism and contraposition, plus the two slips affirming the consequent and denying the antecedent (src/engine/logic.ts:226-230). checkArgument() returns every case, the rows where all premises hold, and any counterexamples. The interaction turns that into a picture.

- **Premise cards:** each premise is a paper card with its own hard shadow. "If it rains, the ground is wet" and "It rains" sit side by side with the conclusion card below, dashed until proven.
- **The flow:** a token (a small filled dot in the accent colour) enters the first premise at P, runs along the arrow to Q, and arrives at the conclusion card, which fills solid and lands. Each step takes about 200 ms and can be tapped through one at a time.
- **The reason:** under the cards a one-line caption names the rule in plain words: "If P then Q. P is true. So Q." The name modus ponens appears in a script (Caveat) margin note.
- **Why it is valid:** a mini truth table lights only the supporting rows (the rows where every premise is true) and shows that the conclusion is true in each. This is exactly checkArgument().supporting.
- **When it fails:** for a slip such as affirming the consequent, the token reaches a fork, and a counterexample row lights red-coral with the words "this case breaks it". The verdict card says the argument does not follow and offers the nearest valid form.
- **Try it:** every form has a one-tap example (the app already supports examples in ModuleHeader) and a "change one thing" control that flips P or Q so the learner sees validity hold or break.
- **Reduce Motion:** the flow becomes a numbered list of three steps with the same captions.

### 7.4 The answer travels (calculator)

After "=", the typed expression stays on the expression line and its value travels to the result line as a shared element: the digits rise 12 pt, scale to the result size, and land with the existing 1.08 scale. The fraction form lands exact first; the decimal rolls in beneath. Typing the next key cancels the animation at once (Apple: do not make people wait). An invalid "=" shakes the result line 2 pt and shows the error words; it never fails silently. A delete key (the unused KeyDef "del") is added beside AC.

### 7.5 Cooking: a measuring cup that fills

Scaling a recipe changes quantities. Each line shows a small cup or spoon drawn in SVG whose fill rises to the quantity as the factor changes; the number rolls on the same spring. Cups to grams shows the density source as a pill tag next to the number, replacing the asterisk the audit flagged (cooking.tsx:115).

### 7.6 Money: the receipt

Tip, split and discount show their working as a receipt that prints one line at a time, 45 ms apart (the existing enter stagger), a perforated edge at the bottom, and the total landing in the fixed-size box the discrete tool already uses. Split shows each share as a coin that drops into a slot per person. The explanation line is shown in everyday mode, not only in study (money.tsx:44).

### 7.7 Lab: graph with a pen, sieve with a grid

- **Calculus:** a plotted function draws as a stroke over 600 ms; the derivative draws in the accent colour beneath it; tangent and area highlights fade in.
- **Primes:** a number grid in which composites cross out multiple by multiple, the sieve of Eratosthenes, so the learner sees why primes are what is left.
- **Matrices:** cells ripple row by row when a product is computed (the audit calls the matrix grid "a natural place for a stagger").
- **Locked state:** one free example per tool (canOpenTask already allows it) so the value shows before the paywall.

### 7.8 Colourway change as a print run

Choosing a colourway spreads the new accent ink from the tapped swatch across the screen in 350 ms like an inked roller, then settles. Pro colourways carry a seal mark on the swatch; a locked tap lifts the swatch card and opens the paywall already showing that colourway.

### 7.9 Paywall: proof, not a list

The paywall shows the five Pro colourway swatches as the first feature (the audit: they are the clearest visual proof of value), the selected plan's price and period on the button, an in-progress state while buying, and, on success, the pixel confetti from docs/DESIGN.md with a success haptic. Section 11 holds the sourced conversion practice.

## 8. Reading support, including dyslexia

The owner asked for dyslexia support. The honest position: some guidance is well established and some is contested. Build the established parts as defaults for everyone, and the contested parts as choices a person can switch on, with no claim that they work for everyone.

### Sourced guidance

- The British Dyslexia Association's employer guide advises, for documents, a dark blue font of at least 12 pt in a sans-serif such as Century Gothic (https://cdn.bdadyslexia.org.uk/uploads/documents/Downloadable-Guides/British-Dyslexia-Association-Guide-for-Employers.pdf). This is guidance for printed handouts, not a study of apps.
- WCAG 2.2 criterion 1.4.12 (Text Spacing, level AA) requires content to survive line height of 1.5 times the font size, paragraph spacing of 2 times, letter spacing of 0.12 times and word spacing of 0.16 times without losing content (https://www.w3.org/TR/WCAG22/). The app should survive these values, because they are what a reader may impose.
- The font-specific and overlay-specific evidence is not verified in this research. Several popular articles recommend particular fonts and spacing; they are not primary sources and are not cited here.

### Reading support: what to build

| Option | Default | What it does | Note |
|---|---|---|---|
| Step at a time | Off; on in reading-support mode | School steps, fraction cancelling and argument flow advance by tap, one step per screen region, with a step count | Reduces how much is on screen at once; the cancel animation is itself a visual aid |
| Roomier text | Off | Line height 1.5, word spacing up, paragraph spacing 2 times, letter spacing 0.12 em on body text only | Matches WCAG 1.4.12 values; digits stay on the fixed-width face |
| Reading font | Off | Swap body text to a plain sans-serif. Candidates are fonts with open licences; the licence of any font is confirmed before it is bundled | Not verified that any one font helps; offered as a choice |
| Place-value colour | Off | Colour and position mark ones, tens and hundreds; digits are never distinguished by colour alone | Helps keep columns aligned |
| Tinted paper | Off | A choice of paper tint behind text (cream, pale blue, pale green), always passing contrast | Evidence is mixed; offered as a choice |
| Read it to me | Off | A speaker button on results and steps that reads the working aloud using the system voice | The VoiceOver strings already exist for several screens; a speech dependency may be needed and is not installed |
| Look-alike help | On | Digits that are commonly confused (6 and 9, 2 and 5, 3 and 8) are set larger in results and never rotated in animation | A rule of the motion system: no rotation of digits |

> **Cancelling is the dyslexia feature** Showing two matching tiles being struck through is a spatial picture of what the symbols mean. It does not depend on reading a string of digits correctly. That is why section 7.2 is the heart of this part, and why the step-at-a-time control is a first-class setting, not a hidden one. Whether it helps any particular reader is something to ask real users, not a claim made here.

## 9. Assets, shaders and the tool pipeline

The brief asks for more visual assets and shaders that suit the design. Which tool can make what was checked in this session, not assumed.

| Tool | What it can make here | Status | Use in calcCalc |
|---|---|---|---|
| Figma shaders (create_shader, update, list, get) | Shader effects and fills in the user's Figma library; a plan with a full seat exists | Available; the figma-shaders skill must be loaded first | Design and preview paper grain, halftone fades, a riso misregistration effect, and a glass-like refraction; the shader source is a reference, not shipped code |
| Figma vector illustration | Icons and spot illustrations as editable vectors; uses Figma AI credits | Available | Module art refresh, ruler and cup drawings, seal mark, empty states; exported as SVG for react-native-svg |
| Figma file and Make-style prototyping, export video | Frames and a keyframe timeline exported as an MP4 | Available for Figma Design files | A motion reference for each signature interaction, and the store preview video |
| Image generation (ElevenLabs connector) | Images from a prompt; uses credits | Available | Paper grain tiles, texture plates, store hero backgrounds; each reviewed before use; licence terms confirmed |
| Adobe Express and fonts | Express export of fixed-canvas designs; font search and kits; outpainting; background removal and crop | Available. Text-to-image generation is listed as unavailable here | Store graphics layout; font browsing for the reading-support option; extending art to the store aspect ratios |
| Photoshop, Firefly | Not reachable from this session | Not available | Owner can use them directly; the assets list below says what to ask for |
| expo-linear-gradient | Gradient fills, sheens, hairlines (in the SDK 58 bundle, MIT) | Not yet used; the owner asked for gradients, so this is the first step | Default for every gradient. Static tiles for grain and halftone, made in Figma or Photoshop, go on top |
| @shopify/react-native-skia v2 (2.14.0, pinned by SDK 58) | Small SkSL grain or press-ripple shader | Not installed. Needs a development build; Expo Go support is unverified | Second step, only if the static tiles are not enough. Skia v3 needs a dev build and Android Vulkan, so defer it |

### Asset list

| Asset | Format | Where used | Made with |
|---|---|---|---|
| Paper grain tile, 256 by 256, seamless | PNG, low contrast, under 60 KB | Under cards and the page background, at 6 to 10% opacity | Generated image reviewed by eye, or a Figma shader rendered to PNG |
| Halftone gradient strip | SVG pattern | Card edges, paywall header, store art | Figma vector |
| Riso misregistration plate | Two SVG layers offset 1 pt | Titles and share cards; static, never animated | Figma |
| Ruler, measuring cup, spoon, coin, receipt edge | SVG | Build, cooking, money | Figma vector illustration, hand-edited |
| Tile shapes (circle, square, triangle) for factors | SVG | Cancelling and logic | Hand-drawn in code |
| Seal mark for Pro | SVG | Pro swatches, locked rows, paywall | Figma vector |
| Confetti pixel | 1 shape, 36 instances | Purchase success | Code; motion.confettiPixels exists |
| Store motion preview, 6 to 12 s | MP4 | Product page | Figma export video from the keyframe prototypes |

### Performance budget (proposal)

- A paper grain tile is a single decoded image, drawn once, never animated. It uses expo-image (installed, unused).
- No full-screen runtime shader on a screen where the user types. Effects that run only run during tier-3 moments, then stop.
- Every effect has a flat fallback that looks finished. Reduce Motion and low-power mode (judgement) use the fallback.
- Measure before adding react-native-skia: record a screen on the oldest supported iPhone and keep the frame rate steady through typing, the answer travel, and a sheet open.

## 10. The palette: keep it, with eight small fixes

The owner likes the palette and fonts. They stay. A contrast check of every colourway against the WCAG 2.2 rules (1.4.3 text 4.5:1, large text 3:1; 1.4.11 non-text 3:1) found failures that are small, invisible to the eye, and cheap to fix. The ratios below were computed twice, once by the research pass and once by the build script, and agree. The table at the end of this section is computed at every build.

| Colourway and pair | Ratio now | Rule | Smallest fix that keeps the look | Ratio after |
|---|---|---|---|---|
| zine: accent #5465F6 on rose fill #ECC7D1 (control edge) | 2.99 | 1.4.11, needs 3 | Accent #5364F6 (one value of green changes) | 3.02 |
| zine: accentInk #3F4FE0 as text on rose fill | 4.01 | 1.4.3, needs 4.5 | Use #3344DE for text on the fill, or use blueDeep | 4.52 |
| blueprint: accentInk #3F4FE0 as text on blue fill #C9D1FA | 4.11 | 1.4.3 | Use blueDeep #2B37B8 (already in the tokens) | 5.97 |
| strawberry: accent #D9577A on rose fill (edge) | 2.44 | 1.4.11 | Accent #D23A63 | 3.02 |
| strawberry: accentInk #B3335A as text on rose fill | 3.86 | 1.4.3 | accentInk #A12E51 | 4.51 |
| mint: accent #3E9A6B on mint fill #D4E7D9 (edge) | 2.69 | 1.4.11 | Accent #3A9064 | 3.03 |
| butter: accent #E5A000 on paper or cream (edge) | 2.11 / 1.99 | 1.4.11 | A saturated amber cannot reach 3:1 on pale paper without turning brown. Keep it as a fill only; the 2 pt ink outline is the boundary; put ink text on it | Ink on amber 7.67 |
| slate: ink text on accent #5B6B7F | 3.16 | 1.4.3 | Put paper-coloured text on the slate accent | 5.13 |

- The 2 pt ink outline on every key and card is itself a boundary with ink-to-fill contrast of 11:1 or more, so most edge failures above are not user-visible failures; they matter where an accent fill is the only boundary (a selected state, a dot, a chart mark).
- Inactive page dots (#DBDFE4 on paper) are 1.26:1. They are exempt if they do not carry the state alone. Show the active dot by size or shape as well as colour (onboarding dots, audit item).
- The existing contrast test covers only ink on fill, so it would not catch the slate failure. Extend scripts/contrast.mjs to assert every pair in this table.
- Owner decision: the fixes change a hex value by two to four steps. If the owner wants the exact sampled colours kept, keep the accent as a fill and never use it as the sole boundary or as text.

### Dark theme and glass

The Carbon theme has its own failures: carbon inactive dots 1.59:1 and the danger fill #5A2A3A on the background 1.60:1. The danger text uses dangerInk, so the fill edge is the only issue. Glass chips (section 4) inherit the system contrast settings; the flat fallback uses ink outlines, which pass.

| Colourway | Fill | Accent | Accent on fill | Accent ink on fill | Ink on fill |
|---|---|---|---|---|---|
| zine | #ECC7D1 | #5465F6 | 2.99 | 4.01 | 11.18 |
| blueprint (Pro) | #C9D1FA | #5465F6 | 3.06 | 4.11 | 11.45 |
| strawberry (Pro) | #ECC7D1 | #D9577A | 2.44 | 3.86 | 11.18 |
| mint (Pro) | #D4E7D9 | #3E9A6B | 2.69 | 5.00 | 13.29 |
| butter (Pro) | #F9F2D3 | #E5A000 | 1.99 | 5.75 | 15.29 |
| slate (Pro) | #D9DEE4 | #5B6B7F | 4.03 | 6.69 | 12.71 |

Computed by build_brief.py from the hex values above with the WCAG relative-luminance formula, and recomputed independently by the research pass; the two agree. Text needs 4.5 (3 for large text); a control boundary or state needs 3. Where a pair fails, the table above gives the smallest fix.

## 11. Conversion: what the sources say

The owner is not asking for a revenue target; this section is the sourced baseline for the paywall. Where a figure is a vendor benchmark or a single case study, it is labelled as such.

### Rules from Apple (sourced; App Review Guidelines, read 2026-12-18)

- 3.1.2(a): an auto-renewing subscription must provide ongoing value and run at least seven days. A free trial must be configured in App Store Connect. No bait-and-switch.
- 3.1.2(c): before asking someone to subscribe, describe what they get for the price. Show price, billing period and what happens after a trial before the purchase button.
- 3.1.2(b): no accidental duplicate subscriptions; the paywall must make switching plans clear.
- 2.3.2 and 2.3.7: store text, screenshots and previews must not mislead about paid content or include prices or trial terms that are wrong.
- Introductory offers: each person can redeem one per subscription group. Put monthly and yearly in one group and design one trial. Re-subscribers see the regular price, so copy must not promise a trial to everyone.
- A visible Restore Purchases control (StoreKit documentation; guideline 3.1.1). This matters more in an app with no accounts: restore is the only way back.

### Reported data (sourced; RevenueCat State of Subscription Apps 2026, published 2026-03-19)

| Reported figure | Source | What it means for calcCalc |
|---|---|---|
| Median day-35 trial-to-paid: hard paywall 10.7%, freemium 2.1% | revenuecat.com/blog/growth/subscription-app-trends-benchmarks-2026 | A hard paywall converts better early. calcCalc is freemium by design (zine free, other colourways Pro); this is a test to run, not a rule to copy |
| Trials of 17 to 32 days: 42.5% median trial-to-paid; under 4 days: 25.5% | same | Longer trials correlate with better conversion across apps. A correlation, not a test on calcCalc |
| About 72% of annual subscribers cancelled in year one in 2026 (56% in 2025); 35% of annual cancellations happen in the first month | same | Annual plans carry early-churn risk; support the first month with real value and a renewal reminder |
| After one year, freemium retains 28% of yearly subscribers and hard paywall 27% | same | Paywall type changes early conversion and churn more than long-term retention |
| A 7-day versus 14-day trial test: 14 days brought slightly more starts but fewer paying users; the team reverted to 7 | revenuecat.com/blog/growth/7-day-trial-subscription-app (found in a search summary; date unconfirmed) | One case. Test trial length; do not copy the average |
| Mojo moved monthly behind "view all plans" and saw a 15 to 20% lift in yearly take-up | revenuecat.com/blog/growth/how-to-increase-your-annual-subscription-uptake | A tested pattern: show yearly as a monthly-equivalent price and lead with it. Check the exact framing before use |
| Case figures such as a paywall moved earlier lifting sign-up-to-trial from 3% to 15% | revenuecat.com/blog/growth/paywall-placement (search summary only) | Self-reported single cases. Treat as hypotheses |

### What the sources do not give

- No utility-specific benchmark for lifetime versus subscription was found. One indie developer's post chose freemium plus a one-time purchase for four utility apps; it is one self-reported case.
- No verified figure for onboarding length. RevenueCat links onboarding length to paywall timing but gives no screen counts.
- The 339-page report itself was not read; figures come from the RevenueCat post and search summaries.

### Paywall design brief (judgement, built on the above)

1. Lead with proof: the five Pro colourways as live swatches that change the paywall's own accent as the user taps them. The colourways are the main Pro feature and the clearest visual evidence of value.
2. One button that names the action and price: for example "Start with Yearly, 24.99 a year" built from the selected offer, never the bare word "continue". The price is read from the store, never hard-coded.
3. Three products on one screen, yearly selected, with the monthly equivalent shown for yearly. A single sentence on how switching plans works (guideline 3.1.2(b)).
4. Restore Purchases visible on the paywall and in Settings.
5. Placement is a test: first locked colourway tap, first locked tool tap, or after onboarding. Start with the first locked tap (a value-first placement) and measure.
6. An in-progress state while buying, a success moment (pixel confetti, success haptic), and a review request only after a success moment, never from the paywall.
7. Show a free example before the lock in Lab and Discrete (canOpenTask already supports it).

## 12. The product page

Sourced from Apple's product page guidance and live fetches of five competitor pages on 2026-12-18. The first screenshot of each competitor was viewed directly. Preview videos could not be confirmed on any page, because a video player does not appear in scraped text; "none" is not claimed for them.

| App | Price model | Subtitle | First screenshot | Observation |
|---|---|---|---|---|
| PCalc | $9.99, tips | The Best Calculator | Dense RPN screen, no caption | Declares Reduced Motion in accessibility. Powerful but unexplained in shot 1 |
| Calcbot 2 | Free, Pro $1.99 | Calculator and Unit Converter | Full-bleed UI, blue operator column, no caption | Description names "Sounds and Animations" as a feature, in text only |
| Numerical3 | Free | The Calculator Without Equal | Bold caption on cream with hand-drawn doodles; live expression | Closest style rival: caption plus one product image; lists Themes, Icons, haptics, 14+ languages |
| Soulver 4 | Free, one-time purchase | Notepad, meet calculator. | Caption over worked examples | Opens the description with a problem, then shows it solved |
| Calculi | Free, Pro $2.99 | Unit and Currency Conversion | Two-line caption on orange | Feature-list subtitle, lower rating (4.39 from 383) |

- Apple: up to 10 screenshots, the first one to three appear in search when there is no preview, so each carries one benefit. Up to three previews of 30 seconds each, muted autoplay. Include a dark appearance screenshot among the first ten. Screenshots must have no alpha (the repo already writes RGB).
- The gap: calcCalc has no preview video (store/screenshots/PLAN.md says none planned for v1). Every competitor checked either has none visible or one that could not be seen. A short motion preview is the one place motion shows without a tap, and it is where the design effort pays on the listing.
- Plan: a 12-second preview showing the answer travel, the ruler measuring and a fraction cancelling, produced as Figma keyframe prototypes exported to MP4 and captured on a device for the final.
- Keep captions one line (store/screenshots/captions/README.md sets 40 characters). Add a screenshot whose caption is the cancelling frame, and one whose caption is the colourway change.
- Accessibility: PCalc declares Reduced Motion. Once the app honours Reduce Motion everywhere, declare it. Do not declare what the app does not do.
- No prices, discounts or trial terms in screenshots (guidelines 2.3.2, 2.3.7).

## 13. The build plan

Organised by shared component first, because the audit shows the same gap repeated on every screen. Each phase ends with something that can be shipped and checked on its own.

### Phase 1: the feel layer (shared components, no new dependencies)

| Change | Files | Acceptance |
|---|---|---|
| Add motion.tier1, settle, tell, shadow tokens; two tuned springs | src/design/tokens.ts | Tokens documented as tuned on a device; docs/DESIGN.md updated to match code |
| Press and Key: animate the shadow offset; one haptic on touch-down; digits keep tier 1 | Press.tsx, Key.tsx, Card.tsx | No spring on digits; "=" gives exactly one haptic |
| Pill, tab underline, calm knob, swatch: settle transitions with kind "select" haptics | Pill.tsx, index.tsx, onboarding.tsx, settings.tsx | Every selection animates and uses selection haptics |
| Result landing: one shared ResultLand in a fixed-height box, used by money, school, cooking, build, lab | new ui component, discrete.tsx pattern | All results land once; layout never jumps |
| Sheet: slide-up, grabber, drag to dismiss | Sheet.tsx | All four sheets share it; Reduce Motion fades |
| Settings: Haptics and Sounds rows; Restore purchases row | settings.tsx, feel.ts | Rows work and persist |
| Calculator: delete key, error on invalid "=", fraction toggle as a visible two-state pill | calculator.tsx | Audit items closed |
| Field keyboardType; build quote and foot keys | Field.tsx, build.tsx | Right keyboard per field |

### Phase 2: Liquid Glass on the floating layer

| Change | Files | Acceptance |
|---|---|---|
| GlassChip and GlassBar components with flat fallback | new src/ui/Glass.tsx | Flat on web, iOS below 26, Reduce Transparency, and when the API check fails |
| Module header back control and switcher as glass chips | ModuleHeader.tsx | Device-checked on iOS 26 |
| Result action bar in a GlassContainer | calculator, money, discrete, new on others | Share added to cooking, build, school, lab |
| Transient glass under knobs and tabs while touched | index.tsx, onboarding.tsx | Fades back to zine pill on release |

### Phase 3: signature interactions

| Interaction | Engine hook | Files | Acceptance |
|---|---|---|---|
| Living ruler | length.ts (formatFeetInches), build.ts | new src/ui/Ruler.tsx, build.tsx | Draws, drags, snaps; selection haptic per tick; works with Reduce Motion |
| Fraction cancelling | school.ts fractionSteps (simplify step) | new src/ui/Cancel.tsx, school.tsx | Factor, pair, cut, close; tap to step; reduced-motion panels |
| Argument flow | logic.ts checkArgument (form, supporting, counterexamples) | new src/ui/Flow.tsx, discrete.tsx | Names each valid form and each slip; counterexample row lights |
| Answer travel | calculator state | calculator.tsx | Cancels on next key |
| Receipt, cup, sieve, pen graph | money, cooking, lab | money.tsx, cooking.tsx, lab.tsx | Land once; skip on tap |
| Colourway print run, paywall swatches and confetti | tokens, purchases | settings.tsx, paywall.tsx | Success haptic; no confetti under Reduce Motion |

### Phase 4: reading support, assets, preview

- Reading-support settings group (section 8), defaults off, each option previewed.
- Paper grain tile, halftone strip, seal mark and illustration set from Figma and image generation, reviewed before use.
- Store preview video and updated screenshots, with ?motion=1 where motion is shown.

### How each phase is tested

- Unit tests for logic that is not presentation: step generation, tick rounding, argument form naming (the engine tests already cover several).
- A web screenshot export (the existing pipeline) for layout; a Reduce Motion pass over every screen to confirm correct end states.
- A device pass on iOS 26 for glass, haptics, sound and frame rate. Nothing about how it feels is claimed before that.

## 14. Measuring it

No revenue target is set. These are the signals that would show the redesign helps people and is not only prettier. Establish two weeks of baseline before the first change ships.

- First launch to first answer, per module. It must not rise.
- Share of sessions that use a teaching interaction (ruler cursor drag, cancel step-through, argument flow) and their completion.
- Paywall views to trial starts to purchases, by placement; restore attempts and failures.
- Day-1 and day-7 return. The owner's own stated goal, that people do not leave, is a retention goal; it is measurable.
- Crash-free sessions and frame rate on the oldest supported iPhone after Phase 3.
- Direct feedback from people with dyslexia on the reading-support options; no claim of benefit before then.

## 15. Open questions and what is not verified

### Decisions for the owner

1. Is "cutting" the visible cancelling of common factors in fractions (section 7.2)? Confirm or correct.
2. May the accent and fill hexes move by two to four steps to meet WCAG (section 10), or must the sampled values stay exact?
3. Which iPhone and iOS versions are the oldest supported? The performance budget and glass fallback depend on it.
4. Where should the paywall first appear: at the first locked tap, or after onboarding?
5. Sound: confirm the licence for the ElevenLabs clips and decide whether sound ships on.
6. Which reading font, if any, and its licence, before bundling.

### Not verified in this research

- How anything feels on a device: press timing, haptic strength, glass rendering, frame rate. All read from code or from documentation.
- Apple Reduce Motion, Reduce Transparency, Increase Contrast and Dynamic Type behaviour: the Apple pages returned titles only. Dynamic Type and React Native font scaling were not researched; the type tokens are fixed point sizes and may not scale. This needs its own pass.
- The Reanimated shared-transition API on version 4.7.1 for the answer travel; confirm in the docs and on a device before relying on it.
- Shaders: the research returned. Expo SDK 58 pins Skia v2 (2.14.0); Skia v3 needs a development build and Android Vulkan. No source gave frame-rate, battery or app-size figures, so measure on a device. The Figma shader code export format and whether lottie-react-native runs in Expo Go are unverified. The order of work (linear gradients and static grain tiles first, Skia v2 only if needed) is a judgement, not a sourced claim.
- Preview videos on competitor pages, and screenshots after the first. The top-grossing ranking of any app.
- The evidence base for specific dyslexia fonts and overlays.

## 16. Sources

| Topic | Source |
|---|---|
| Apple HIG: Motion | https://developer.apple.com/design/human-interface-guidelines/motion |
| Apple HIG: Accessibility | https://developer.apple.com/design/human-interface-guidelines/accessibility |
| Apple HIG: Playing haptics | https://developer.apple.com/design/human-interface-guidelines/playing-haptics |
| Apple HIG: Materials (Liquid Glass) | https://developer.apple.com/design/human-interface-guidelines/materials |
| Apple WWDC23: Animate with springs | https://developer.apple.com/videos/play/wwdc2023/10158/ |
| Apple UIFeedbackGenerator and subclasses | https://developer.apple.com/documentation/uikit/uifeedbackgenerator |
| Material Design 3 motion | https://m3.material.io/styles/motion/overview/specs |
| Reanimated: accessibility guide | https://docs.swmansion.com/react-native-reanimated/docs/guides/accessibility/ |
| Reanimated: withSpring | https://docs.swmansion.com/react-native-reanimated/docs/animations/withSpring/ |
| React Native AccessibilityInfo | https://reactnative.dev/docs/accessibilityinfo |
| Expo GlassEffect | https://docs.expo.dev/versions/latest/sdk/glass-effect/ |
| Emil Kowalski: 7 practical animation tips; You don't need animations | https://emilkowal.ski/ui/7-practical-animation-tips ; https://emilkowal.ski/ui/you-dont-need-animations |
| Rauno Freiberg: Interaction design | https://rauno.me/craft/interaction-design |
| WCAG 2.2 (1.4.3, 1.4.11, 1.4.12, 2.3.3, 2.5.5, 2.5.8) | https://www.w3.org/TR/WCAG22/ ; https://www.w3.org/WAI/WCAG22/Understanding/ |
| BDA guide for employers | https://cdn.bdadyslexia.org.uk/uploads/documents/Downloadable-Guides/British-Dyslexia-Association-Guide-for-Employers.pdf |
| Apple App Review Guidelines | https://developer.apple.com/app-store/review/guidelines/ |
| Apple introductory offers | https://developer.apple.com/help/app-store-connect/manage-subscriptions/set-up-introductory-offers-for-auto-renewable-subscriptions/ |
| Apple product page guidance | https://developer.apple.com/app-store/product-page/ |
| RevenueCat: State of Subscription Apps 2026 (blog) | https://www.revenuecat.com/blog/growth/subscription-app-trends-benchmarks-2026.md |
| RevenueCat: paywall placement; annual uptake; 7-day trial | https://www.revenuecat.com/blog/growth/paywall-placement.md ; .../how-to-increase-your-annual-subscription-uptake.md ; .../7-day-trial-subscription-app.md |
| App Store pages checked 2026-12-18 | PCalc id284666222; Calcbot 2 id376694347; Numerical id804548449; Soulver 4 id1508732804; Calculi id452182503 |
| Repo facts | src/design/tokens.ts; src/ui/*; src/feel/*; app/*.tsx; src/engine/logic.ts; src/engine/school.ts; docs/DESIGN.md (audit run on HEAD 9d252bb, 2026-12-18) |

Quotes from Apple pages were read through a fetch tool; re-check them against the rendered page before printing them in public material.
