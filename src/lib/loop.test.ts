import { describe, expect, test } from "vitest";
import { isValidLoop, jumpBackTo, moveHandle, moveLoop, newLoop, nudgeHandle, fitLoop } from "./loop";

// A 20 second video with a loop from 5 to 9 seconds, unless a test says otherwise.
const DURATION = 20;
const loop = { start: 5, end: 9 };

describe("a new loop", () => {
  test("starts at the given moment, to the nearest tenth, and lasts 4 seconds", () => {
    expect(newLoop(5, DURATION)).toEqual({ start: 5, end: 9 });
    expect(newLoop(0.001, DURATION)).toEqual({ start: 0, end: 4 });
  });

  test("starts earlier when there isn't room for it at the end of the video", () => {
    expect(newLoop(20, DURATION)).toEqual({ start: 16, end: 20 });
  });

  test("covers the whole of a video that's shorter than 4 seconds", () => {
    expect(newLoop(2, 3)).toEqual({ start: 0, end: 3 });
  });
});

describe("moving a handle", () => {
  test("moves the handle to where it's dragged, and leaves the other one alone", () => {
    expect(moveHandle(loop, "start", 6, DURATION)).toEqual({ start: 6, end: 9 });
    expect(moveHandle(loop, "end", 12, DURATION)).toEqual({ start: 5, end: 12 });
  });

  test("stops at the start and the end of the video", () => {
    expect(moveHandle(loop, "start", -3, DURATION)).toEqual({ start: 0, end: 9 });
    expect(moveHandle(loop, "end", 25, DURATION)).toEqual({ start: 5, end: 20 });
  });

  test("stops 1 second from the other handle, so the two never cross", () => {
    expect(moveHandle(loop, "start", 8.5, DURATION)).toEqual({ start: 8, end: 9 });
    expect(moveHandle(loop, "start", 15, DURATION)).toEqual({ start: 8, end: 9 });
    expect(moveHandle(loop, "end", 5.5, DURATION)).toEqual({ start: 5, end: 6 });
    expect(moveHandle(loop, "end", 2, DURATION)).toEqual({ start: 5, end: 6 });
  });
});

describe("nudging a handle", () => {
  test("moves it by 0.1 seconds, earlier or later", () => {
    expect(nudgeHandle(loop, "start", "later", DURATION).start).toBeCloseTo(5.1);
    expect(nudgeHandle(loop, "start", "earlier", DURATION).start).toBeCloseTo(4.9);
    expect(nudgeHandle(loop, "end", "later", DURATION).end).toBeCloseTo(9.1);
    expect(nudgeHandle(loop, "end", "earlier", DURATION).end).toBeCloseTo(8.9);
  });

  test("stops at the same limits as dragging", () => {
    expect(nudgeHandle({ start: 0, end: 9 }, "start", "earlier", DURATION)).toEqual({ start: 0, end: 9 });
    expect(nudgeHandle({ start: 5, end: 20 }, "end", "later", DURATION)).toEqual({ start: 5, end: 20 });
    expect(nudgeHandle({ start: 5, end: 6 }, "start", "later", DURATION)).toEqual({ start: 5, end: 6 });
    expect(nudgeHandle({ start: 5, end: 6 }, "end", "earlier", DURATION)).toEqual({ start: 5, end: 6 });
  });
});

describe("moving the whole loop", () => {
  test("keeps its length", () => {
    expect(moveLoop(loop, 10, DURATION)).toEqual({ start: 10, end: 14 });
    expect(moveLoop(loop, 2, DURATION)).toEqual({ start: 2, end: 6 });
  });

  test("stops at the start and the end of the video, and still keeps its length", () => {
    expect(moveLoop(loop, -3, DURATION)).toEqual({ start: 0, end: 4 });
    expect(moveLoop(loop, 18, DURATION)).toEqual({ start: 16, end: 20 });
  });
});

