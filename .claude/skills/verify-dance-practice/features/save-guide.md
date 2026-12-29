# Save guide

A dancer who hasn't saved a video yet sees how to save one from TikTok or Instagram, then picks it from the same screen.

## Sub-features

- `guide-open` shows the steps for TikTok first.
- `guide-switch` shows the steps for the app the dancer picks, without moving the button below.
- `guide-pick` opens a video straight from the guide.
- `guide-back` returns to the first screen.

## How to get to it (user POV)

- Choose `Save one from TikTok or Instagram` on the first screen. It isn't offered while a video is open.

## Driving it with control.mjs

Preconditions:

- `$C open` and `$C click "Save one from TikTok or Instagram"` have just run.

- **TikTok.** Run `$C see "On the video, tap Share"`, `$C gone "On the reel, tap Share"` and `$C shot save-guide/tiktok`. The heading is `Save the dance first`.
- **Instagram.** Run `$C click "Instagram"`, `$C see "On the reel, tap Share"`, `$C gone "On the video, tap Share"` and `$C shot save-guide/instagram`. `Choose a video` is in the same place in both pictures.
- **Back.** Run `$C click "Back"` and `$C see "Use a video saved on your phone. It’s never uploaded."`.
- **Pick.** Run `$C click "Save one from TikTok or Instagram"`, `$C pick "Choose a video" e2e/samples/vertical.webm` and `$C wait-video start`.
- **Private.** Run `$C network`. `outgoing` is empty.

## Gotchas

- The script can't check that the steps match TikTok and Instagram today. Look on a real phone when either app changes.
- A file that can't be opened returns to the first screen with the message, not to the guide.
