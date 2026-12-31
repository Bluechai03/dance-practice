import { describe, expect, test } from "vitest";
import {
  addTap,
  countFromTaps,
  eightCountAt,
  numberAt,
  oneIsAt,
  onesIn,
  shiftCount,
  snapHandle,
  snapLoop,
  stopFrom,
  stops,
  type Count,
} from "./eight-counts";

// 120 beats a minute, so an 8-count lasts 4 seconds. The 1s are at 2, 6, 10, 14 and 18.
const count: Count = { one: 6, beat: 0.5, trust: "clear" };
const DURATION = 20;
const STOPS = [0, 2, 6, 10, 14, 18, 20];

describe("the number at a moment", () => {
  test("goes from 1 to 8 and starts again", () => {
    expect([6, 6.4, 6.5, 9.4, 9.5, 9.9, 10].map((moment) => numberAt(count, moment))).toEqual([1, 1, 2, 7, 8, 8, 1]);
  });

  test("runs back to the start of the video too", () => {
    expect([0, 1.9, 2].map((moment) => numberAt(count, moment))).toEqual([5, 8, 1]);
  });

  test("changes on the beat, also when the video is a hair early", () => {
    expect(numberAt({ ...count, one: 0.1, beat: 0.7 }, 0.1 + 0.7 * 3)).toBe(4);
    expect(numberAt(count, 9.9996)).toBe(1);
  });
});

describe("where a loop's ends can go", () => {
  test("is every 1, and the parts of a second or more before and after them", () => {
    expect(onesIn(count, DURATION)).toEqual([2, 6, 10, 14, 18]);
    expect(stops(count, DURATION)).toEqual(STOPS);
  });

  test("leaves out a part that's shorter than a second", () => {
    expect(stops({ ...count, one: 0.9 }, 5.8)).toEqual([0.9, 4.9]);
    expect(stops({ ...count, one: 1 }, 6)).toEqual([0, 1, 5, 6]);
  });

  test("has the start or the end of the video once when a 1 is on it, give or take a rounding error", () => {
    expect(stops({ ...count, one: 0 }, 8)).toEqual([0, 4, 8]);
    expect(stops({ ...count, one: -0.0004 }, 7.9992)).toEqual([0, 3.9996, 7.9992]);
  });

  test("is the whole video when no 8-count fits in it", () => {
    expect(stops({ ...count, one: 0.5 }, 1.2)).toEqual([0, 1.2]);
    expect(stops({ ...count, one: 3 }, 2)).toEqual([0, 2]);
  });
});

describe("dragging a handle on the count", () => {
  test("goes to the nearest place", () => {
    expect(snapHandle({ start: 2, end: 14 }, "start", 7.9, STOPS, DURATION)).toEqual({ start: 6, end: 14 });
    expect(snapHandle({ start: 2, end: 14 }, "start", 8.1, STOPS, DURATION)).toEqual({ start: 10, end: 14 });
    expect(snapHandle({ start: 2, end: 14 }, "end", 30, STOPS, DURATION)).toEqual({ start: 2, end: 20 });
  });

  test("keeps the ends in order and at least 1 second apart", () => {
    expect(snapHandle({ start: 2, end: 10 }, "start", 19, STOPS, DURATION)).toEqual({ start: 6, end: 10 });
    // The end was moved off the count with the buttons, less than a second after the 1 at 6.
    expect(snapHandle({ start: 2, end: 6.9 }, "start", 6, STOPS, DURATION)).toEqual({ start: 2, end: 6.9 });
    expect(snapHandle({ start: 2, end: 7 }, "start", 6, STOPS, DURATION)).toEqual({ start: 6, end: 7 });
  });

  test("leaves the loop alone when there's no place to go", () => {
    expect(snapHandle({ start: 19, end: 20 }, "end", 3, [0, 19.5], 20)).toEqual({ start: 19, end: 20 });
  });
});

describe("dragging the whole loop on the count", () => {
  test("keeps the number of 8-counts and goes to the nearest place", () => {
    expect(snapLoop({ start: 2, end: 10 }, 6.9, STOPS)).toEqual({ start: 6, end: 14 });
    expect(snapLoop({ start: 2, end: 10 }, -5, STOPS)).toEqual({ start: 0, end: 6 });
  });

  test("stops where it still fits in the video", () => {
    expect(snapLoop({ start: 2, end: 10 }, 19, STOPS)).toEqual({ start: 14, end: 20 });
    expect(snapLoop({ start: 0, end: 20 }, 9, STOPS)).toEqual({ start: 0, end: 20 });
  });

  test("puts a loop that was set by hand on the count", () => {
    expect(snapLoop({ start: 6.4, end: 13.2 }, 6.4, STOPS)).toEqual({ start: 6, end: 14 });
    // Both ends are nearest to the same 1, so it covers one 8-count from there.
    expect(snapLoop({ start: 9.5, end: 11 }, 9.5, STOPS)).toEqual({ start: 10, end: 14 });
    expect(snapLoop({ start: 0.3, end: 1.3 }, 0.3, [0, 1.6])).toEqual({ start: 0, end: 1.6 });
  });
});

