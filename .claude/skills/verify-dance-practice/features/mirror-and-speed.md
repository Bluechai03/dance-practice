# Mirror and speed

A dancer flips the picture left to right, like a mirror, and slows the video down without the music changing pitch.

## Sub-features

- `mirror` flips the picture and puts it back.
- `speed-steps` goes down and up by 0.05, between 0.25 and 1.
- `speed-slide` goes straight to any speed on the line.
- `speed-full` goes back to full speed in one tap.

## How to get to it (user POV)

- Choose `Mirror` next to the play button.
- Choose `Slower`, `Faster` or `Full speed` above it. The speed shows between them.
- Slide the trainer along the line between `Slower` and `Faster`, or tap the line.

## Driving it with control.mjs

Preconditions:

- `$C open`, `$C pick "Choose a video" e2e/samples/vertical.webm` and `$C wait-video start` have just run.

- **Mirror.** Run `$C shot mirror-and-speed/before`, `$C click "Mirror"`, `$C video` and `$C shot mirror-and-speed/mirrored`. `mirrored` is `true` and the picture is flipped. Click again and it is `false`.
- **Slower.** Run `$C click "Slower"` twice and `$C see "0.9×"`. `$C video` prints `speed` `0.9`.
- **Slide.** Run `$C slide-speed 0.5`, `$C see "0.5×"` and `$C shot mirror-and-speed/half-speed`. The trainer is a third of the way along the line, and `$C video` prints `speed` `0.5`.
- **Full speed.** Run `$C click "Full speed"` and `$C see "1×"`.

## Gotchas

- `Slower` and `Faster` are the names of the − and + buttons.
- How the slowed music sounds needs a real iPhone.
