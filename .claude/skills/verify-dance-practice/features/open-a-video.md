# Open a video

A dancer picks a video saved on the phone, and it opens inside the page with the whole picture showing. A file that can't be opened says so, and another can be picked.

## Sub-features

- `open-first-screen` tells a new dancer what to do.
- `open-pick` opens the chosen video, paused at the start.
- `open-whole-picture` fits upright and sideways videos on the screen with nothing cut off.
- `open-failure` explains a file that can't be opened and lets the dancer try again.
- `open-private` sends nothing off the phone.

## How to get to it (user POV)

- Choose `Choose a video` on the first screen.
- After a failure, choose the same button under the message.
- In the save guide, choose the same button under the steps. See [Save guide](./save-guide.md).
- With a video open, `Change video` opens the picker too. See [Change video](./change-video.md).

## Driving it with control.mjs

Preconditions:

- `$C open` has just run.

- **First screen.** Look at the page. Run `$C see "Use one saved on your phone. It’s never uploaded."` and `$C shot open-a-video/first-screen`. The accessibility tree has the heading `Learn a dance, one move at a time` and the buttons `Choose a video` and `Save one from TikTok or Instagram`.
- **Pick.** Choose a video. Run `$C pick "Choose a video" e2e/samples/vertical.webm` and `$C wait-video start`. The size is `180x320` and `fit` is `contain`.
- **Whole picture, upright.** Run `$C shot open-a-video/vertical`. The picture shows the full video with the `Play` and `Change video` buttons below it, all on the screen.
- **Whole picture, sideways.** Run `$C open`, `$C pick "Choose a video" e2e/samples/horizontal-no-sound.webm`, `$C wait-video start` and `$C shot open-a-video/horizontal`. The size is `320x180` and the full width shows.
- **Failure.** Run `$C open`, `$C pick "Choose a video" .claude/skills/verify-dance-practice/samples/not-a-video.mp4`, `$C see "That video can’t be opened. Try another one."` and `$C shot open-a-video/failure`. The message is an `alert` in the accessibility tree.
- **Try again.** Run `$C pick "Choose a video" e2e/samples/vertical.webm`, `$C gone "That video can’t be opened. Try another one."` and `$C wait-video start`. The video replaces the message.
- **Private.** Run `$C network`. `outgoing` is empty.

## Gotchas

- `video` prints `null` until a video is open, and again after a failure.
- The samples are WebM. The browser here may not play an iPhone's own formats, so a failure with an `.mov` or `.mp4` isn't proof of a bug in the app.
- Closing the picker without choosing can't be driven by the script. Report it as unchecked.
