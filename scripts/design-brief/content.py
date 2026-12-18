"""Text and data for the calcCalc design and motion brief (v2).

Plain data only. build_brief.py lays it out as a PDF and as Markdown. The text is split by part:
parts_a.py (mission, the bar, the audited app, Liquid Glass), parts_b.py (motion, haptics, signature
interactions, reading support, assets), parts_c.py (palette, conversion, store, plan, sources).
Each statement is a repo fact, sourced, computed, or labelled judgement.
"""
from parts_a import PART_A
from parts_b import PART_B
from parts_c import PART_C

VERSION = 'v2.0 | 2026-12-18'

TITLE = 'calcCalc: design and motion brief'
SUBTITLE = ('Make the app feel native to iOS, make every tool interactive and teach while it works, '
            'and check every interaction against a sourced bar for a premium utility')

COVER_META = [
    'Version 2.0: audit, motion, haptics, Liquid Glass, paywall, store and accessibility sections are sourced.',
    'Source of truth: src/design/tokens.ts, src/ui/, src/feel/, app/*.tsx, src/engine/ (audit of HEAD 9d252bb)',
    'Built by scripts/design-brief/build_brief.py from plain data. No generative model at build time.',
    'Open: runtime shader research (react-native-skia, Expo SDK 58) and anything that needs a real device.',
]

COVER_HOWTO = (
    'Section 2 is the bar and where the app stands. Sections 4 to 9 are the design prompt: Liquid Glass, '
    'motion, haptics, the signature interaction for each tool, reading support, and assets. Section 13 '
    'is the build plan. Paste sections 4 to 9 into a design tool or a coding agent as the prompt.'
)

INK_HEX = '#1C1B1A'

# Colourways, copied from src/design/tokens.ts (colorways). Ink and paper never change.
PALETTES = [
    {'name': 'zine', 'fill': '#ECC7D1', 'accent': '#5465F6', 'accentInk': '#3F4FE0', 'pro': False},
    {'name': 'blueprint', 'fill': '#C9D1FA', 'accent': '#5465F6', 'accentInk': '#3F4FE0', 'pro': True},
    {'name': 'strawberry', 'fill': '#ECC7D1', 'accent': '#D9577A', 'accentInk': '#B3335A', 'pro': True},
    {'name': 'mint', 'fill': '#D4E7D9', 'accent': '#3E9A6B', 'accentInk': '#1F6B45', 'pro': True},
    {'name': 'butter', 'fill': '#F9F2D3', 'accent': '#E5A000', 'accentInk': '#8B5000', 'pro': True},
    {'name': 'slate', 'fill': '#D9DEE4', 'accent': '#5B6B7F', 'accentInk': '#3B4A5C', 'pro': True},
]

PALETTE_NOTE = (
    'Computed by build_brief.py from the hex values above with the WCAG relative-luminance formula, and '
    'recomputed independently by the research pass; the two agree. Text needs 4.5 (3 for large text); '
    'a control boundary or state needs 3. Where a pair fails, the table above gives the smallest fix.'
)

# Motion vocabulary as it is today (src/design/tokens.ts, motion) and what this brief proposes.
MOTION = [
    {
        'token': 'press (digits, operators)',
        'now': 'translate 3 pt, 50 ms; nudge 2; bounce 0.25',
        'proposal': 'Tier 1. Keep 3 pt over 50 ms, remove the bounce on digits, one light haptic on touch-down. No spring.',
        'why': 'Apple: avoid motion on frequent interactions. Kowalski and Freiberg: removing motion from the core loop made tools feel faster.',
    },
    {
        'token': 'release / settle',
        'now': '90 ms then settle 60 ms',
        'proposal': 'Tier 2. One settle spring (bounce at most 0.15, about 200 ms) for pills, tabs, knobs, swatches, steppers.',
        'why': 'Springs keep velocity when interrupted; timing curves do not (WWDC23). Bounce above about 0.4 is discouraged.',
    },
    {
        'token': 'enter',
        'now': 'rise 10 pt, 160 ms, stagger 45 ms, max 8',
        'proposal': 'Keep for lists and arrivals; ease-out. Reuse for receipt lines and step reveals.',
        'why': 'Sits in the 150 to 200 ms effects band in Material 3; under the 300 ms heuristic.',
    },
    {
        'token': 'land (answer)',
        'now': 'scale 1.08, 180 ms',
        'proposal': 'Tier 3. The tell spring with travel from the expression line; a fixed-size result box; fade only under Reduce Motion.',
        'why': 'Apple names scaling among motions to reduce under Reduce Motion. A fixed box keeps the layout still.',
    },
    {
        'token': 'wobble',
        'now': '3 degrees every 2600 ms',
        'proposal': 'Keep on drawings. Stop under Reduce Motion and when off screen. Never rotate digits.',
        'why': 'Apple: reduce repetitive animation under Reduce Motion. WCAG 2.3.3 asks that interaction motion can be disabled.',
    },
    {
        'token': 'shadow offset (new)',
        'now': 'Static; one sink on press',
        'proposal': 'Animate the hard shadow: card 5 to 8 when lifted, key 3 to 0 when pressed, lock 2 to 5 when unlocked. Stays hard, never blurred.',
        'why': 'The audit calls the static shadow the distinctive device that stays flat. Depth by distance keeps the zine look.',
    },
    {
        'token': 'spring token',
        'now': 'damping 14, stiffness 220, mass 0.8; never used',
        'proposal': 'Replace with two named springs, settle and tell, tuned by hand on a device and recorded as tuned.',
        'why': 'No verified conversion exists from Apple\'s duration and bounce to Reanimated parameters.',
    },
    {
        'token': 'haptics',
        'now': 'Key down fires an impact; "=" fires a second notification; selection uses "open"',
        'proposal': 'One haptic per event: impact on key, selection on choices, notification only for success and error. A Haptics setting.',
        'why': 'Apple: avoid overuse; match each haptic to one visible event; use system patterns for their documented meaning.',
    },
]

BLOCKS = PART_A + PART_B + PART_C
