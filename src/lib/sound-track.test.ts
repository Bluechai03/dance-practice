import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { takeSoundTrack } from "./sound-track";

// The samples are made with ffmpeg. The .aac files are what ffmpeg itself takes out of the videos, with
// `ffmpeg -i <video> -vn -c copy -f adts <name>.aac`.
const sample = (name: string) =>
  new Uint8Array(readFileSync(path.join(__dirname, "sound-track-samples", name))).buffer as ArrayBuffer;

for (const [video, sound, late] of [
  // How late is what `ffprobe` gives for the first piece of sound.
  ["sound-only.mp4", "sound-only.aac", -0.04644],
  ["late-sound.mov", "late-sound.aac", 0.268],
] as const) {
  test(`takes the same sound out of ${video} as ffmpeg does`, () => {
    const track = takeSoundTrack(sample(video))!;
    expect(Buffer.from(track.bytes).equals(Buffer.from(sample(sound)))).toBe(true);
    expect(track.late).toBeCloseTo(late, 4);
  });
}

test("there's nothing to take from a video without sound, or from another kind of file", () => {
  expect(takeSoundTrack(sample("no-sound.mp4"))).toBeNull();
  expect(takeSoundTrack(sample("sound-only.aac"))).toBeNull();
  expect(takeSoundTrack(new ArrayBuffer(0))).toBeNull();
});
