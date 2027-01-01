# Dance practice

Learn a dance from a video you've saved. It's an early version with a working name: for now it opens a video, plays it, mirrors it, slows it down, repeats one move, splits the dance into 8-counts and saves a video of it as you set it. It keeps your dances, each as you left it. Videos stay on your device and are never uploaded. Without one at hand, there is a sample dance to try. A six-step guide on that dance shows on the first visit, and the Guide button starts it again.

What the first version will do is in [the spec](https://github.com/Bluechai03/dance-practice/issues/1), and the work is split into [issues](https://github.com/Bluechai03/dance-practice/issues).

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

The sample dance and its beat are drawn and made by code in `scripts/sample-dance`. To change them, edit that code and run `node scripts/sample-dance/make.mjs`, which needs `ffmpeg`.

Automated browsers don't handle video and sound the way an iPhone does, so changes to those are also tried on a real one.
