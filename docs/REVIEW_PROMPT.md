# Review prompt

calcCalc asks for an App Store rating with the **system prompt only** (`StoreReview.requestReview()`, StoreKit), after a moment where the app just worked. Code: `src/features/review.ts` (rules, pure and tested), `src/features/reviewPrompt.ts` (wiring), `src/state/review.ts` (saved counters), `src/features/reviewBlock.ts` (what is open).

## Rules (all must hold)

- The moment is a **success**: a fresh sum that gave an answer on the calculator (`=` on a typed line; pressing `=` again on a shown answer does not count). Only the calculator reports successes today (`useReviewPrompt` in `app/calculator.tsx`). Valid results on other screens, and a purchase that goes through, do not count yet. Never on an error.
- Not in the **first session**; at most **once per session**.
- At least **6** successes, on at least **2 different days**.
- At least **90 days** since the last ask, at most **3 asks in 365 days** (Apple's own cap is also 3; the system decides whether anything is shown).
- Never while a **sheet** (the shared `Sheet` holds a block), the **paywall** or **onboarding** is open.
- The ask waits **1.5 s** after the result lands. Typing, an error, loading an example or leaving the screen cancels it. The rules are checked again when the wait ends.
- No-op on web and when `StoreReview.isAvailableAsync()` is false (this includes TestFlight builds).
- Saved on the phone only, as counters and dates (`calccalc.review.v1`). Nothing about what was calculated is stored or sent.

A "session" is a launch in which a screen using `useReviewPrompt()` was opened (today: the calculator), counted once the saved counters are read. This is conservative: a launch that never opens the calculator is not counted.

## Why there is no custom pre-prompt

App Review Guideline 5.6.1 requires the system prompt for rating requests and does not allow custom "rate us" popups that send people to the App Store, nor gating who is sent to review (for example asking "do you like the app?" and sending only happy people on). So:

- there is no "Enjoying calcCalc?" step in front of the system prompt;
- nothing reads how the person feels;
- the two rows in Settings, **Rate calcCalc on the App Store** (opens the page on `action=write-review`) and **Send feedback** (opens a private email), are always offered together to everyone. They are things the person taps themselves. Neither is a step in front of the other.

## Settings rows are hidden until their address is known

- Rate row: needs the numeric App Store id (`EXPO_PUBLIC_APP_STORE_ID`, or `ios.appStoreUrl` in `app.json`). It is not in the repo yet (App Store Connect assigns it when the app record is created).
- Feedback row: needs a support email (`EXPO_PUBLIC_SUPPORT_EMAIL`, same address as the Support page). The repo only has the Support page URL, no email.

## Testing

The system prompt shows only on a real device with a build installed from the App Store review flow or a development/ad-hoc build, never in the Simulator's review UI or TestFlight (where `isAvailableAsync()` is false). Apple also decides whether it appears at all. Rules are covered by unit tests with an injected clock.
