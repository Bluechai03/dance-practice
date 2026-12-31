import { describe, expect, it } from "vitest";
import { stretch } from "./stretch";

const RATE = 8000;
const tone = (pitch: number, seconds: number) =>
  Float32Array.from({ length: seconds * RATE }, (_, at) => Math.sin((2 * Math.PI * pitch * at) / RATE));

const slowed = (sound: Float32Array, speed: number) => {
  const pieces = [...stretch([sound], RATE, speed, Math.round(sound.length / speed))].map(([part]) => [...part]);
  return pieces.flat();
};

// How many times a second the wave goes up through zero.
const pitchOf = (samples: number[]) =>
  samples.filter((sample, at) => at > 0 && samples[at - 1] < 0 && sample >= 0).length / (samples.length / RATE);

describe("stretch", () => {
  it.each([0.25, 0.5, 0.75])("at %s× lasts longer and keeps the pitch and the loudness", (speed) => {
    const slow = slowed(tone(220, 2), speed);
    expect(slow.length).toBe(Math.round((2 * RATE) / speed));
    expect(Math.abs(pitchOf(slow) - 220)).toBeLessThan(4);
    const loudness = Math.sqrt(slow.reduce((sum, sample) => sum + sample ** 2, 0) / slow.length);
    expect(loudness).toBeGreaterThan(0.65);
  });

  it("changes nothing at full speed", () => {
    const sound = tone(220, 1);
    expect(slowed(sound, 1)).toEqual([...sound]);
  });

  it.each([0.5, 0.75])("at %s× keeps a drum on its beat", (speed) => {
    const sound = new Float32Array(4 * RATE);
    const beats = [0.5, 1.5, 2.5, 3.5];
    for (const beat of beats) for (let at = 0; at < 400; at += 1) sound[beat * RATE + at] = Math.sin(at * 0.6) * Math.exp(-at / 80);
    const slow = slowed(sound, speed);
    for (const beat of beats) {
      const around = slow.map((sample, at) => (Math.abs(at / RATE - beat / speed) < 0.2 ? Math.abs(sample) : 0));
      const loudest = around.indexOf(Math.max(...around)) / RATE;
      expect(Math.abs(loudest - beat / speed)).toBeLessThan(0.05);
    }
  });

  it("keeps the channels apart", () => {
    const [left, right] = [tone(220, 1), new Float32Array(RATE)];
    for (const part of stretch([left, right], RATE, 0.5, 2 * RATE)) expect(part[1].every((sample) => sample === 0)).toBe(true);
  });
});
