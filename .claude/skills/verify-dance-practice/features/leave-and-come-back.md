# Leave and come back

Leaving the browser pauses the video. After coming back, one tap plays it from the same place, with the same speed and loop. If the phone left the video frozen, the app opens it again by itself about 1.5 seconds after the tap.

## Sub-features

- `pause-on-leave` pauses when the browser goes to the background.
- `carry-on` plays on from the same place after coming back.
- `frozen` recovers a video that says it plays but stands still.

## How to get to it (user POV)

- Play a video, switch to another app, and open the browser again.

## Driving it with control.mjs

Preconditions:

- `$C open`, `$C pick "Choose a video" e2e/samples/one-minute.webm`, `$C click "0.5×"`, `$C click "Loop"`, `$C click "Play"` and `$C wait-video playing` have just run.

- **Leave.** Run `$C shot leave-and-come-back/before`, `$C leave` and `$C video`. `playing` is `false`.
- **Come back.** Run `$C come-back` and `$C shot leave-and-come-back/back`. The button says `Play`, and `seconds` is the same as when you left.
- **Play and pause.** Run `$C click "Play"`, wait a second, and run `$C video` twice. `seconds` goes up. Run `$C click "Pause"` and `$C wait-video paused`.
- **Frozen.** Run `$C click "Play"`, `$C leave`, `$C come-back frozen` and `$C click "Play"`. After 3 seconds, `$C video` shows a later time than when you left, and `speed` is still 0.5. Run `$C shot leave-and-come-back/recovered`. The loop is still on.

## Gotchas

- A browser that has closed the page completely starts the app again on the list of dances. The dance opens as it was left, but not at the same moment.
- What a real iPhone does to a video in the background can't be proven here.
