import { expect, test } from "vitest";
import { exactClock } from "./clock";

test("shows minutes, seconds and tenths", () => {
  expect(exactClock(0)).toBe("0:00.0");
  expect(exactClock(65.3)).toBe("1:05.3");
});

test("rounding up to a full minute moves on to the next minute", () => {
  expect(exactClock(59.96)).toBe("1:00.0");
});
