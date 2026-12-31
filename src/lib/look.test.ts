import { expect, it } from "vitest";
import { placeOn } from "./look";

it("places the number where it lies on the picture", () => {
  // The picture is 100 wide in a box of 200, so it starts at 60.
  const place = placeOn({ x: 10, y: 0, width: 200, height: 200 }, 0.5, { x: 100, y: 10, width: 20, height: 20 });
  expect(place).toEqual({ x: 0.5, y: 0.1, size: 0.1 });
});

it("moves a number that lies above a wide picture onto it", () => {
  // The picture is 100 high in a box of 200, so it starts at 50.
  const place = placeOn({ x: 0, y: 0, width: 200, height: 200 }, 2, { x: 90, y: 6, width: 20, height: 20 });
  expect(place).toEqual({ x: 0.5, y: 0.1, size: 0.2 });
});