describe("checking a loop", () => {
  test("accepts a loop inside the video, up to the whole video and down to 1 second", () => {
    expect(isValidLoop(loop, DURATION)).toBe(true);
    expect(isValidLoop({ start: 0, end: 20 }, DURATION)).toBe(true);
    expect(isValidLoop({ start: 5, end: 6 }, DURATION)).toBe(true);
  });

  test.each([
    ["ends before it starts", { start: 9, end: 5 }],
    ["is shorter than 1 second", { start: 5, end: 5.9 }],
    ["starts before the video", { start: -1, end: 5 }],
    ["ends after the video", { start: 15, end: 21 }],
    ["has a time that isn't a number", { start: NaN, end: 9 }],
  ])("rejects a loop that %s", (_, broken) => {
    expect(isValidLoop(broken, DURATION)).toBe(false);
  });

  // A 1 second loop can come out a hair shorter, because of how computers store decimals.
  test("accepts every loop that dragging and nudging can make", () => {
    for (let tenths = 10; tenths <= 200; tenths++) {
      const shortest = moveHandle({ start: 0, end: tenths / 10 }, "start", DURATION, DURATION);
      expect(shortest).toSatisfy((made) => isValidLoop(made, DURATION));
      for (const to of [0.1, 3.3, 7.7, DURATION]) {
        expect(moveLoop(shortest, to, DURATION)).toSatisfy((made) => isValidLoop(made, DURATION));
      }
    }
  });
});

describe("a video shorter than 1 second", () => {
  const whole = { start: 0, end: 0.6 };

  test("has one possible loop, the whole video", () => {
    expect(isValidLoop(whole, 0.6)).toBe(true);
    expect(isValidLoop({ start: 0, end: 0.5 }, 0.6)).toBe(false);
  });

  test("keeps that loop when it's dragged", () => {
    expect(moveHandle(whole, "start", 0.3, 0.6)).toEqual(whole);
    expect(moveHandle(whole, "end", 0.3, 0.6)).toEqual(whole);
    expect(moveLoop(whole, 0.3, 0.6)).toEqual(whole);
  });

  test("can't be looped when its length is 0", () => {
    expect(isValidLoop({ start: 0, end: 0 }, 0)).toBe(false);
  });
});

describe("jumping back while playing", () => {
  test("goes to the loop's start when the loop's end is reached", () => {
    expect(jumpBackTo(loop, 9, DURATION)).toBe(5);
    // The video is checked many times a second, so it's usually found slightly past the end.
    expect(jumpBackTo(loop, 9.02, DURATION)).toBe(5);
    expect(jumpBackTo({ start: 0, end: 4 }, 4, DURATION)).toBe(0);
  });

  test("jumps a moment early when the loop ends with the video, before the video stops by itself", () => {
    expect(jumpBackTo({ start: 16, end: 20 }, 19.92, DURATION)).toBe(16);
    expect(jumpBackTo({ start: 16, end: 20 }, 19.8, DURATION)).toBeNull();
  });

  test("doesn't jump before that", () => {
    expect(jumpBackTo(loop, 5, DURATION)).toBeNull();
    expect(jumpBackTo(loop, 8.99, DURATION)).toBeNull();
  });

  test("lets the video play into the loop from before it", () => {
    expect(jumpBackTo(loop, 2, DURATION)).toBeNull();
  });

  test("goes to the loop's start from anywhere after it", () => {
    expect(jumpBackTo(loop, 15, DURATION)).toBe(5);
  });
});

describe("a loop made for a longer video", () => {
  test("stays as it is when it fits", () => {
    expect(fitLoop({ start: 2, end: 6 }, 10)).toEqual({ start: 2, end: 6 });
  });

  test("moves back to end with the video", () => {
    expect(fitLoop({ start: 8, end: 12 }, 10)).toEqual({ start: 6, end: 10 });
  });

  test("covers the whole video when it is longer than that", () => {
    expect(fitLoop({ start: 3, end: 30 }, 10)).toEqual({ start: 0, end: 10 });
  });
});
