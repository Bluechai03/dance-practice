# Change video

A dancer swaps the open video for another one without going back. The new video opens paused at the start.

## Sub-features

- `change-paused` swaps while the video is paused.
- `change-playing` swaps while the video plays, and the new one doesn't start by itself.
- `change-failure` keeps the open video and its settings, and shows a message for 6 seconds, when the new file can't be opened.

## How to get to it (user POV)

- Choose `Change` (its full name is `Change video`), beside the video. It shows only when a video is open.

## Driving it with control.mjs

Preconditions:

- `$C open`, `$C pick "Choose a video" e2e/samples/vertical.webm` and `$C wait-video start` have just run.

- **Swap while paused.** Run `$C pick "Change video" e2e/samples/horizontal-no-sound.webm` and `$C wait-video start`. The size changes from `180x320` to `320x180`.
- **Swap while playing.** Run `$C click "Play"`, `$C wait-video playing`, `$C shot change-video/before`, `$C pick "Change video" e2e/samples/vertical.webm`, `$C wait-video start` and `$C shot change-video/after`. The size is `180x320`, `seconds` is near 0, and the button says `Play`.
- **Swap to a broken file.** Run `$C pick "Change video" .claude/skills/verify-dance-practice/samples/not-a-video.mp4`, `$C see "That video can’t be opened. Try another one."` and `$C shot change-video/failure`. `$C video` prints the same video as before, and mirror, speed and loop are unchanged. The message is on the picture and nothing has moved.
- **Private.** Run `$C network`. `outgoing` is empty.

## Gotchas

- Use videos of different shapes. The size is what proves the picture is the new one.
