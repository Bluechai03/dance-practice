---
name: verify-dance-practice
description: Drive the Dance practice web app in a phone-sized browser and save proof of what it does. Use to check a change in the real app, reproduce a bug a dancer would see, or take screenshots of the app.
---

# Verify Dance practice

Dance practice is a single-page Next.js web app for phones, at `/`. A dancer opens a saved video, or the sample dance that comes with the app, and practises with it. Dances are saved in the browser, but not the sample. There is no sign-in, server data or environment variable to set up. Videos are read in the browser and never uploaded.

One script does everything. Run it from the repo root:

```bash
C=.claude/skills/verify-dance-practice/scripts/control.mjs
$C            # lists the commands
```

Read [the feature map](features/README.md) before you drive, and follow the file for the feature you are checking.

## Launch

```bash
$C launch
```

This installs packages if `node_modules` is missing, makes a production build, starts it on a free port of `127.0.0.1`, and opens it in Chromium at iPhone 14 size. It's ready when it prints `Ready at http://127.0.0.1:<port>`; the page has loaded by then. The server and browser stay up between commands until `cleanup`.

- One run per checkout, because two builds would overwrite each other's `.next`. A second `launch` refuses. For runs side by side, use a git worktree for each.
- Don't run `pnpm build`, `pnpm dev` or `pnpm test:e2e` in the same checkout while a run is up.
- After changing code, run `cleanup` and `launch` again. The running app is a fixed build.
- If no browser is found, run `pnpm exec playwright install chromium`. Claude Code on the web already has one, and the script uses it.

## Doctor

```bash
$C doctor
```

Read-only. Run it after launch and whenever something looks off. It checks that both processes are the ones this run started, the port serves this app and this build, the code hasn't changed since the build, the browser answers, and the page has logged no errors. Any `FAIL` line exits with code 1: clean up and launch again before trusting a result. If `page has no errors` still fails on a fresh run, that is a bug in the app to report.

## Drive

| Command | What it does |
| --- | --- |
| `open` | Loads the app from the start as a new dancer, and deletes the dances this run saved |
| `first-visit` | Like `open`, but as on the very first visit, so the guide shows. `open` counts as having seen it |
| `reopen` | Loads the app again with its saved dances, as after closing it |
| `dances` | Prints the names in the list of dances, in order, and whether each has its picture |
| `write "<text>"` | Replaces the text in the text field that is open |
| `pick "<button>" <file>` | Taps a button that opens the file picker and chooses a file. Paths start at the repo root |
| `click "<button>"` | Taps a button by its exact name |
| `tap-video` | Taps the picture |
| `tap-filmstrip <percent>` | Taps the filmstrip, this far across the part that shows |
| `slide-speed <speed>` | Drags the fader in the `Exact speed` panel, which has to be open, to this speed |
| `layout` | Prints how much of the screen the picture has, which buttons lie over it, and which are under 44 pixels |
| `filmstrip` | Prints its width, whether it scrolls, how many pictures it has, and the place |
| `drag-marker <pixels>` | Drags the marker at the current place sideways. A minus sign goes left |
| `drag-loop start\|end\|whole <pixels>` | Drags a handle or the middle of the loop sideways. A minus sign goes left |
| `loop` | Prints where the loop starts and ends, or `null` when there is none |
| `tap-count <tempo> <from>` | Taps 1 to 8 in the tap area, which has to be open. The first tap is at second `<from>` of the video, and the rest follow at `<tempo>` beats a minute |
| `count` | Prints what the 8-count panel says, the number over the video, and how many lines the filmstrip has. `null` means it isn't shown |
| `leave`, `come-back` | Puts the browser in the background and returns to it. `come-back frozen` returns to a video that says it plays but stands still, as on some iPhones |
| `see "<text>"`, `gone "<text>"` | Waits until the exact text is shown, or is no longer shown |
| `wait-video playing\|paused\|ended\|start` | Waits for that state and prints it. `playing` means the time has moved past 0.3 seconds, and `start` means paused at the beginning with a picture loaded |
| `video` | Prints the state now, or `null` when no video is open |
| `offline`, `online` | Cuts the connection and brings it back |
| `screen-size <width> <height>` | Changes the size of the screen, such as `1440 800` for a laptop |
| `save-video` | In the open `Save` panel, saves the finished video with the evidence and prints its place and size |
| `smoothness` | Watches the playing video for 2 seconds. A smooth app draws close to 60 screen frames a second and drops next to none. This browser draws without a graphics card, so a slow effect shows up here first, but the numbers aren't those of a real phone or laptop |
| `screen-lock` | Prints `held: 1` while the app asks the phone to stay awake |
| `network` | Prints requests that aren't a plain GET to this app. It should always be empty |
| `shot <feature>/<name>` | Saves evidence |

Waits give up after 10 seconds. A failed command prints `FAIL` and exits with code 1. When the app gains a control these commands can't reach, add a command to the script instead of driving the page another way.

Sample videos. The first two are about 4 seconds long:

- `e2e/samples/vertical.webm`, 180x320.
- `e2e/samples/horizontal-no-sound.webm`, 320x180.
- `e2e/samples/one-minute.webm`, 90x160 and 60 seconds long: red, then green from 20 seconds, then blue from 40.
- `e2e/samples/beat.webm`, 90x160 and 20 seconds long: a drum on every beat, 120 a minute, from 0.6 seconds.
- `e2e/samples/no-length.webm`, 180x320 and about 6 seconds, doesn't give its length.
- `.claude/skills/verify-dance-practice/samples/not-a-video.mp4` is text, for the failure message.

## Evidence

Everything goes to `.verify/evidence/<run>/`, which git ignores. `launch`, `doctor` and `cleanup` print the full path.

- `transcript.jsonl` has every driving command and its result, in order. It is written for you.
- `shot` adds a `.png`, an `.aria.txt` with the accessibility tree, and a `.json` with the video state, screen lock, outgoing requests and errors.
- `app.log` is the server's output.

A proof has to:

- Use the buttons and the file picker as a dancer would. Don't set the video's time or call `play()` from code.
- Show the state before and after the action, not only the last screen. A button that says `Pause` doesn't prove the picture is moving; `wait-video playing` does.
- Include `network` whenever a video was opened, because "never uploaded" is a promise the app makes.
- Look at the `.png` itself. A passing command says nothing about how the screen looks.

There are two stand-ins:

- The phone's wake lock, because a headless browser has no screen to keep on. `screen-lock` proves that the app asks and lets go, not that a phone stays awake.
- `leave` and `come-back`, because Playwright's pages always count as visible. They prove how the app reacts, not what a real iPhone does to a video in the background.

This is Chromium at iPhone size, not Safari. It can't prove iPhone sound, iPhone video formats, the Home Screen app or a real screen staying on. Say those are unchecked and need a real iPhone.

## Cleanup

```bash
$C cleanup
```

Stops the server and browser this run started, and removes its temporary files. It never stops a process by name. The evidence stays. Run it after every run, failed ones included; it's safe to run twice.
