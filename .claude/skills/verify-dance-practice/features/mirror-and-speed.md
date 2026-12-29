# Mirror and speed

A dancer flips the picture left to right, like a mirror, and slows the video down without the music changing pitch.

## Sub-features

- `mirror` flips the picture and puts it back.
- `speed-quick` goes to 1, 0.75 or 0.5 in one tap.
- `speed-steps` goes down and up by 0.05, between 0.25 and 1.
- `speed-slide` goes straight to any speed on the line.
- `speed-full` goes back to full speed in one tap.

## How to get to it (user POV)

- Choose `Mirror` beside the video.
- Choose `1×`, `0.75×` or `0.5×` beside the video.
- Choose `Exact` for any other speed. A panel takes the filmstrip's place, with `Slower`, `Faster` and `Done`.
- Slide the fader along the line between `Slower` and `Faster`, or tap the line.

## Driving it with control.mjs

Preconditions:

- `$C open`, `$C pick "Choose a video" e2e/samples/vertical.webm` and `$C wait-video start` have just run.

- **Mirror.** Run `$C shot mirror-and-speed/before`, `$C click "Mirror"`, `$C video` and `$C shot mirror-and-speed/mirrored`. `mirrored` is `true` and the picture is flipped. Click again and it is `false`.
- **Quick.** Run `$C click "0.5×"`, `$C video` and `$C shot mirror-and-speed/quick`. `speed` is `0.5` and only `0.5×` is marked.
- **Steps.** Run `$C click "1×"`, `$C click "Exact speed"` and `$C click "Slower"` twice. `$C video` prints `speed` `0.9`.
- **Slide.** Run `$C slide-speed 0.35` and `$C shot mirror-and-speed/exact`. `$C video` prints `speed` `0.35`, and the panel covers the filmstrip, not the video.
- **Done.** Run `$C click "Done"`. The `Exact` button now shows `0.35×`, and its name is `Exact speed, 0.35×`.
- **Full speed.** Run `$C click "1×"`. `$C video` prints `speed` `1`.

## Gotchas

- `Slower` and `Faster` are the names of the − and + buttons.
- How the slowed music sounds needs a real iPhone.
