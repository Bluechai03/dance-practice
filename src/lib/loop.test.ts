import { describe, expect, test } from "vitest";
import { moveHandle, moveLoop, nudgeHandle } from "./loop";

// A 20 second video with a loop from 5 to 9 seconds, unless a test says otherwise.
const DURATION = 20;
const loop = { start: 5, end: 9 };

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
