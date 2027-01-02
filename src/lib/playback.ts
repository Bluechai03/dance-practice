import { jumpBackTo, type Loop } from "./loop";

// The rules for playing and pausing one video. A phone doesn't always do what it was asked, or say what it did,
// so nothing here trusts one event: the video itself is looked at before every new frame on the screen.

/** The part of a video element that playing needs. Tests use a stand-in with the same parts. */
export type PlayableVideo = Pick<
  HTMLVideoElement,
  "currentTime" | "duration" | "paused" | "seeking" | "playbackRate" | "defaultPlaybackRate" | "play" | "pause" | "load"
>;

export type Playback = ReturnType<typeof createPlayback>;

// iPhones show no picture before the first play unless the video is moved a little. In seconds.
const FIRST_PICTURE = 0.001;
// In milliseconds. After a jump, a phone can go on giving the old place for a moment. Jumping again because of
// that would make the video stutter.
const JUMP_SETTLES = 250;
// A video that should be playing but stands still this long, this close to its end in seconds, has ended.
const STANDS_STILL = 400;
const NEAR_THE_END = 1;
// Anywhere else, a video that stands still this long has frozen. Long enough for a slow phone to start one.
const FROZEN = 1500;
// Frames further apart than this mean nobody was looking, so it isn't known whether the video stood still.
const NOT_LOOKING = 200;

/** `onRepeat` is called each time the loop, or without one the whole dance, has played through. */
export function createPlayback(video: PlayableVideo, onRepeat?: () => void) {
  let loop: Loop | null = null;
  let away = false;
  // Some videos stop a little before the length they give, and the browser then doesn't count them as ended:
  // an iPhone would play such a video from where it stopped, which is nowhere. So this remembers it.
  let stoppedAtEnd = false;
  let movedWhilePaused = false;
  let jumpedAt = -Infinity;
  let lookedAt = -Infinity;
  let settledAt = -Infinity;
  let place = { time: -1, since: 0 };
  // Set while a frozen video is being opened again: where it was, and whether to play it from there.
  let reopening: { at: number; play: boolean } | null = null;
  // One try for each tap on Play, so a video that can't be helped isn't opened over and over.
  let reopened = false;
  // The last place the video was seen playing, before the end. Null after anything but playing moved it or
  // stopped it for good, so that reaching the end is reported once, and only when it was played to.
  let playedTo: number | null = null;

  // A refused or interrupted start leaves the video paused, and the button then says Play. A file that can't be
  // played is reported by the video's error event.
  const start = () => {
    movedWhilePaused = false;
    video.play().catch(() => {});
  };

  const reachedEnd = () => {
    const end = loop?.end ?? video.duration;
    // The loop may have been changed to end well before, or after, the place the video had got to.
    if (playedTo !== null && playedTo <= end && playedTo > end - NEAR_THE_END) onRepeat?.();
    playedTo = null;
  };

  const jump = (to: number, now: number) => {
    playedTo = null;
    video.currentTime = to;
    jumpedAt = now;
  };

  const loopJump = () => loop && jumpBackTo(loop, video.currentTime, video.duration || Infinity);

  const isPlaying = () => (reopening ? reopening.play : !video.paused);

  // Goes back to the loop's start, or stops, once the video has reached its end.
  const finish = (now: number) => {
    reachedEnd();
    stoppedAtEnd = true;
    // Dragging a loop's end to the end of a paused video also counts as ending, and that shouldn't start it.
    if (loop && !movedWhilePaused) {
      jump(loop.start, now);
      start();
    } else {
      video.pause();
    }
  };

  return {
    isPlaying,

    setLoop: (value: Loop | null) => {
      loop = value;
    },

    setSpeed: (speed: number) => {
      // Opening a video again puts it back to its default speed.
      video.defaultPlaybackRate = speed;
      video.playbackRate = speed;
    },

    /** One tap on Play or Pause. */
    toggle: () => {
      if (isPlaying()) {
        if (reopening) reopening.play = false;
        video.pause();
        return;
      }
      reopened = false;
      if (reopening) {
        // Opening it is taking too long, so it's asked for once more.
        reopening.play = true;
        video.load();
        return;
      }
      const to = stoppedAtEnd ? (loop?.start ?? 0) : loopJump();
      if (to !== null) jump(to, lookedAt);
      start();
    },

    /** Looks at the video. Call it before every new frame on the screen, with the time in milliseconds. */
    look: (now: number) => {
      const missed = now - lookedAt > NOT_LOOKING;
      lookedAt = now;
      if (video.seeking) settledAt = now;
      if (missed || video.paused || video.currentTime !== place.time) place = { time: video.currentTime, since: now };
      // A jump by hand, or time when nobody was looking: what comes next may not have been played to.
      if (missed || video.seeking) playedTo = null;
      if (video.paused) {
        // Some phones don't say the video ended.
        if (video.currentTime >= video.duration) reachedEnd();
        return;
      }

      const still = now - place.since;
      const nearTheEnd = video.currentTime > video.duration - NEAR_THE_END;
      if (nearTheEnd && !video.seeking && Math.min(still, now - settledAt) > STANDS_STILL) {
        finish(now);
      } else if (still > FROZEN && !reopened) {
        reopened = true;
        reopening = { at: video.currentTime, play: true };
        video.load();
      } else if (!video.seeking && now - jumpedAt > JUMP_SETTLES) {
        const to = loopJump();
        if (to !== null) {
          reachedEnd();
          jump(to, now);
        } else {
          playedTo = video.currentTime;
        }
      }
    },

    /** The browser went to the background, or came back. */
    setAway: (value: boolean) => {
      away = value;
      if (!away) return;
      playedTo = null;
      if (reopening) reopening.play = false;
      // Otherwise it can play on out of sight, past the end of a loop, or come back half stopped.
      video.pause();
    },

    /** The video was opened, for the first time or again. */
    opened: () => {
      const again = reopening;
      reopening = null;
      // A dance that was left with a loop starts there.
      video.currentTime = again?.at ?? Math.max(FIRST_PICTURE, loop?.start ?? 0);
      if (again?.play) start();
    },

    started: () => {
      movedWhilePaused = false;
      // Letting go of a drag can start the video just after the browser went away.
      if (away) video.pause();
    },

    moved: () => {
      playedTo = null;
      stoppedAtEnd = false;
      if (video.paused) movedWhilePaused = true;
    },

    ended: finish,
  };
}
