import { clamp } from "./clamp";

// The rules behind looping. Nothing here knows about the browser or the video element: every function
// takes plain numbers and gives back an answer, and the screen decides what to do with it.

/** The part of the video that repeats. Both times are in seconds from the start of the video. */
export type Loop = { start: number; end: number };

export type Handle = "start" | "end";

const NUDGE = 0.1;
const NEW_LOOP = 4;
// About three pictures of a video.
const BEFORE_THE_END = 0.1;
// Computers can't store most decimals exactly: 8.7 - 7.7 comes out as 0.9999999999999991, not 1.
const ROUNDING = 0.001;

// 1 second, or the whole video when it's shorter than that.
const shortestLoop = (duration: number) => Math.min(1, duration);

/**
 * A new loop, a few seconds long, that starts at a moment, to the nearest tenth of a second. Near the end of
 * the video it starts earlier, to fit.
 */
export function newLoop(at: number, duration: number): Loop {
  return moveLoop({ start: 0, end: Math.min(NEW_LOOP, duration) }, Math.round(at * 10) / 10, duration);
}

/** The loop after one handle is dragged to a moment. The handle stops at the first limit it meets. */
export function moveHandle(loop: Loop, handle: Handle, to: number, duration: number): Loop {
  if (handle === "start") return { ...loop, start: clamp(to, 0, loop.end - shortestLoop(duration)) };
  return { ...loop, end: clamp(to, loop.start + shortestLoop(duration), duration) };
}

/** The loop after one handle is moved a small step, with the same limits as dragging it. */
export function nudgeHandle(loop: Loop, handle: Handle, direction: "earlier" | "later", duration: number): Loop {
  const step = direction === "later" ? NUDGE : -NUDGE;
  return moveHandle(loop, handle, loop[handle] + step, duration);
}

/** The loop after all of it is dragged, so that it starts at a moment. Its length never changes. */
export function moveLoop(loop: Loop, to: number, duration: number): Loop {
  const length = loop.end - loop.start;
  const start = clamp(to, 0, duration - length);
  return { start, end: start + length };
}

/** A loop made for another video, moved and if need be shortened so that it lies inside this one. */
export function fitLoop(loop: Loop, duration: number): Loop {
  const length = Math.min(loop.end - loop.start, duration);
  return moveLoop({ start: 0, end: length }, loop.start, duration);
}

/** Whether a loop follows the rules. For loops that come from somewhere else, such as a saved one. */
export function isValidLoop(loop: Loop, duration: number): boolean {
  const length = loop.end - loop.start;
  const insideVideo = loop.start >= 0 && loop.end <= duration + ROUNDING;
  const longEnough = length > 0 && length >= shortestLoop(duration) - ROUNDING;
  return insideVideo && longEnough;
}

/**
 * Where playback should jump to now, or null to keep playing. 0 is a real answer: a loop can start there.
 * A loop at the very end of the video jumps a moment early, because a video that reaches its end stops.
 */
export function jumpBackTo(loop: Loop, playhead: number, duration: number): number | null {
  return playhead >= Math.min(loop.end, duration - BEFORE_THE_END) ? loop.start : null;
}
