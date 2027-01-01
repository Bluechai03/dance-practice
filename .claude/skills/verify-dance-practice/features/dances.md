# List of dances

Every video a dancer opens is kept as a dance, with its loop, speed and mirror setting. The app opens on the list. Videos stay on the phone.

## Sub-features

- `dances-saved` keeps a new dance by itself and names it `Dance 1`, `Dance 2` and so on.
- `dances-list` shows a picture and a name for each, the one used last first.
- `dances-reopen` brings back the loop, speed and mirror setting, and starts at the loop.
- `dances-rename` changes a name.
- `dances-delete` asks first, then deletes the dance and its video.
- `dances-unsaved` keeps a dance in the list from the moment it opens, with `Saving…` or `Not saved` under its name. Opening one that wasn't saved tries again.
- `dances-no-room` says so when a video doesn't fit, and lets the dancer practise with it anyway.

## How to get to it (user POV)

- Open the app with a dance saved.
- With a video open, choose `Dances`.

## Driving it with control.mjs

Preconditions:

- `$C open`, `$C pick "Choose a video" e2e/samples/one-minute.webm` and `$C wait-video start` have just run.

- **Saved.** Run `$C click "Mirror"`, `$C click "0.5×"`, `$C click "Loop"`, `$C loop`, `$C click "Dances"`, `$C reopen` and `$C see "Your dances"`. `$C dances` prints `Dance 1` with its picture. Run `$C shot dances/list`.
- **As it was left.** Run `$C click "Dance 1"` and `$C video`. `speed` is 0.5 and `mirrored` is `true`. `$C loop` prints the same loop as before.
- **Order.** Run `$C click "Dances"`, `$C pick "Choose a video" e2e/samples/vertical.webm`, `$C wait-video start` and `$C click "Dances"`. `$C dances` prints `Dance 2` first. Open `Dance 1`, go back, and it's first.
- **Rename.** Run `$C click "Rename or delete Dance 2"`, `$C write "Saturday"`, `$C shot dances/rename` and `$C click "Save name"`. `$C dances` prints the new name.
- **Delete.** Run `$C click "Rename or delete Saturday"`, `$C click "Delete dance"`, `$C shot dances/delete` and `$C click "Keep it"`. It's still in the list. Do it again with `$C click "Delete"`, and it's gone, also after `$C reopen`.
- **Broken file.** Run `$C pick "Choose a video" .claude/skills/verify-dance-practice/samples/not-a-video.mp4` and `$C see "That video can’t be opened. Try another one."`. `$C dances` prints the same list as before.
- **Private.** Run `$C network`. `outgoing` is empty.

## Gotchas

- The picture comes a moment after the dance is saved. Run `$C dances` again if it isn't there yet.
- `dances-unsaved` and `dances-no-room` can't be driven by the script. Report it as unchecked.
- This browser can't prove how long an iPhone keeps the videos, or how much room it gives.
