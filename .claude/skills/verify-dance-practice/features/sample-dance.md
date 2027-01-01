# Sample dance

Someone without a saved video tries the app with a short drawn dance that comes with it. It has a beat, lasts 19.2 seconds and has four 8-counts of 4.8 seconds each.

## Sub-features

- `sample-open` opens the dance, paused at the start, with the filmstrip.
- `sample-practise` mirrors, slows and loops it like any other video.
- `sample-failure` says that it can't be opened, and leaves every button working.
- `sample-not-kept` leaves it out of the list of dances, and opens it fresh each time.

## How to get to it (user POV)

- Choose `Try a sample dance` on the first screen. It shows only there, so not once a dance is in the list.

## Driving it with control.mjs

Preconditions:

- `$C open` has just run.

- **Open.** Run `$C click "Try a sample dance"` and `$C wait-video start`. The size is `540x960` and the length is 19.2. Run `$C shot sample-dance/open`.
- **Practise.** Run `$C click "Mirror"`, `$C click "0.5×"`, `$C click "Loop"`, `$C click "Play"`, `$C wait-video playing` and `$C shot sample-dance/practise`. The dancer's white sleeve moves to the other side.
- **Not kept.** Run `$C click "Dances"`. The first screen is back, not a list. Open the sample again: mirror, speed and loop are as new.
- **Failure.** Run `$C open`, `$C offline`, `$C click "Try a sample dance"`, `$C see "The sample can’t be opened. Try again, or choose a video."` and `$C shot sample-dance/failure`. Run `$C online`, `$C click "Try a sample dance"` and `$C wait-video start`. The dance opens.
- **Private.** Run `$C network`. `outgoing` is empty.

## Gotchas

- While the dance is on its way, the button says `Opening the sample dance…`. That's usually too short to catch here.
- After the failure recipe, `doctor` lists the failed request as a page error. It's the one you caused with `offline`.
- Hearing the beat, also at half speed, needs a person with a real phone.