test("the 8-count at a moment is the one around it", () => {
  expect(eightCountAt(7, STOPS)).toEqual({ start: 6, end: 10 });
  expect(eightCountAt(6, STOPS)).toEqual({ start: 6, end: 10 });
  expect(eightCountAt(0, STOPS)).toEqual({ start: 0, end: 2 });
  expect(eightCountAt(20, STOPS)).toEqual({ start: 18, end: 20 });
  // Before the first place and after the last one, it's the closest.
  expect(eightCountAt(0.2, [0.9, 4.9])).toEqual({ start: 0.9, end: 4.9 });
  expect(eightCountAt(5.7, [0.9, 4.9])).toEqual({ start: 0.9, end: 4.9 });
});

test("stepping goes to the next or the previous place, and stays at the last one", () => {
  expect(stopFrom(6, "later", STOPS)).toBe(10);
  expect(stopFrom(6, "earlier", STOPS)).toBe(2);
  expect(stopFrom(6.1, "earlier", STOPS)).toBe(6);
  expect(stopFrom(20, "later", STOPS)).toBe(20);
  expect(stopFrom(0, "earlier", STOPS)).toBe(0);
});

test("a 1 just before the start of the video is at the start", () => {
  expect(onesIn({ ...count, one: -0.05 }, 9)).toEqual([0, 3.95, 7.95]);
});

test("1 goes to the beat nearest a moment", () => {
  expect(oneIsAt(count, 7.35)).toEqual({ ...count, one: 7.5 });
  expect(oneIsAt(count, 0.15)).toEqual({ ...count, one: 0 });
});

test("1 goes halfway between two beats when the dancer says so, because the music can be heard half a beat off", () => {
  expect(oneIsAt(count, 7.2)).toEqual({ ...count, one: 7.25 });
});

test("the count can be moved a little", () => {
  expect(shiftCount(count, "later").one).toBeCloseTo(6.05);
  expect(shiftCount(count, "sooner").one).toBeCloseTo(5.95);
});

describe("tapping", () => {
  test("adds up while the video plays on", () => {
    expect(addTap([], 3)).toEqual([3]);
    expect(addTap([3, 3.5], 4)).toEqual([3, 3.5, 4]);
    expect(addTap([3], 5.5)).toEqual([3, 5.5]);
  });

  test("starts again when the video went back, stood still, or a long time passed", () => {
    expect(addTap([3, 3.5], 1)).toEqual([1]);
    expect(addTap([3, 3.5], 3.5)).toEqual([3.5]);
    expect(addTap([3, 3.5], 6.1)).toEqual([6.1]);
  });
});

describe("the count from eight taps", () => {
  const noMusic = () => null;
  // A dancer who taps 1 to 8 from 3 seconds, up to 0.04 seconds off.
  const uneven = [0.03, -0.04, 0.02, 0.01, -0.03, 0.04, -0.01, -0.02].map((off, beat) => 3 + beat * 0.5 + off);

  test("evens out uneven taps", () => {
    const { one, beat, trust } = countFromTaps(uneven, noMusic)!;
    expect(one).toBeCloseTo(3, 1);
    expect(Math.abs(beat - 0.5)).toBeLessThan(0.01);
    expect(trust).toBe("taps");
  });

  test("uses the music's beat when it agrees, with 1 where it was tapped", () => {
    const music: Count = { one: 0.46, beat: 0.498, trust: "clear" };
    const found = countFromTaps(uneven, () => music)!;
    expect(found).toMatchObject({ beat: 0.498, trust: "clear" });
    expect(found.one).toBeCloseTo(0.46 + 5 * 0.498);
  });

  test("keeps to the taps when the music lies between them, or has another tempo", () => {
    expect(countFromTaps(uneven, () => ({ one: 3.25, beat: 0.5, trust: "clear" }))?.trust).toBe("taps");
    expect(countFromTaps(uneven, () => ({ one: 3, beat: 0.54, trust: "clear" }))?.trust).toBe("taps");
  });

  test("is refused when it's slower than 40 or faster than 210 beats a minute", () => {
    const every = (beat: number) => Array.from({ length: 8 }, (_, tap) => 1 + tap * beat);
    expect(countFromTaps(every(1.6), noMusic)).toBeNull();
    expect(countFromTaps(every(0.27), noMusic)).toBeNull();
    expect(countFromTaps(every(1.45), noMusic)).not.toBeNull();
    expect(countFromTaps(every(0.29), noMusic)).not.toBeNull();
  });
});
