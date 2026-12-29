# Play and pause

One tap plays the open video and one tap pauses it, on the button or on the picture. A video that has ended plays again from the start.

## Sub-features

- `play-button` plays and pauses with the button, whose name says what it will do next.
- `play-picture` does the same by tapping the picture.
- `play-again` restarts a video that has ended.

## How to get to it (user POV)

- Choose `Play` or `Pause` beside the video.
- Tap the picture.

## Driving it with control.mjs

Preconditions:

- `$C open`, `$C pick "Choose a video" e2e/samples/vertical.webm` and `$C wait-video start` have just run.

- **Before.** Run `$C shot play-and-pause/before`. The button says `Play` and `playing` is `false`.
- **Play with the button.** Run `$C click "Play"` and `$C wait-video playing`. `seconds` is past 0.3.
- **Pause with the button.** Run `$C click "Pause"`, `$C wait-video paused` and `$C shot play-and-pause/paused`. The button says `Play` again. Run `$C video` once more: `seconds` hasn't moved.
- **Play with the picture.** Run `$C tap-video` and `$C wait-video playing`. The time carries on from where it paused.
- **Pause with the picture.** Run `$C tap-video` and `$C wait-video paused`.
- **Reach the end.** Run `$C click "Play"`, `$C wait-video ended` and `$C shot play-and-pause/ended`. The button says `Play`.
- **Play again.** Run `$C click "Play"` and `$C wait-video playing`. `ended` is `false` and `seconds` is small again.

## Gotchas

- The samples last about 4 seconds. If you pause between commands, the video may end first, and `click "Pause"` then fails because the button says `Play`. Start again from the preconditions.
- Sound can't be proven here. It needs a real iPhone.
- The button follows the video itself, not its events, because a phone may send those late or not at all. The browser tests imitate lost events and a video that freezes at its end.
