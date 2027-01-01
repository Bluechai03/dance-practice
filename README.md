# Dance practice

Learn a dance from a video saved on your phone. It's an early version with a working name: for now it opens a video, plays it, mirrors it, slows it down, repeats one move, splits the dance into 8-counts and saves a video of it as you set it. It keeps your dances, each as you left it. Videos stay on the phone and are never uploaded.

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

Automated browsers don't handle video and sound the way an iPhone does, so changes to those are also tried on a real one.
