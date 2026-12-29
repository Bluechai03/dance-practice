# Controls beside the video

The controls stand beside a tall video in space it doesn't need, so nothing covers the dance. A dancer can hide them to fill the screen, and switch to the original video and back.

## Sub-features

- `controls-beside` keeps every control off the picture, and gives the picture most of the screen.
- `controls-under` puts them under a wide video, which is bigger that way.
- `controls-hide` hides them all. Speed, mirror and loop carry on, and tapping the video still plays and pauses.
- `controls-original` shows the video at full speed, not mirrored and without the loop, and then brings the settings back.

## How to get to it (user POV)

- Open a video. The controls are to its right, with the filmstrip under both.
- Choose `Hide` (its full name is `Hide controls`). The button in the top corner, or Escape, brings them back.
- Change the speed, mirror or loop, then choose `Original`.

## Driving it with control.mjs

Preconditions:

- `$C open`, `$C pick "Choose a video" e2e/samples/vertical.webm` and `$C wait-video start` have just run.

- **Beside.** Run `$C layout` and `$C shot controls/shown`. `overPicture` and `under44` are empty, and `percentOfScreen` is over 60.
- **Hide.** Run `$C click "Mirror"`, `$C click "0.5×"`, `$C click "Loop"`, `$C click "Hide controls"`, `$C layout` and `$C shot controls/hidden`. The only button is `Show controls`, and `percentOfScreen` is over 90.
- **Still active.** Run `$C tap-video`, `$C wait-video playing` and `$C video` several times over 10 seconds. `speed` is `0.5`, `mirrored` is `true`, and `playing` stays `true` past the end, because the loop repeats.
- **Show.** Run `$C click "Show controls"` and `$C shot controls/back`. The settings are still marked.
- **Original.** Run `$C click "Original"`, `$C video`, `$C loop` and `$C shot controls/original`. `speed` is `1`, `mirrored` is `false` and the loop is `null`. Click it again and all three are back.
- **Wide video.** Run `$C pick "Change video" e2e/samples/horizontal-no-sound.webm`, `$C wait-video start`, `$C layout` and `$C shot controls/wide`. The picture is as wide as the screen and `overPicture` is empty.

## Gotchas

- `Original` does nothing until a setting has changed.
- On some screens `Show controls` lies over the video's top corner, because the video fills the screen. It is the only button that may be in `overPicture`.
- The script runs at one phone size. The browser tests cover a small phone, a phone on its side and a laptop.
