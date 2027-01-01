# Guide

On the very first visit the app offers a guide: six short steps on the real practice screen, with the sample dance. The Guide button starts it again.

## Sub-features

- `guide-first-visit` shows by itself when no dance is saved and the guide was never started or skipped.
- `guide-steps` lights one control at a time. That control, the video, Play and the filmstrip can be used; the others wait.
- `guide-again` starts it from the Guide button, on the first screen and on the list of dances.
- `guide-finish` closes the guide after the last step. The sample dance stays open with everything that was set.
- `guide-leave` skips the rest: it goes back to the first screen or the list, and keeps nothing of what was tried.

## How to get to it (user POV)

- Open the app for the first time and choose `Show me how`, or `Skip the guide`.
- Later, choose `Guide` on the first screen or beside `Your dances`.

## Driving it with control.mjs

- **First visit.** Run `$C first-visit`, `$C see "Skip the guide"` and `$C shot guide/first-visit`.
- **Steps.** Run `$C click "Show me how"`, `$C see "Step 1 of 6"`, `$C click "Play"`, `$C wait-video playing` and `$C click "Next"`. Go on with `"0.5×"`, `"Mirror"`, the filmstrip, `"Loop"` and `"8-count"`, a `Next` after each, and take a `shot` of every step. `$C click "Finish"` leaves the sample dance open, and `$C click "Dances"` leads to the first screen.
- **Only once.** Run `$C reopen` and `$C gone "Skip the guide"`.
- **Again.** Run `$C click "Guide"`, `$C see "Step 1 of 6"` and `$C click "Skip"`.

## Gotchas

- `open` marks the guide as seen, so the other recipes start on the first screen. Only `first-visit` shows it.
- If the sample dance can't be downloaded, the guide says so on the first screen and is offered again on the next visit.
- What a screen reader says, and how the steps feel on a real iPhone, aren't checked here.
