import { isValidLoop, type Handle, type Loop } from "./loop";

// The rules behind 8-counts. Nothing here knows about the browser or the sound: every function takes plain numbers
// and gives back an answer.

/**
 * An even count, 1 to 8 over and over, that runs both ways through the whole video. `one` is the moment of any 1
 * and `beat` is the time between two beats, both in seconds. `trust` says where it came from: music with a clear
 * beat, music without one, or only the dancer's taps.
 */
export type Count = { one: number; beat: number; trust: "clear" | "unclear" | "taps" };

const BEATS = 8;
const SHIFT = 0.05;
// A moment this far from every beat, in beats, is taken as halfway between two. People tap a little beside a beat, so
// it's well past a quarter.
const HALFWAY = 0.35;
// A part before the first 1, or after the last one, can be looped on its own from this long. In seconds.
const SHORTEST_PART = 1;
// Computers can't store most decimals exactly, and a video can be a hair before the moment it was sent to.
const ROUNDING = 0.001;
// A 1 this little outside the video counts as being at its edge, because a beat is never heard exactly. In seconds.
const AT_THE_EDGE = 0.1;

// In beats a minute.
const SLOWEST = 40;
const FASTEST = 210;
// Seconds of video without a tap after which the next one starts again at 1.
const TAPS_STOPPED = 2.5;
// The music counts as the same beat as the taps up to this far from them: in tempo, and in seconds for each tap.
const SAME_TEMPO = 0.05;
const FURTHEST_MISS = 0.12;
const FURTHEST_MISS_IN_BEATS = 0.2;

/** The number to call out at a moment, from 1 to 8. */
export function numberAt({ one, beat }: Count, moment: number): number {
  const beats = Math.floor((moment - one + ROUNDING) / beat);
  // Before `one` this is below zero, and % then keeps the minus sign.
  return (((beats % BEATS) + BEATS) % BEATS) + 1;
}

/** Every 1 inside the video, in order. */
export function onesIn({ one, beat }: Count, duration: number): number[] {
  const length = BEATS * beat;
  const ones: number[] = [];
  for (let turn = Math.ceil((-AT_THE_EDGE - one) / length); one + turn * length <= duration + AT_THE_EDGE; turn += 1) {
    ones.push(Math.min(duration, Math.max(0, one + turn * length)));
  }
  return ones;
}

/** The moments that a loop's ends can snap to, in order. There are always at least two. */
export function stops(count: Count, duration: number): number[] {
  const found = onesIn(count, duration);
  if (found.length > 0 && found[0] >= SHORTEST_PART - ROUNDING) found.unshift(0);
  if (found.length > 0 && duration - found[found.length - 1] >= SHORTEST_PART - ROUNDING) found.push(duration);
  return found.length < 2 ? [0, duration] : found;
}

const nearest = (stops: number[], moment: number) =>
  stops.reduce((best, stop) => (Math.abs(stop - moment) < Math.abs(best - moment) ? stop : best));

/** The loop after one handle is dragged to a moment: it goes to the nearest stop where the loop stays long enough. */
export function snapHandle(loop: Loop, handle: Handle, to: number, stops: number[], duration: number): Loop {
  const possible = stops.filter((stop) => isValidLoop({ ...loop, [handle]: stop }, duration));
  return possible.length ? { ...loop, [handle]: nearest(possible, to) } : loop;
}

/**
 * The loop after all of it is dragged, so that it starts at the stop nearest a moment. It keeps the number of
 * 8-counts it covers. Moving a loop to its own start puts it on the count.
 */
export function snapLoop(loop: Loop, to: number, stops: number[]): Loop {
  const place = (moment: number) => stops.indexOf(nearest(stops, moment));
  const covers = Math.max(1, place(loop.end) - place(loop.start));
  const first = Math.min(place(to), stops.length - 1 - covers);
  return { start: stops[first], end: stops[first + covers] };
}

/** The loop around the one 8-count that a moment is in. */
export function eightCountAt(moment: number, stops: number[]): Loop {
  const after = stops.findIndex((stop) => stop > moment + ROUNDING);
  const end = after === -1 ? stops.length - 1 : Math.max(1, after);
  return { start: stops[end - 1], end: stops[end] };
}

/** The next or the previous stop from a moment. Past the last one, it's the last one. */
export function stopFrom(moment: number, direction: "earlier" | "later", stops: number[]): number {
  return direction === "later"
    ? (stops.find((stop) => stop > moment + ROUNDING) ?? stops[stops.length - 1])
    : (stops.findLast((stop) => stop < moment - ROUNDING) ?? stops[0]);
}

const nearestBeat = ({ one, beat }: Count, moment: number) => one + Math.round((moment - one) / beat) * beat;

/**
 * The same tempo, with 1 on the beat nearest to a moment, or halfway between two beats when the moment is clearly
 * there. Music with a lot between the beats can be heard half a beat off, and then the dancer is right.
 */
export function oneIsAt(count: Count, moment: number): Count {
  const beat = nearestBeat(count, moment);
  const off = moment - beat;
  if (Math.abs(off) < HALFWAY * count.beat) return { ...count, one: beat };
  return { ...count, one: beat + (Math.sign(off) * count.beat) / 2 };
}

/** The count moved a little, so that every number comes sooner or later. */
export function shiftCount(count: Count, direction: "sooner" | "later"): Count {
  return { ...count, one: count.one + (direction === "later" ? SHIFT : -SHIFT) };
}

/** The taps so far with one more. It starts again at one when the video went back, or after a long wait. */
export function addTap(taps: number[], moment: number): number[] {
  const wait = moment - taps[taps.length - 1];
  return wait > 0 && wait <= TAPS_STOPPED ? [...taps, moment] : [moment];
}

/**
 * The count that fits taps on 1 to 8, or null when they are too fast or too slow. People tap unevenly, so where the
 * music has a beat close to the taps, that beat is used. `beatNear` finds the music's beat near a tempo.
 */
export function countFromTaps(taps: number[], beatNear: (tempo: number) => Count | null): Count | null {
  // The straight line that fits all the taps best, so that one uneven tap doesn't matter much.
  const middle = (taps.length - 1) / 2;
  const mean = taps.reduce((sum, tap) => sum + tap, 0) / taps.length;
  const spread = taps.reduce((sum, _, index) => sum + (index - middle) ** 2, 0);
  const beat = taps.reduce((sum, tap, index) => sum + (index - middle) * (tap - mean), 0) / spread;
  const one = mean - middle * beat;
  const tempo = 60 / beat;
  if (!(tempo >= SLOWEST && tempo <= FASTEST)) return null;

  const music = beatNear(tempo);
  if (music && Math.abs(music.beat / beat - 1) <= SAME_TEMPO) {
    const miss = taps.reduce((sum, tap) => sum + Math.abs(tap - nearestBeat(music, tap)), 0) / taps.length;
    if (miss <= Math.min(FURTHEST_MISS, FURTHEST_MISS_IN_BEATS * beat)) return oneIsAt(music, one);
  }
  return { one, beat, trust: "taps" };
}
