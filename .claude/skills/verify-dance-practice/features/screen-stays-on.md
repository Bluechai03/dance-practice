# Screen stays on

The phone doesn't dim or lock while the video plays. When it stops, the phone goes back to normal.

## Sub-features

- `awake-playing` keeps the screen on during playing.
- `awake-paused` lets go on pause.
- `awake-ended` lets go at the end of the video.
- `awake-changed` lets go when another video is picked.

## How to get to it (user POV)

- Play a video. There is no button or setting for it.

## Driving it with control.mjs

Preconditions:

- `$C open`, `$C pick "Choose a video" e2e/samples/vertical.webm` and `$C wait-video start` have just run.

- **Before.** Run `$C screen-lock`. `held` is `0`.
- **Playing.** Run `$C click "Play"`, `$C wait-video playing`, `$C screen-lock` and `$C shot screen-stays-on/playing`. `held` is `1`.
- **Paused.** Run `$C click "Pause"`, `$C wait-video paused` and `$C screen-lock`. `held` is `0`.
- **Ended.** Run `$C click "Play"`, `$C wait-video ended`, `$C screen-lock` and `$C shot screen-stays-on/ended`. `held` is `0`.
- **Changed.** Run `$C click "Play"`, `$C wait-video playing`, `$C click "Dances"`, `$C pick "Choose a video" e2e/samples/horizontal-no-sound.webm`, `$C wait-video start` and `$C screen-lock`. `held` is `0`.

## Gotchas

- `held` counts what the app asks for, through a stand-in. Only a real iPhone proves the screen stays on.
- Leaving the app and coming back while a video plays asks for the screen again. The script can't send the page to the background, so report it as unchecked.
- `held` above `1` means the app asked twice without letting go. Report it as a bug.
