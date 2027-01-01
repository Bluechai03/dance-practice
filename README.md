# Dance practice

Learn a dance from a video on your phone, one move at a time.

**Try it:** [dance-practice-ten.vercel.app](https://dance-practice-ten.vercel.app). It's free, it's made for a phone, and you don't have to sign in. No video at hand? There's a sample dance in there, and a short guide to show you around.

<p>
  <img src="docs/screenshots/first-screen.png" width="200" alt="The first screen: Run it back, with buttons to choose a video, try a sample dance or open the guide">
  <img src="docs/screenshots/practice.png" width="200" alt="Practising: the video is mirrored at half speed, and one 8-count repeats between two yellow handles on the filmstrip">
  <img src="docs/screenshots/eight-counts.png" width="200" alt="Setting the 8-counts: the number 1 shows over the video, with buttons to mark the 1, tap 1 to 8, or move the count">
  <img src="docs/screenshots/dances.png" width="200" alt="The list of saved dances, with a picture and a name">
</p>

The dancer in the pictures is the sample dance, drawn for this app.

## Why I'm making it

When I learn a dance from TikTok or Instagram, I keep scrubbing back to the same few seconds and lose my place.

I tried a few apps for this. I liked how simple one of them was, but picking the part to repeat wasn't ideal. Another had a really good way to pick it, and then most of its features were behind a paywall. I wanted the simple one with the good loop, for free.

I came up with the app and I decide what goes in it. I try it on my own iPhone with real dances. Built with [Claude Code](https://claude.com/claude-code).

## What you can do with it

Open a dance you've saved and drag the yellow box around the move you keep getting wrong. It repeats straight away. Slow it down as far as a quarter of the speed, and the music keeps its pitch. Mirror it, and you don't have to flip left and right in your head.

Then there's the count. The app listens for the beat, you tell it where the 1 is, and the loop goes from 1 to 1. If there's no beat to hear, tap 1 to 8 yourself.

Close the app and your dance is still there, with the loop, speed and mirror setting you left it on. You can also save your version as a new video: just that move, slowed down and mirrored, with the count on it.

## How it got this way

**I wanted to paste a TikTok link.** That needs a server to fetch the video, it breaks often, and it may go against the platforms' terms. You pick a video you've saved instead, and it never leaves your phone.

**The app guesses the beat, and you have the last word.** I tested it on dances I'd saved. It got some right and one completely wrong.

**The loop used to jump under my finger.** I'd drag it and it would hop from count to count. Now it goes where I drag it, and snaps to the count when I let go.

**The buttons stand beside the video.** I didn't want them covering the dance. Two small ones still float on top, and you can hide all the rest.

## What went wrong on my iPhone

The automated tests passed. Then I opened a dance on my phone, and it wasn't in my list afterwards. Most likely, Safari wouldn't store the video file I picked. The app now stores what's inside the file, and tells you if a dance couldn't be saved. ([#60](https://github.com/Bluechai03/dance-practice/pull/60), [#61](https://github.com/Bluechai03/dance-practice/pull/61))

Before that, loops died at the end of a video and Play did nothing. It looks like an iPhone can stop a video a moment early without saying it has ended. The app now checks the video itself before every frame. ([#32](https://github.com/Bluechai03/dance-practice/pull/32), [#33](https://github.com/Bluechai03/dance-practice/pull/33))

## What's next

It's still early, and even the name is a placeholder.

- [Loops with names](https://github.com/Bluechai03/dance-practice/issues/9). For now you can keep one loop for each dance.
- [Remembering the count](https://github.com/Bluechai03/dance-practice/issues/51). Today it's gone when you close the dance.
- [Working without a connection](https://github.com/Bluechai03/dance-practice/issues/10).
- Filming myself and [watching it next to the original](https://github.com/Bluechai03/dance-practice/issues/12).

The full plan is in [the spec](https://github.com/Bluechai03/dance-practice/issues/1).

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
