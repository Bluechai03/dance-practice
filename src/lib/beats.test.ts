import { describe, expect, test } from "vitest";
import { findBeat, listen } from "./beats";
import { countFromTaps, type Count } from "./eight-counts";

const RATE = 12000;
const FIRST_BEAT = 0.37;

// Made-up songs of 30 seconds with a known beat. The noise in them is the same every time.
function song(style: "four on the floor" | "reggaeton" | "soft" | "with a break", tempo: number, voice = 0) {
  let seed = 1;
  const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const samples = new Float32Array(30 * RATE);
  const add = (from: number, length: number, sound: (seconds: number) => number) => {
    const first = Math.round(from * RATE);
    for (let at = 0; at < length * RATE && first + at < samples.length; at += 1) samples[first + at] += sound(at / RATE);
  };
  const kick = (at: number) =>
    add(at, 0.2, (t) => 0.8 * Math.sin(2 * Math.PI * (50 * t + 8 * (1 - Math.exp(-t * 30)))) * Math.exp(-t * 18));
  const snare = (at: number) => add(at, 0.15, (t) => 0.5 * noise() * Math.exp(-t * 25));
  const note = (at: number, pitch: number, length: number) =>
    add(at, length, (t) => 0.15 * Math.sin(2 * Math.PI * pitch * t) * Math.min(1, t * 60) * Math.exp(-t * 2));

  const beat = 60 / tempo;
  for (let index = 0; FIRST_BEAT + index * beat < 30; index += 1) {
    const at = FIRST_BEAT + index * beat;
    const even = index % 2 === 0;
    if (style === "four on the floor" || (style === "with a break" && (at < 10 || at > 16))) {
      kick(at);
      if (!even) snare(at);
    }
    if (style === "reggaeton") {
      kick(at);
      snare(at + (even ? 0.75 : 0.5) * beat);
    }
    if (style === "soft") note(at, [220, 262, 330, 294][(index >> 2) % 4], beat);
    note(at, [110, 131, 98, 87][(index >> 2) % 4], beat);
  }
  // Syllables at uneven moments, like someone talking over it.
  for (let at = 0; voice && at < 30; ) {
    const length = 0.08 + 0.17 * Math.abs(noise());
    let smooth = 0;
    add(at, length, (t) => {
      smooth = 0.8 * smooth + 0.2 * noise();
      return voice * smooth * Math.sin((Math.PI * t) / length);
    });
    at += length + 0.02 + 0.25 * Math.abs(noise());
  }
  return listen({ samples, rate: RATE, late: 0 })!;
}

// How far the count is from the song's real beats, at worst, over the whole song. In seconds.
const worstMiss = ({ one, beat }: Count, tempo: number) => {
  let worst = 0;
  for (let at = FIRST_BEAT; at < 30; at += 60 / tempo) {
    const beats = (at - one) / beat;
    worst = Math.max(worst, Math.abs(beats - Math.round(beats)) * beat);
  }
  return worst;
};

for (const [style, tempo, voice] of [
  ["four on the floor", 128, 0],
  ["four on the floor", 100, 0.8],
  ["reggaeton", 92, 0],
  ["with a break", 113, 0],
] as const) {
  test(`finds the beat of a ${style} song at ${tempo} a minute${voice ? ", with a voice over it" : ""}`, () => {
    const found = findBeat(song(style, tempo, voice));
    expect(Math.abs(60 / found.beat - tempo)).toBeLessThan(0.3);
    expect(worstMiss(found, tempo)).toBeLessThan(0.07);
    expect(found.trust).toBe("clear");
  });
}

test("a tempo to stay close to brings the beat that was asked for", () => {
  const music = song("four on the floor", 76);
  for (const tempo of [76, 152]) {
    const found = findBeat(music, tempo * 1.02);
    expect(Math.abs(60 / found.beat - tempo)).toBeLessThan(0.5);
    expect(worstMiss(found, 76)).toBeLessThan(0.07);
  }
});

test("talking without music isn't a clear beat", () => {
  let seed = 7;
  const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  let smooth = 0;
  const samples = Float32Array.from({ length: 30 * RATE }, (_, at) => {
    smooth = 0.8 * smooth + 0.2 * noise();
    return smooth * Math.max(0, Math.sin(at / 900) + Math.sin(at / 2171));
  });
  expect(findBeat(listen({ samples, rate: RATE, late: 0 })!).trust).toBe("unclear");
});

test("there is nothing to hear in silence, or in less than 3 seconds", () => {
  expect(listen({ samples: new Float32Array(30 * RATE), rate: RATE, late: 0 })).toBeNull();
  const short = Float32Array.from({ length: 2.5 * RATE }, (_, at) => Math.sin(at / 5));
  expect(listen({ samples: short, rate: RATE, late: 0 })).toBeNull();
});

test("sound that starts late in the video has its beats later", () => {
  const samples = Float32Array.from({ length: 10 * RATE }, (_, at) => Math.sin(at / 20) * Math.exp(-((at % 6000) / 900)));
  const onTime = findBeat(listen({ samples, rate: RATE, late: 0 })!);
  const late = findBeat(listen({ samples, rate: RATE, late: 0.2 })!);
  expect(late.one - onTime.one).toBeCloseTo(0.2);
});

describe("tapping along with a song", () => {
  const tempo = 100;
  const music = song("four on the floor", tempo);
  const tapped = (off: number) => Array.from({ length: 8 }, (_, tap) => FIRST_BEAT + ((10 + tap) * 60) / tempo + off);

  test("takes the song's own beat, so that the count still fits at the end of the video", () => {
    const uneven = tapped(0).map((tap, index) => tap + (index % 2 ? 0.05 : -0.03));
    const found = countFromTaps(uneven, (near) => findBeat(music, near))!;
    expect(found.trust).toBe("clear");
    expect(worstMiss(found, tempo)).toBeLessThan(0.07);
    expect(Math.abs(found.one - tapped(0)[0])).toBeLessThan(0.07);
  });

  test("keeps to the taps when they are clearly between the song's beats", () => {
    const between = tapped(0.3);
    const found = countFromTaps(between, (near) => findBeat(music, near))!;
    expect(found.trust).toBe("taps");
    expect(found.one).toBeCloseTo(between[0]);
  });
});
