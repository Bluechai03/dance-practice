# Andagain

Learn a dance from a video on your phone. Mirror it, slow it down and loop the part you're learning. Add it to your Home Screen and it opens without internet.

[Try it here](https://dance-practice-ten.vercel.app). It's free.

<p>
  <img src="docs/screenshots/first-screen.png" width="200" alt="The first screen: the Andagain logo and Run it back, with buttons to choose a video, try a sample dance or open the guide">
  <img src="docs/screenshots/practice.png" width="200" alt="Practising: the video is mirrored at half speed, and one 8-count repeats between two yellow handles on the filmstrip">
  <img src="docs/screenshots/eight-counts.png" width="200" alt="Setting the 8-counts: the number 1 shows over the video, with buttons to mark the 1, tap 1 to 8, or move the count">
  <img src="docs/screenshots/dances.png" width="200" alt="The list of saved dances, with a picture and a name">
</p>

My idea, built with [Claude Code](https://claude.com/claude-code).

## What I decided

- Your videos stay on your phone. The app never uploads them.
- You pick a video you've saved. I wanted to paste a TikTok link, but that needs a server to fetch the video and it breaks often.
- You tell the app where the 1 is. I tested the beat finder on my own saved dances and it got one completely wrong.
- The loop follows your finger and snaps to the 8-counts when you let go. In the first version it jumped from count to count during the drag.
- The controls stand beside the video, because I didn't want them covering the dance.

## Bugs I found on my iPhone

- My dance wasn't in the list after I opened it. Safari may refuse to store a picked video file. The app now stores the video's contents and tells you when a dance isn't saved. The fixes are [#60](https://github.com/Bluechai03/dance-practice/pull/60) and [#61](https://github.com/Bluechai03/dance-practice/pull/61).
- Loops stopped at the end of the video and Play did nothing. An iPhone may stop a video before its stated length. The app now checks the video before every frame. The fixes are [#32](https://github.com/Bluechai03/dance-practice/pull/32) and [#33](https://github.com/Bluechai03/dance-practice/pull/33).

## What's next

- [Save loops with names](https://github.com/Bluechai03/dance-practice/issues/9)
- [Remember the 8-counts](https://github.com/Bluechai03/dance-practice/issues/51) after you close a dance
- [Film yourself](https://github.com/Bluechai03/dance-practice/issues/11) and [watch it next to the original](https://github.com/Bluechai03/dance-practice/issues/12)

The full plan is in [the spec](https://github.com/Bluechai03/dance-practice/issues/1).

## How it's built

The app uses Next.js, React, TypeScript and Tailwind CSS, and runs on Vercel. The browser stores the dances in IndexedDB. Each build writes a small [service worker](scripts/offline), which keeps a copy of the app on the phone for when there's no connection. [Mediabunny](https://mediabunny.dev) makes the exported video on the phone.

The rules for loops, counts and playback are in [`src/lib`](src/lib), with unit tests beside them. The screens are in [`src/app`](src/app).

## Run it

You need Node 22 or newer and pnpm.

```bash
pnpm install
pnpm dev
```

## Check it

```bash
pnpm lint
pnpm typecheck
pnpm test       # unit tests
pnpm test:e2e   # builds the app and tries it in a phone-sized browser
```

The first time, the browser tests need `pnpm exec playwright install chromium`. The sample videos in `e2e/samples` are test patterns made for this repo.

The sample dance and its beat are drawn and made by code in [`scripts/sample-dance`](scripts/sample-dance). To change them, edit that code and run `node scripts/sample-dance/make.mjs`, which needs `ffmpeg`.

[GitHub runs the same checks](.github/workflows/checks.yml) on every pull request. Automated browsers don't play video and sound the way an iPhone does. I try those changes on my own iPhone too.
