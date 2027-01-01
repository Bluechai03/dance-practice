# Filmstrip

A dancer sees the video as a row of small pictures with a marker at the current place, drags the marker or taps to move, and zooms in to find an exact moment.

## Sub-features

- `strip-pictures` shows pictures in order.
- `strip-fit` fits a short video on the screen and scrolls a longer one.
- `strip-marker` follows the video while it plays.
- `strip-live` makes the picture under the marker show the video itself, live. Every other picture is a still of the moment at its own middle.
- `strip-drag` moves the video while the marker is dragged with one finger. A drag anywhere else scrolls.
- `strip-tap` jumps to the tapped moment.
- `strip-zoom` zooms with two buttons, or by pinching, and brings closer pictures.
- `strip-mirror` flips the pictures with the video. Time still runs from left to right.

## How to get to it (user POV)

- Open a video. The filmstrip is under it.
- Choose `Zoom in` or `Zoom out` beside it, or pinch it.

## Driving it with control.mjs

Preconditions:

- `$C open`, `$C pick "Choose a video" e2e/samples/one-minute.webm` and `$C wait-video start` have just run.

- **Pictures.** Run `$C filmstrip` and `$C shot filmstrip/start`. `scrollable` is `true`, and the pictures showing are red.
- **Tap.** Run `$C tap-filmstrip 90` and `$C filmstrip`. The place has moved, and in `$C shot filmstrip/tapped` the video has the same colour as the picture under the marker.
- **Drag.** Run `$C drag-marker 100` and `$C filmstrip`. The place has moved by the same distance as the marker, and the filmstrip has not scrolled.
- **Play.** Run `$C click "Play"`, `$C wait-video playing` and `$C filmstrip` twice. The place moves on.
- **Live picture.** After a tap, and again while it plays, run `$C shot filmstrip/live`. The picture under the marker shows the same as the video, also after `Zoom out` and `Mirror`.
- **Zoom.** Run `$C click "Zoom out"` until `scrollable` is `false`, then `$C shot filmstrip/whole`: red, green and blue all show. `Zoom in` makes `width` grow.
- **Short video.** Run `$C click "Dances"` and pick `e2e/samples/vertical.webm` with `Choose a video`. `scrollable` is `false`.

## Gotchas

- With a loop on, the marker can be dragged only while the video is paused, and the yellow handles win where they overlap it. A new loop starts at the marker, so tap inside the loop first.
- A drag pauses the video, which plays on afterwards if it was playing. Dragged to the very end, it stays paused.
- Pictures arrive one at a time. Run `$C filmstrip` again if some are missing.
- `Zoom out` stops answering once the whole video shows, so `click` then fails.
- The script can't pinch or scroll. The browser tests cover pinching and a laptop's wheel, and a real iPhone has to confirm it.
