# Dance practice verification map

The maintained list of what a dancer can do in the app and how to prove each one. Read this first, then follow the file for the feature.

## Baseline preconditions

- `C=.claude/skills/verify-dance-practice/scripts/control.mjs`, run from the repo root.
- `$C launch` printed `Ready`, and `$C doctor` has no `FAIL` line.
- The run was started by you. Never drive someone else's.
- `$C open` before each recipe. It deletes the dances this run saved and returns to the first screen. To see what was saved, use `$C reopen` instead.

## Driving conventions

- Commands are literal. Button names and text are matched exactly, including the curly apostrophe in `can’t`.
- Wait for a state with `see`, `gone` or `wait-video`. Don't use fixed sleeps.

## Proof and skip reporting

- Save `$C shot <feature>/<name>` before and after the action that matters, and look at the pictures.
- Name the sub-feature and the entry point you used. A second entry point is not proven by the first.
- Report a step you couldn't do with the command you tried and what was missing.

## Feature entry contract

Each file has a title, one paragraph on what the dancer gets, and four sections in this order: `Sub-features`, `How to get to it (user POV)`, `Driving it with control.mjs` and `Gotchas`. Keep code details out.

## Features

- [Guide](./guide.md): the six steps a new dancer sees on the first visit, and the button that starts them again.
- [Open a video](./open-a-video.md): the first screen, picking a video, and a file that can't be opened.
- [Sample dance](./sample-dance.md): trying the app without a video.
- [Save guide](./save-guide.md): how to save a dance from TikTok or Instagram first.
- [Play and pause](./play-and-pause.md): the button, tapping the picture, and playing again after the end.
- [Leave and come back](./leave-and-come-back.md): switching to another app and returning, and a video that froze meanwhile.
- [List of dances](./dances.md): every dance is kept with its settings, and can be renamed or deleted.
- [Screen stays on](./screen-stays-on.md): the phone is kept awake only while the video plays.
- [Controls beside the video](./controls.md): where the controls are, hiding them, and seeing the original.
- [Mirror and speed](./mirror-and-speed.md): flipping the picture, and slowing down with the pitch kept.
- [Filmstrip](./filmstrip.md): finding a moment in the row of small pictures, and zooming.
- [Loop](./loop.md): repeating one move, and changing where it starts and ends.
- [8-counts](./eight-counts.md): finding the beat, saying where 1 is, and a loop that goes from 1 to 1.
- [Save](./save.md): a new video of what the dancer sees, with the loop, mirror, speed and count.
- [Home Screen and a lost video](./home-screen.md): the suggestion, picking a lost video again, and opening offline.
