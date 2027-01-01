# Save

A dancer saves a new video of what they see: only the loop if one is on, mirrored, slowed down with the pitch kept, and with the number of the 8-count on it. It's made on the phone and never uploaded.

## Sub-features

- `save-make` starts making the video as soon as the panel opens, and pauses the dance. A bar shows how much is done.
- `save-hand-over` gives the video to the phone's share menu, or downloads it on a computer.
- `save-change` makes the video again when a setting changes while the panel is open.
- `save-original` saves the video without any settings while `Original` is on.
- `save-fail` says when this browser can't make a video, or can't copy its sound.

## How to get to it (user POV)

- Set the loop, mirror, speed and 8-count, then choose `Save` beside the video. Its panel takes the filmstrip's place.
- Choose `Save video` when it's ready, and `Save Video` in the iPhone's share menu to put it in Photos.

## Driving it with control.mjs

Preconditions:

- `$C open`, `$C pick "Choose a video" e2e/samples/beat.webm` and `$C wait-video start` have just run.

- **Make.** Run `$C click "Loop"`, `$C click "Mirror"`, `$C click "0.5×"`, `$C click "Save"` and `$C see "Your video is ready."`. Run `$C shot save/ready`. The button says `Save video · 0:08`.
- **Hand over.** Run `$C save-video`. Open the file: it is 8 seconds long, mirrored, and has the drum once a second.
- **Change.** Run `$C click "Mirror"` and `$C see "Your video is ready."`. `$C save-video` gives a video that isn't mirrored.
- **Close.** Run `$C click "Done"`. The filmstrip is back and the loop is as it was.
- **Private.** `$C network` is empty.

## Gotchas

- This browser has no share menu, so the video always comes as a download here. The share menu, Photos, and how long an iPhone takes need a real iPhone.
- This browser has no AAC, so the sound here is Opus. An iPhone writes AAC.
- The number is measured on the screen and drawn by hand, so it has to be changed in both places. Compare a saved picture with the screen.
- On iOS before 26, Safari can't write sound from a page, and the panel says that the video has none.
