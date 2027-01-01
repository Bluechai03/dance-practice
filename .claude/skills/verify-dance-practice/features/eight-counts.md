# 8-counts

A dancer sets the count of a dance once. From then on the filmstrip shows where every 8-count starts, and the loop goes from 1 to 1 instead of anywhere.

## Sub-features

- `count-listen` finds the beat in the video's sound, the first time the panel is opened. That alone sets nothing.
- `count-one` puts 1 on the beat nearest to the current place, or halfway between two beats when the place is clearly there. A paused video goes to that beat.
- `count-tap` sets the count from eight taps while the video plays. It's the way for a video without sound or without a clear beat.
- `count-check` shows the number to dance on at the top of the video once a count is set, also with the controls hidden. `Original` hides it. `Count sooner` and `Count later` move the count by 0.05 seconds.
- `count-snap` lets a dragged loop follow the finger, and puts it on the nearest 8-counts when the finger lets go. `Loop` starts with the 8-count at the current place, and a loop that was set before moves onto the count.
- `count-remove` takes the count away. The loop stays where it is and can go anywhere again.

## How to get to it (user POV)

- Open a video and choose `8-count`, beside the video. Its panel takes the place of the filmstrip.
- Choose `This is 1` at a moment when the dancer is on 1, or `Tap 1 to 8` and tap on every beat.
- Choose `Done`, and drag the loop on the filmstrip.

## Driving it with control.mjs

Preconditions:

- `$C open`, `$C pick "Choose a video" e2e/samples/beat.webm` and `$C wait-video start` have just run.

- **Listen.** Run `$C click "8-count"` and `$C see "120 beats a minute. Now tap “This is 1” on a 1."`. `$C count` has no number and 0 lines. Run `$C shot eight-counts/listened`.
- **This is 1.** Run `$C click "This is 1"`, `$C count` and `$C shot eight-counts/set`. There are 5 lines, and the number over the video is 1. Run `$C click "Play"`, and `$C count` a few times. The number changes and is always 1 to 8. Run `$C click "Pause"`.
- **Move.** Run `$C click "Count later"` and `$C click "Count sooner"`. The lines on the filmstrip move with it.
- **Snap.** Run `$C click "Done"`, `$C click "Loop"`, `$C loop`, `$C drag-loop end 40` and `$C loop`. The loop is 4 seconds long at first and 8 after the drag. `$C drag-loop whole 70` moves it by 4 seconds. Run `$C shot eight-counts/loop`.
- **Off the count.** Run `$C click "End later"` and `$C loop`. The end is 0.1 seconds later.
- **Remove.** Run `$C click "8-count"`, `$C click "Remove"`, `$C click "Done"` and `$C loop`. The loop has not moved, `$C count` has 0 lines, and `$C drag-loop whole 25` moves it by less than an 8-count.
- **Tap.** Run `$C open` and pick `e2e/samples/horizontal-no-sound.webm`. Run `$C click "8-count"` and `$C see "No beat to hear. Tap 1 to 8 as it plays."`. Run `$C click "0.5×"`, `$C click "Tap 1 to 8"`, `$C shot eight-counts/tapping`, `$C tap-count 150 0.8` and `$C see "Counted from your taps. It may drift in a long video."`. `$C count` has a number.
- **Private.** `$C network` is empty. The sound is read on the phone.

## Gotchas

- `$C click` waits for a button that can be used, so it fails on a greyed-out `This is 1`.
- The tap area stays for a second after the last tap, so that a dancer who goes on tapping presses nothing else. The loop is off until it's gone.
- The lines wait until there's room for them, and so do their numbers. Zoom in on a long video to see them.
- A part before the first 1, or after the last one, can be looped too when it lasts a second or more.
- `e2e/samples/no-length.webm` gives no length, so `8-count` stays greyed out.
- This browser has no AAC, so it can't show how an iPhone reads the sound of an .mp4 or .mov. A real iPhone has to confirm that, and how tapping along feels.
