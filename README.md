# Dance practice

A free web app for learning a dance from a video on your phone. Mirror it, slow it down, and repeat one move until you have it.

**Try it:** [dance-practice-ten.vercel.app](https://dance-practice-ten.vercel.app). It's made for a phone. No video at hand? There's a sample dance to try, and a short guide shows you around the first time. There's no sign-in, and your videos are never uploaded.

<p>
  <img src="docs/screenshots/first-screen.png" width="200" alt="The first screen: Run it back, with buttons to choose a video, try a sample dance or open the guide">
  <img src="docs/screenshots/practice.png" width="200" alt="Practising: the video is mirrored at half speed, and one 8-count repeats between two yellow handles on the filmstrip">
  <img src="docs/screenshots/eight-counts.png" width="200" alt="Setting the 8-counts: the number 1 shows over the video, with buttons to mark the 1, tap 1 to 8, or move the count">
  <img src="docs/screenshots/dances.png" width="200" alt="The list of saved dances, with a picture and a name">
</p>

The dancer in the pictures is the sample dance, drawn for this app.

## Why I'm making it

Hi, I'm Anna. When I learn a dance from TikTok or Instagram, I keep scrubbing back to the same few seconds and lose my place. I tried a few dance apps. One was simple, but picking the part to repeat wasn't ideal. Another had a really good way to pick it, and most of its features were behind a paywall.

I wanted the simple one with the good loop, for free.

I came up with the app and I decide what goes in it. I try it on my own iPhone with real dances. The code is built with [Claude Code](https://claude.com/claude-code).

## What it does

- **Loop a move.** The video shows as a strip of small pictures. Drag the yellow box around a move and it repeats straight away.
- **Slow it down** to as little as a quarter of the speed. The music keeps its pitch.
- **Mirror it**, to follow it like a mirror.
- **Count it.** The app listens for the beat and you tell it where the 1 is, or you tap 1 to 8 yourself. The number shows on the video, and the loop snaps to the 8-counts.
- **Come back to it.** Your dances are kept on your phone, each with its loop, speed and mirror setting.
- **Save a video** of it the way you've set it: only the loop, mirrored, slowed down, with the count on it.

There's also a short guide for saving a dance from TikTok or Instagram first.

## What I decided, and why

- **Your videos stay on your phone.** They're opened, kept and even exported there. There is no server that receives them.
- **You pick a saved video instead of pasting a link.** I wanted links at first. They would need a server to fetch the video, they break often, and they may go against the platforms' terms.
- **No scoring.** I don't think learning a dance needs judging.
- **The controls stand beside the video.** I didn't want them covering the dance. Only two small ones float on top, and you can hide everything else.
- **You set the 1.** I tested the beat finder on my own saved dances. Some were right and one was completely wrong. Now the app only suggests the beat, and you have the last word.
- **The loop follows your finger, then snaps.** In the first version it jumped from count to count while I dragged. After trying it I asked for it to move freely and snap when I let go.

## What the iPhone taught us

Some things passed the automated tests and then failed on my phone.

- **Dances weren't saved.** Most likely, Safari wouldn't store the picked video file. Now the app stores the video's contents, and it tells you if a dance couldn't be saved. ([#60](https://github.com/Bluechai03/dance-practice/pull/60), [#61](https://github.com/Bluechai03/dance-practice/pull/61))
- **Loops stopped at the end of a video**, and Play did nothing after that. Most likely, the iPhone stops some videos slightly before the length they give. Now the app checks the video itself before every frame instead of waiting to be told. ([#32](https://github.com/Bluechai03/dance-practice/pull/32), [#33](https://github.com/Bluechai03/dance-practice/pull/33))

## What's missing

It's an early version, and the name is only a working name.

- The 8-counts aren't kept yet when you close a dance. ([#51](https://github.com/Bluechai03/dance-practice/issues/51))
- You can keep one loop for each dance. Loops with names are next. ([#9](https://github.com/Bluechai03/dance-practice/issues/9))
- It doesn't open without a connection yet. ([#10](https://github.com/Bluechai03/dance-practice/issues/10))
- Later, I'd like to film myself and [watch it next to the original](https://github.com/Bluechai03/dance-practice/issues/12).

The full plan is in [the spec](https://github.com/Bluechai03/dance-practice/issues/1), and the work is split into [issues](https://github.com/Bluechai03/dance-practice/issues).

## How it's built

Next.js, React, TypeScript and Tailwind CSS, hosted on Vercel. Dances are kept in the browser's own storage (IndexedDB), and [Mediabunny](https://mediabunny.dev) makes the exported video on the phone.

The rules for loops, counts and playing are plain functions in [`src/lib`](src/lib), with unit tests beside them. The screens are in [`src/app`](src/app).

### Run it

You need Node 22 or newer and pnpm.

```bash
pnpm install
pnpm dev
```

### Check it

```bash
pnpm lint
pnpm typecheck
pnpm test       # unit tests
pnpm test:e2e   # builds the app and tries it in a phone-sized browser
```

The first time, the browser tests need `pnpm exec playwright install chromium`. The sample videos in `e2e/samples` are test patterns made for this repo.

The sample dance and its beat are drawn and made by code in [`scripts/sample-dance`](scripts/sample-dance). To change them, edit that code and run `node scripts/sample-dance/make.mjs`, which needs `ffmpeg`.

[The same checks](.github/workflows/checks.yml) run on every pull request. Automated browsers don't handle video and sound the way an iPhone does, and changes to those are also tried on a real one.
