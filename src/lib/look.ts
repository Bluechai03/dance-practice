import { clamp } from "./clamp";
import type { Count } from "./eight-counts";
import type { Loop } from "./loop";

/** What the dancer sees. `part` is null for the whole video. */
export type Look = { part: Loop | null; mirrored: boolean; speed: number; count: Count | null };

/** Where the number of the count goes on the picture: its middle and its size, as shares of the picture's width and height. */
export type NumberPlace = { x: number; y: number; size: number };

type Box = { x: number; y: number; width: number; height: number };

/**
 * Where a square lies on the picture of a video. The video's box can be larger than the picture, with empty space around
 * it. A square in that space is moved onto the picture. `shape` is the picture's width divided by its height.
 */
export function placeOn(box: Box, shape: number, square: Box): NumberPlace {
  const width = Math.min(box.width, box.height * shape);
  const height = width / shape;
  const half = square.width / 2;
  const x = square.x + half - (box.x + (box.width - width) / 2);
  const y = square.y + half - (box.y + (box.height - height) / 2);
  return {
    x: clamp(x, half, Math.max(half, width - half)) / width,
    y: clamp(y, half, Math.max(half, height - half)) / height,
    size: square.width / height,
  };
}
