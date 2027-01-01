// The beat under the sample dance, made from plain waves and noise, so there are no rights to clear.
import { BEATS_PER_MINUTE, LENGTH } from "./dance.mjs";

export const RATE = 44_100;
const BEAT = 60 / BEATS_PER_MINUTE;

// The same noise every time, so the file can be made again.
let seed = 1;
const noise = () => {
  seed = (seed * 16_807) % 2_147_483_647;
  return (seed / 2_147_483_647) * 2 - 1;
};

const wave = (frequency, seconds) => Math.sin(2 * Math.PI * frequency * seconds);

// Each sound: how long it lasts in seconds, and its height at a moment.
const kick = [0.3, (t) => 0.85 * Math.exp(-t * 13) * Math.sin(2 * Math.PI * (48 * t + 5 * (1 - Math.exp(-t * 32))))];
const clap = () => {
  let last = 0;
  return [0.2, (t) => {
    const sound = noise();
    const sharp = sound - last;
    last = sound;
    return 0.2 * Math.exp(-t * 24) * sharp;
  }];
};
const hat = () => {
  let last = 0;
  return [0.05, (t) => {
    const sound = noise();
    const sharp = sound - last;
    last = sound;
    return 0.055 * Math.exp(-t * 90) * sharp;
  }];
};
const bass = (frequency) => [0.4, (t) =>
  0.3 * Math.min(1, t * 150) * Math.exp(-t * 5) * (wave(frequency, t) + 0.4 * wave(2 * frequency, t))];
const pluck = (frequency) => [0.5, (t) =>
  0.13 * Math.min(1, t * 300) * Math.exp(-t * 8) * (wave(frequency, t) + 0.3 * wave(3 * frequency, t))];

// Notes for one 8-count, as [beat, frequency]. They change halfway, and the 1 of every 8-count rings highest.
const BASS = [[0, 55], [1.5, 55], [2.5, 65.4], [4, 49], [5.5, 49], [6.5, 58.3], [7.5, 49]];
const PLUCKS = [[0, 880], [0.5, 659.3], [2, 523.3], [3, 587.3], [4, 659.3], [4.5, 523.3], [6, 392], [7, 440]];

/** The whole beat as a 16-bit mono WAV file. */
export const makeBeat = () => {
  const sound = new Float64Array(Math.round(LENGTH * RATE));
  const add = (beat, [length, height]) => {
    const start = Math.round(beat * BEAT * RATE);
    for (let i = 0; i < length * RATE && start + i < sound.length; i += 1) sound[start + i] += height(i / RATE);
  };
  for (let beat = 0; beat < LENGTH / BEAT - 0.01; beat += 1) {
    add(beat, beat % 2 ? clap() : kick);
    if (beat % 8 === 5) add(beat + 0.5, kick);
    add(beat, hat());
    add(beat + 0.5, hat());
    if (beat % 8 === 0) {
      for (const [at, frequency] of BASS) add(beat + at, bass(frequency));
      for (const [at, frequency] of PLUCKS) add(beat + at, pluck(frequency));
    }
  }

  const file = Buffer.alloc(44 + sound.length * 2);
  file.write("RIFF", 0);
  file.writeUInt32LE(file.length - 8, 4);
  file.write("WAVEfmt ", 8);
  file.writeUInt32LE(16, 16);
  file.writeUInt16LE(1, 20);
  file.writeUInt16LE(1, 22);
  file.writeUInt32LE(RATE, 24);
  file.writeUInt32LE(RATE * 2, 28);
  file.writeUInt16LE(2, 32);
  file.writeUInt16LE(16, 34);
  file.write("data", 36);
  file.writeUInt32LE(sound.length * 2, 40);
  // Bends the loudest moments instead of cutting them off.
  sound.forEach((height, i) => file.writeInt16LE(Math.round(Math.tanh(height) * 26_000), 44 + i * 2));
  return file;
};
