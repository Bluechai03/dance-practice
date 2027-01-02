# Home Screen and a lost video

Before the first dance in a phone's browser, the app suggests the Home Screen. A saved dance whose video is gone asks for it again and keeps its settings. The app also opens without a connection.

## Sub-features

- `suggestion` shows once, before the first video, and can be skipped.
- `video-again` asks for a lost video, and warns when the new one has another length.
- `offline` opens the app without a connection after one visit.

## How to get to it (user POV)

Tap `Choose a video` on the very first visit, after the guide is skipped. A dance loses its video only when the phone clears it.

## Driving it with control.mjs

- **Suggestion.** Run `$C first-visit`, `$C click "Skip the guide"`, `$C click "Choose a video"`, `$C see "Add it to your Home Screen"` and `$C shot home-screen/suggestion`. `$C pick "Not now, choose a video" e2e/samples/vertical.webm` skips it.
- **Lost video and offline.** The script can't clear a video, and it keeps the offline copy off. `pnpm test:e2e` covers both, in `e2e/missing-video.spec.ts` and `e2e/offline.spec.ts`.

## Gotchas

- `open` counts the suggestion as seen. Only `first-visit` shows it.
- Opening `/?forget-videos` drops the saved videos, everywhere but the live app. It's for trying this on a phone.
- A real iPhone is needed for the Home Screen app, its separate storage and Airplane Mode.
