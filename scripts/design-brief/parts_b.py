"""Brief v2, part B: motion, haptics and sound, signature interactions, reading support, assets and shaders."""

PART_B = [
    # ------------------------------------------------------------------ 5
    ('h1', '5. Motion system, corrected by the sources'),
    ('p', 'The first version of this brief proposed more motion on keys. The research reverses that for '
          'the most frequent interaction. Apple\'s guidelines say to avoid adding motion to interactions '
          'that occur frequently, and two well-known interaction writers (Emil Kowalski, Rauno Freiberg) '
          'say the same from experience: removing motion from the core loop made their tools feel faster. '
          'A calculator\'s digit key is the most frequent interaction there is. So the motion system is '
          'split by frequency, and the richest motion goes where it is rare and meaningful.'),
    ('h2', 'Sourced facts the system is built on'),
    ('table', ['Fact', 'Source (read 2026-12-18)'], [
        ['"Don\'t add motion for the sake of adding motion." "In apps, generally avoid adding motion to UI interactions that occur frequently."', 'Apple HIG, Motion: developer.apple.com/design/human-interface-guidelines/motion'],
        ['"Let people cancel motion"; do not make people wait for an animation, especially one they will see more than once.', 'Apple HIG, Motion'],
        ['"Make motion optional"; never the only way to communicate important information.', 'Apple HIG, Motion'],
        ['Brief, precise feedback animation feels lightweight. Apple publishes no millisecond values. The app\'s 50, 90, 160 and 180 ms are design choices, not Apple numbers.', 'Apple HIG, Motion'],
        ['With Reduce Motion on, reduce automatic and repetitive animation, including zooming, scaling and peripheral motion; tighten springs to reduce bounce; avoid animating depth changes.', 'Apple HIG, Accessibility (Cognitive)'],
        ['A spring "uses just 2 parameters: duration and bounce." When unsure, use bounce 0. About 15% bounce is barely noticeable; 30% is noticeably bouncy; be cautious above about 0.4. Springs keep velocity when interrupted; timing curves do not.', 'Apple WWDC23 "Animate with springs": developer.apple.com/videos/play/wwdc2023/10158'],
        ['Material 3: short durations are 50, 100, 150, 200 ms; medium 250 to 400 ms. Effects motion (colour, opacity) sits at about 150 to 200 ms, spatial motion at about 350 to 500 ms. M3\'s current system is spring-based and the fixed-duration tokens are legacy.', 'm3.material.io/styles/motion'],
        ['UI animation should generally stay under 300 ms; "the best animation is sometimes no animation." This is an essay heuristic with no measured data.', 'Emil Kowalski, emilkowal.ski/ui/7-practical-animation-tips and /you-dont-need-animations'],
        ['"I removed motion from core interactions and suddenly felt like I was moving much faster." Repeated animation becomes cognitive burden by the hundredth viewing. Great interactions are interruptible.', 'Rauno Freiberg, rauno.me/craft/interaction-design'],
        ['Reanimated 4: withSpring and withTiming return their target immediately under Reduce Motion; layout, entering and exiting animations jump to their endpoints. useReducedMotion is a snapshot taken when the app starts.', 'docs.swmansion.com/react-native-reanimated/docs/guides/accessibility'],
        ['React Native: AccessibilityInfo.isReduceMotionEnabled() and the reduceMotionChanged event track the setting. The docs do not state the iOS mapping outright; confirm on a device.', 'reactnative.dev/docs/accessibilityinfo'],
    ], [112, 62]),
    ('h2', 'Three tiers of motion (judgement, built on the facts above)'),
    ('table', ['Tier', 'What', 'Rule', 'Examples'], [
        ['1: instant', 'Digit, operator, delete and AC keys', 'A press state only: the 3 pt drop into the shadow in 50 ms with no bounce and no scale. No spring on digits. One light haptic on touch-down. Never waits.', 'The keypad on every screen'],
        ['2: settle', 'State changes and selection', 'One spring, bounce at most 0.15, about 200 ms. Interruptible. Selection haptic where the choice changes.', 'Pills, tabs, knobs, swatches, steppers, example fill, colourway change'],
        ['3: tell', 'Results, sheets, screen arrivals, teaching moments', 'Springs with up to 0.3 bounce, 250 to 450 ms, may travel, may run once per task. Always skippable by tapping; always correct at the end state with motion off.', 'Answer travel, receipt print, ruler measure, fraction cancel, argument flow, paywall confetti'],
    ], [22, 40, 70, 42]),
    ('motion',),
    ('callout', 'Two corrections to the first version',
     'First, digit keys no longer get a spring or overshoot; that was the case Apple\'s sentence targets. '
     'Second, the app\'s existing spring token (damping 14, stiffness 220, mass 0.8) is not on Apple\'s '
     'duration-and-bounce scale, and no verified conversion to Reanimated parameters was found. Define two '
     'named springs, settle and tell, tune them by hand on a real device, and record the final numbers in '
     'tokens.ts with a note that they are tuned, not derived.'),
    ('h2', 'The animated shadow: the bold move that stays on brand'),
    ('p', 'The zine look is defined by a hard offset shadow that never blurs. Today the shadow never '
          'moves except for one sink on press. The audit calls this "the distinctive move that stays flat". '
          'The proposal: animate the offset itself. A card rests at 5 pt; lifts to 8 pt when picked up '
          '(drag, long press, or being the answer); a key rests at 3 pt and drops to 0 when pressed and '
          'springs back; a Pro lock card sits at 2 pt until unlocked, then rises to 5 pt. The shadow stays '
          'hard and black (or the theme\'s shadow colour), so nothing becomes soft. Depth is shown by '
          'distance, as in a stack of printed cards. Reduce Motion: the offset changes without travel.'),
    ('h2', 'Tokens to add (judgement; tune on device)'),
    ('code',
     'motion.tier1 = { translate: 3, durationMs: 50 }               // keys: no spring\n'
     'motion.settle = { spring: tuned, bounce: <= 0.15, approxMs: 200 }  // state changes\n'
     'motion.tell   = { spring: tuned, bounce: <= 0.30, approxMs: 250-450 } // results, sheets\n'
     'motion.shadow = { rest: {card: 5, key: 3, pill: 2}, lift: {card: 8, key: 5} }\n'
     'motion.skip   = tap anywhere or type the next key cancels a tier-3 motion'),

    # ------------------------------------------------------------------ 6
    ('h1', '6. Haptics and sound'),
    ('p', 'Haptics are the part of "feels like an iOS app" the eye cannot judge. Apple\'s guidance is clear '
          'and short, and the audit found the app breaks two of its rules.'),
    ('h2', 'Sourced rules (Apple HIG, Playing haptics; Apple UIKit documentation)'),
    ('ul', [
        'Avoid overusing haptics. A haptic that is right occasionally becomes tiresome when frequent. Prefer short haptics for discrete events.',
        'Build a clear causal link between each haptic and the action. Match the intensity and sharpness of the haptic to the animation it accompanies.',
        'Use system patterns for their documented meaning: notification success and error report outcomes; impact is a physical metaphor for a collision or snap; selection reports a change among discrete values.',
        'Native switches, sliders and pickers already play haptics. Do not add a second one.',
        'UIFeedbackGenerator documents prepare(): call it ahead of an expected haptic, for example at touch-down. Apple publishes no latency figure.',
    ]),
    ('h2', 'Event map (proposal)'),
    ('table', ['Event', 'Haptic', 'Visual', 'Sound', 'Fixes'], [
        ['Digit, operator key down', 'Impact, light, once, prepared at touch-down', 'Tier 1 press', 'Optional click, default off', 'Keeps Key.tsx:32 timing'],
        ['Delete key', 'Impact, light', 'Tier 1 press; last token drops out', 'Same click', 'Adds the missing key'],
        ['"=" with a valid result', 'One notification-success or one medium impact, not both', 'Answer travel and land', 'Success clip after audition', 'Removes the double buzz (Key.tsx:32 plus calculator.tsx:84)'],
        ['"=" with an invalid expression', 'Notification-error, once', 'Error line appears, key shakes 2 pt', 'None', 'Gives invalid "=" a reason (calculator.tsx:81-90)'],
        ['Choose a pill, tab, swatch, language, plan', 'Selection', 'Tier 2 settle', 'None', 'Fixes the default "open" kind (feel.ts:7-9)'],
        ['Step through ruler ticks, stepper values', 'Selection per tick, rate-limited', 'Cursor snaps', 'None', 'New'],
        ['Open a sheet', 'None', 'Slide with grabber', 'None', 'Sheet.tsx:27'],
        ['Cancel a factor pair in a fraction', 'Selection once per pair', 'Pen stroke', 'None', 'New'],
        ['Purchase success', 'Notification-success', 'Pixel confetti, 36 squares (motion.confettiPixels)', 'Success clip', 'DESIGN.md promises it; code lacks it'],
        ['Locked row tap', 'Selection', 'Row presses; paywall or preview sheet opens', 'None', 'index.tsx:109-120'],
    ], [38, 42, 38, 26, 30]),
    ('h2', 'Settings and silent mode (judgement)'),
    ('ul', [
        'Add one row in Settings: Haptics (on or off). Apple\'s "avoid overusing" is a reason to let people turn them off.',
        'Add one row: Sounds (off by default until the clips are auditioned). Decide whether sound plays with the silent switch on. Today playsInSilentMode is false (sound.native.ts:23), so sound is silent when the switch is on; keep that, and say so in the row.',
        'Audition all seven clips on a device before wiring any; confirm their licence before release (assets/sounds/README.md).',
    ]),

    # ------------------------------------------------------------------ 7
    ('h1', '7. Signature interactions: every tool teaches'),
    ('p', 'This is the part where the app becomes different. Each tool gets one interaction that does the '
          'work and shows why it works. They are tier-3 motion: rare, meaningful, skippable. Each is tied '
          'to code that already exists, so most are presentation over real engine output, not new maths.'),
    ('h2', '7.1 The living ruler (build)'),
    ('p', 'The build tool converts and adds inches and feet. Today it is two text fields and a result '
          'card. The ruler makes it a measuring instrument.'),
    ('ul', [
        '**What the user sees:** a horizontal ruler across the top of the result, ticks at 1, 1/2, 1/4, 1/8, 1/16 with taller ticks at larger fractions, in ink on paper. The entered length is a bracket from 0 to the value; the end of the bracket is a draggable cursor.',
        '**What moves:** typing a length draws the bracket in 300 ms ease-out, ticks first then the bracket. Dragging the cursor snaps to the chosen precision and fires one selection haptic per tick crossed, rate-limited so fast drags do not buzz continuously. The readout above the ruler updates as a mixed fraction.',
        '**Adding:** two lengths lay end to end as two coloured segments; the second slides to join the first and the total bracket spans both, then the readout lands. Subtracting slides the second segment back over the first and the remainder stays.',
        '**Zoom:** a pinch or a precision pill (1/8, 1/16, 1/32) rescales the ticks with a settle spring. Only ticks inside the visible window are drawn.',
        '**Rounding made visible:** when the exact value falls between ticks, a small hand-drawn arrow points to the nearest tick and the label says rounded to 1/16. The engine rounds to nearest with ties away from zero (src/engine/length.ts, formatFeetInches).',
        '**Reduce Motion:** bracket and total appear without travel; the cursor still drags, since direct gesture tracking is a recommended reduction, not a violation.',
        '**Accessibility:** the ruler is decorative to VoiceOver; the readout carries the value; adjustable role with increment and decrement for the cursor.',
        '**Performance:** SVG with the visible ticks only (about 40 elements); Reanimated shared values drive the bracket on the UI thread.',
    ]),
    ('h2', '7.2 Cancelling that you can see (school, and everywhere a fraction simplifies)'),
    ('p', '**Interpretation to confirm:** the owner described "cutting", for example a fraction like 10 over 20 '
          'times 2 over 5 reducing to 1 over 5 by crossing out common factors. This brief reads it as '
          'visible cancellation of common factors. If a different "cutting" was meant, section 7.2 is the one to change.'),
    ('ul', [
        '**The engine already knows:** fractionSteps() emits a simplify step with the gcd (src/engine/school.ts:10, :59-63). The interface draws it; it does not compute it.',
        '**Frame 1: factor.** Each numerator and denominator splits into prime factors as small tiles: 10 becomes 2 times 5; 20 becomes 2 times 2 times 5. Tiles of the same value share a colour and a shape (circle, square, triangle) so matching never relies on colour alone.',
        '**Frame 2: pair.** Matching tiles above and below the line are joined by a short line; selection haptic once per pair.',
        '**Frame 3: cut.** A hand-drawn pen stroke crosses out each pair in 160 ms, with the zine wobble; the struck tiles fade to 30%.',
        '**Frame 4: close up.** Remaining tiles slide together, the fraction line re-draws, and the reduced fraction lands. Where the gcd is 1 the app says it is already in lowest terms and plays nothing.',
        '**User control:** tap to advance one pair at a time (the default for the reading-support mode in section 8) or hold to play through. Tap anywhere skips to the end state.',
        '**Reuse:** the same component shows simplify in calculator working lines, in cooking ratios, and in money splits where a fraction appears.',
        '**Reduce Motion:** the four frames become four static panels the reader steps through.',
    ]),
    ('h2', '7.3 Modus ponens and friends, shown (discrete)'),
    ('p', 'The logic tool already names argument forms: modus ponens, modus tollens, hypothetical syllogism, '
          'disjunctive syllogism and contraposition, plus the two slips affirming the consequent and '
          'denying the antecedent (src/engine/logic.ts:226-230). checkArgument() returns every case, the '
          'rows where all premises hold, and any counterexamples. The interaction turns that into a picture.'),
    ('ul', [
        '**Premise cards:** each premise is a paper card with its own hard shadow. "If it rains, the ground is wet" and "It rains" sit side by side with the conclusion card below, dashed until proven.',
        '**The flow:** a token (a small filled dot in the accent colour) enters the first premise at P, runs along the arrow to Q, and arrives at the conclusion card, which fills solid and lands. Each step takes about 200 ms and can be tapped through one at a time.',
        '**The reason:** under the cards a one-line caption names the rule in plain words: "If P then Q. P is true. So Q." The name modus ponens appears in a script (Caveat) margin note.',
        '**Why it is valid:** a mini truth table lights only the supporting rows (the rows where every premise is true) and shows that the conclusion is true in each. This is exactly checkArgument().supporting.',
        '**When it fails:** for a slip such as affirming the consequent, the token reaches a fork, and a counterexample row lights red-coral with the words "this case breaks it". The verdict card says the argument does not follow and offers the nearest valid form.',
        '**Try it:** every form has a one-tap example (the app already supports examples in ModuleHeader) and a "change one thing" control that flips P or Q so the learner sees validity hold or break.',
        '**Reduce Motion:** the flow becomes a numbered list of three steps with the same captions.',
    ]),
    ('h2', '7.4 The answer travels (calculator)'),
    ('p', 'After "=", the typed expression stays on the expression line and its value travels to the result '
          'line as a shared element: the digits rise 12 pt, scale to the result size, and land with the '
          'existing 1.08 scale. The fraction form lands exact first; the decimal rolls in beneath. Typing the '
          'next key cancels the animation at once (Apple: do not make people wait). An invalid "=" '
          'shakes the result line 2 pt and shows the error words; it never fails silently. A delete key '
          '(the unused KeyDef "del") is added beside AC.'),
    ('h2', '7.5 Cooking: a measuring cup that fills'),
    ('p', 'Scaling a recipe changes quantities. Each line shows a small cup or spoon drawn in SVG whose fill '
          'rises to the quantity as the factor changes; the number rolls on the same spring. Cups to grams '
          'shows the density source as a pill tag next to the number, replacing the asterisk the audit '
          'flagged (cooking.tsx:115).'),
    ('h2', '7.6 Money: the receipt'),
    ('p', 'Tip, split and discount show their working as a receipt that prints one line at a time, 45 ms '
          'apart (the existing enter stagger), a perforated edge at the bottom, and the total landing in the '
          'fixed-size box the discrete tool already uses. Split shows each share as a coin that drops into '
          'a slot per person. The explanation line is shown in everyday mode, not only in study (money.tsx:44).'),
    ('h2', '7.7 Lab: graph with a pen, sieve with a grid'),
    ('ul', [
        '**Calculus:** a plotted function draws as a stroke over 600 ms; the derivative draws in the accent colour beneath it; tangent and area highlights fade in.',
        '**Primes:** a number grid in which composites cross out multiple by multiple, the sieve of Eratosthenes, so the learner sees why primes are what is left.',
        '**Matrices:** cells ripple row by row when a product is computed (the audit calls the matrix grid "a natural place for a stagger").',
        '**Locked state:** one free example per tool (canOpenTask already allows it) so the value shows before the paywall.',
    ]),
    ('h2', '7.8 Colourway change as a print run'),
    ('p', 'Choosing a colourway spreads the new accent ink from the tapped swatch across the screen in '
          '350 ms like an inked roller, then settles. Pro colourways carry a seal mark on the swatch; a locked '
          'tap lifts the swatch card and opens the paywall already showing that colourway.'),
    ('h2', '7.9 Paywall: proof, not a list'),
    ('p', 'The paywall shows the five Pro colourway swatches as the first feature (the audit: they are the '
          'clearest visual proof of value), the selected plan\'s price and period on the button, an in-progress '
          'state while buying, and, on success, the pixel confetti from docs/DESIGN.md with a success haptic. '
          'Section 11 holds the sourced conversion practice.'),

    # ------------------------------------------------------------------ 8
    ('h1', '8. Reading support, including dyslexia'),
    ('p', 'The owner asked for dyslexia support. The honest position: some guidance is well established and '
          'some is contested. Build the established parts as defaults for everyone, and the contested parts '
          'as choices a person can switch on, with no claim that they work for everyone.'),
    ('h2', 'Sourced guidance'),
    ('ul', [
        'The British Dyslexia Association\'s employer guide advises, for documents, a dark blue font of at least 12 pt in a sans-serif such as Century Gothic (https://cdn.bdadyslexia.org.uk/uploads/documents/Downloadable-Guides/British-Dyslexia-Association-Guide-for-Employers.pdf). This is guidance for printed handouts, not a study of apps.',
        'WCAG 2.2 criterion 1.4.12 (Text Spacing, level AA) requires content to survive line height of 1.5 times the font size, paragraph spacing of 2 times, letter spacing of 0.12 times and word spacing of 0.16 times without losing content (https://www.w3.org/TR/WCAG22/). The app should survive these values, because they are what a reader may impose.',
        'The font-specific and overlay-specific evidence is not verified in this research. Several popular articles recommend particular fonts and spacing; they are not primary sources and are not cited here.',
    ]),
    ('h2', 'Reading support: what to build'),
    ('table', ['Option', 'Default', 'What it does', 'Note'], [
        ['Step at a time', 'Off; on in reading-support mode', 'School steps, fraction cancelling and argument flow advance by tap, one step per screen region, with a step count', 'Reduces how much is on screen at once; the cancel animation is itself a visual aid'],
        ['Roomier text', 'Off', 'Line height 1.5, word spacing up, paragraph spacing 2 times, letter spacing 0.12 em on body text only', 'Matches WCAG 1.4.12 values; digits stay on the fixed-width face'],
        ['Reading font', 'Off', 'Swap body text to a plain sans-serif. Candidates are fonts with open licences; the licence of any font is confirmed before it is bundled', 'Not verified that any one font helps; offered as a choice'],
        ['Place-value colour', 'Off', 'Colour and position mark ones, tens and hundreds; digits are never distinguished by colour alone', 'Helps keep columns aligned'],
        ['Tinted paper', 'Off', 'A choice of paper tint behind text (cream, pale blue, pale green), always passing contrast', 'Evidence is mixed; offered as a choice'],
        ['Read it to me', 'Off', 'A speaker button on results and steps that reads the working aloud using the system voice', 'The VoiceOver strings already exist for several screens; a speech dependency may be needed and is not installed'],
        ['Look-alike help', 'On', 'Digits that are commonly confused (6 and 9, 2 and 5, 3 and 8) are set larger in results and never rotated in animation', 'A rule of the motion system: no rotation of digits'],
    ], [28, 26, 70, 50]),
    ('callout', 'Cancelling is the dyslexia feature',
     'Showing two matching tiles being struck through is a spatial picture of what the symbols mean. '
     'It does not depend on reading a string of digits correctly. That is why section 7.2 is the heart '
     'of this part, and why the step-at-a-time control is a first-class setting, not a hidden one. '
     'Whether it helps any particular reader is something to ask real users, not a claim made here.'),

    # ------------------------------------------------------------------ 9
    ('h1', '9. Assets, shaders and the tool pipeline'),
    ('p', 'The brief asks for more visual assets and shaders that suit the design. Which tool can make '
          'what was checked in this session, not assumed.'),
    ('table', ['Tool', 'What it can make here', 'Status', 'Use in calcCalc'], [
        ['Figma shaders (create_shader, update, list, get)', 'Shader effects and fills in the user\'s Figma library; a plan with a full seat exists', 'Available; the figma-shaders skill must be loaded first', 'Design and preview paper grain, halftone fades, a riso misregistration effect, and a glass-like refraction; the shader source is a reference, not shipped code'],
        ['Figma vector illustration', 'Icons and spot illustrations as editable vectors; uses Figma AI credits', 'Available', 'Module art refresh, ruler and cup drawings, seal mark, empty states; exported as SVG for react-native-svg'],
        ['Figma file and Make-style prototyping, export video', 'Frames and a keyframe timeline exported as an MP4', 'Available for Figma Design files', 'A motion reference for each signature interaction, and the store preview video'],
        ['Image generation (ElevenLabs connector)', 'Images from a prompt; uses credits', 'Available', 'Paper grain tiles, texture plates, store hero backgrounds; each reviewed before use; licence terms confirmed'],
        ['Adobe Express and fonts', 'Express export of fixed-canvas designs; font search and kits; outpainting; background removal and crop', 'Available. Text-to-image generation is listed as unavailable here', 'Store graphics layout; font browsing for the reading-support option; extending art to the store aspect ratios'],
        ['Photoshop, Firefly', 'Not reachable from this session', 'Not available', 'Owner can use them directly; the assets list below says what to ask for'],
        ['expo-linear-gradient', 'Gradient fills, sheens, hairlines (in the SDK 58 bundle, MIT)', 'Not yet used; the owner asked for gradients, so this is the first step', 'Default for every gradient. Static tiles for grain and halftone, made in Figma or Photoshop, go on top'],
        ['@shopify/react-native-skia v2 (2.14.0, pinned by SDK 58)', 'Small SkSL grain or press-ripple shader', 'Not installed. Needs a development build; Expo Go support is unverified', 'Second step, only if the static tiles are not enough. Skia v3 needs a dev build and Android Vulkan, so defer it'],
    ], [38, 46, 34, 56]),
    ('h2', 'Asset list'),
    ('table', ['Asset', 'Format', 'Where used', 'Made with'], [
        ['Paper grain tile, 256 by 256, seamless', 'PNG, low contrast, under 60 KB', 'Under cards and the page background, at 6 to 10% opacity', 'Generated image reviewed by eye, or a Figma shader rendered to PNG'],
        ['Halftone gradient strip', 'SVG pattern', 'Card edges, paywall header, store art', 'Figma vector'],
        ['Riso misregistration plate', 'Two SVG layers offset 1 pt', 'Titles and share cards; static, never animated', 'Figma'],
        ['Ruler, measuring cup, spoon, coin, receipt edge', 'SVG', 'Build, cooking, money', 'Figma vector illustration, hand-edited'],
        ['Tile shapes (circle, square, triangle) for factors', 'SVG', 'Cancelling and logic', 'Hand-drawn in code'],
        ['Seal mark for Pro', 'SVG', 'Pro swatches, locked rows, paywall', 'Figma vector'],
        ['Confetti pixel', '1 shape, 36 instances', 'Purchase success', 'Code; motion.confettiPixels exists'],
        ['Store motion preview, 6 to 12 s', 'MP4', 'Product page', 'Figma export video from the keyframe prototypes'],
    ], [54, 36, 46, 38]),
    ('h2', 'Performance budget (proposal)'),
    ('ul', [
        'A paper grain tile is a single decoded image, drawn once, never animated. It uses expo-image (installed, unused).',
        'No full-screen runtime shader on a screen where the user types. Effects that run only run during tier-3 moments, then stop.',
        'Every effect has a flat fallback that looks finished. Reduce Motion and low-power mode (judgement) use the fallback.',
        'Measure before adding react-native-skia: record a screen on the oldest supported iPhone and keep the frame rate steady through typing, the answer travel, and a sheet open.',
    ]),
]
