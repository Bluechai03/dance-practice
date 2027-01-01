# Controls beside the video

The controls stand beside a tall video in space it doesn't need, so they don't cover the dance. Only two buttons float on the video, in its top corners: `Hide` on the right, and `Original` on the left once a setting has changed. A dancer can hide the controls to fill the screen, and switch to the original video and back.

## Sub-features

- `controls-beside` keeps every control but those two off the picture, and gives the picture most of the screen.
- `controls-under` puts them under a wide video, which is bigger that way.
- `controls-float` shows the two floating buttons with their names, and only their icons while the video plays.
- `controls-hide` hides all but the floating ones, on plain black instead of the glow, so nothing slows the video down. Speed, mirror and loop carry on, and tapping the video still plays and pauses.
- `controls-original` shows the video at full speed, not mirrored and without the loop, and then brings the settings back. It works with the controls hidden too.

## How to get to it (user POV)

- Open a video. The controls are to its right, with the filmstrip under both.
- Choose `Hide` (its full name is `Hide controls`). The same button in the top right corner, now `Show controls`, or Escape brings them back.
- Change the speed, mirror or loop, then choose `Original` in the top left corner.

## Driving it with control.mjs

Preconditions:

- `$C open`, `$C pick "Choose a video" e2e/samples/vertical.webm` and `$C wait-video start` have just run.

- **Beside.** Run `$C layout` and `$C shot controls/shown`. `overPicture` has only `Hide controls`, `under44` is empty, and `percentOfScreen` is over 60.
- **Hide.** Run `$C click "Mirror"`, `$C click "0.5×"`, `$C click "Loop"`, `$C click "Hide controls"`, `$C layout` and `$C shot controls/hidden`. The only buttons are `Original` and `Show controls`, and `percentOfScreen` is over 90.
- **Still active.** Run `$C tap-video`, `$C wait-video playing` and `$C video` several times over 10 seconds. `speed` is `0.5`, `mirrored` is `true`, and `playing` stays `true` past the end, because the loop repeats. In `$C shot controls/playing` the floating buttons are only icons.
- **Show.** Run `$C click "Show controls"` and `$C shot controls/back`. The settings are still marked.
- **Original.** Run `$C click "Original"`, `$C video`, `$C loop` and `$C shot controls/original`. `speed` is `1`, `mirrored` is `false` and the loop is `null`. Click it again and all three are back. Do the same after `Hide controls`.
- **Smooth on a large screen.** Run `$C open`, `$C screen-size 1440 800`, `$C pick "Choose a video" e2e/samples/one-minute.webm`, `$C click "Play"`, `$C wait-video playing` and `$C smoothness`, then `$C click "Hide controls"` and `$C smoothness` again. `screenFramesPerSecond` is close to 60 both times. Go back with `$C screen-size 390 664`.
- **Wide video.** Run `$C click "Dances"`, `$C pick "Choose a video" e2e/samples/horizontal-no-sound.webm`, `$C wait-video start`, `$C layout` and `$C shot controls/wide`. The picture is as wide as the screen and `overPicture` is empty, because the floating buttons fit above it.

## Gotchas

- `Original` isn't there until a setting has changed.
- After `Hide controls`, nothing may land where that button was, or a double tap presses it. That is why `Original` has the other corner.
- The script starts at one phone size. The browser tests cover a small phone, a phone on its side and a laptop.
