# Loop

A dancer turns on a loop, drags it around one move, and that move repeats until the loop is turned off.

## Sub-features

- `loop-on-off` adds a loop of 4 seconds at the current place, and removes it again. Turning it on once more brings back the loop that was set.
- `loop-drag` drags either handle, or the middle to move all of it. The video shows the moment being chosen.
- `loop-repeat` goes back to the start of the loop as soon as its end is reached.
- `loop-nudge` moves either end by 0.1 seconds with buttons.

## How to get to it (user POV)

- Open a video and choose `Loop`, beside the video.
- Drag the yellow handles or the box between them. The buttons under the filmstrip make small changes.

## Driving it with control.mjs

Preconditions:

- `$C open`, `$C pick "Choose a video" e2e/samples/one-minute.webm` and `$C wait-video start` have just run.

- **On.** Run `$C shot loop/off`, `$C click "Loop"`, `$C loop` and `$C shot loop/on`. The loop is `0:00.0 to 0:04.0`, and the video and the tools have not moved. The filmstrip gets lower to make room for the `Start` and `End` buttons.
- **Drag.** Run `$C drag-loop whole 80`, `$C drag-loop end -30` and `$C loop` after each. The first keeps the length and the second changes only the end.
- **Repeat.** Run `$C click "Play"`, then `$C video` several times over a few seconds. `seconds` stays inside the loop and `playing` stays `true`.
- **At the end of the video.** Run `$C click "Dances"`, pick `e2e/samples/vertical.webm` with `Choose a video`, then run `$C click "Loop"`, `$C click "Play"` and `$C video` over 10 seconds. `playing` stays `true`. Turn the loop off, run `$C wait-video ended`, and `$C click "Play"` starts from the beginning.
- **Nudge.** Run `$C click "Start later"` and `$C loop`. The start is 0.1 seconds later.
- **Off.** Run `$C click "Loop"`. `$C loop` prints `null`, and the video plays on past the old end. Click `Loop` again and `$C loop` prints the loop from before.

## Gotchas

- Once 8-counts are set, a drag goes from 1 to 1 and `Loop` starts with one 8-count. See [8-counts](./eight-counts.md). These recipes are for a video without them.
- A tap beside the loop goes to that moment, also where a handle can be grabbed.
- `e2e/samples/no-length.webm` gives no length, so it has no filmstrip. `Loop` then repeats 4 seconds from the current place, and `$C loop` can't read it. Use `$C video`.
- The shortest loop is 1 second, so a handle stops there.
- Playing from after the loop goes to its start. Playing from before it runs into it.
- Letting go of a drag moves the video to the start of the loop. It plays on only if it was playing.
- `drag-loop` uses a mouse. The browser tests use a finger, and a real iPhone has to confirm how it feels.
- An iPhone can stop a video slightly before the length it gives, without counting it as ended. The samples don't do that. The browser tests imitate it, so a real iPhone has to confirm a loop at the end of a video.
