import type { Count } from "./eight-counts";

// Finds the beat in a dance's sound. Nothing here knows about the browser: the sound comes in as plain numbers.
// The numbers below were tuned on made-up songs, and tried with real dances on an iPhone.

/** Sound in one channel. `late` is how many seconds after the video's start it begins. */
export type Sound = { samples: Float32Array; rate: number; late: number };

/** How much louder the sound gets, 100 times a second. `firstAt` is the moment in the video of the first one. */
export type Rises = { sizes: Float32Array; firstAt: number };

// The sound is looked at in short windows, this many a second and this many samples long.
const PER_SECOND = 100;
const WINDOW = 1024;
const SHORTEST = 3;
const SILENCE = 1e-4;
// The windows are split into this many bands of pitch, from low to high, in hertz.
const BANDS = 24;
const LOWEST = 40;
const DEEP = 150;
// A new sound shows up as soon as it enters the end of a window, so its moment is near that end.
const HEARD_AT = 0.8;
// The loudness is compared with the average of this many windows on either side.
const AROUND = 50;
const LARGEST_RISE = 8;

// Gaps between beats are counted in windows, so 50 is 120 beats a minute.
const GAPS = { shortest: 30, longest: 100 };
// A tempo to stay close to allows more, because the dancer chose it.
const GAPS_NEAR = { shortest: 24, longest: 160 };
const SAME_TEMPO = 0.05;
const LIKELIEST_TEMPO = 118;
const LONGEST_ECHO = 820;
const SHORTEST_ECHO = 22;
const LEAST_OVERLAP = 50;
const STAY_NEAR_THE_GAP = 600;
// How far the beats may lie from an even grid, in windows, and how many of them have to.
const ON_THE_GRID = 5;
const MOST = 0.7;
const GRID_NEARLY_AS_LOUD = 0.6;
const CLEAR = 2.2;

const isSilent = (samples: Float32Array) => {
  let power = 0;
  for (let at = 0; at < samples.length; at += 7) power += samples[at] ** 2;
  return Math.sqrt(power / (samples.length / 7)) < SILENCE;
};

const wave = (length: number, value: (turn: number) => number) =>
  Float32Array.from({ length }, (_, at) => value((2 * Math.PI * at) / WINDOW));
const FADE = wave(WINDOW, (turn) => 0.5 - 0.5 * Math.cos(turn));
const COSINE = wave(WINDOW / 2, Math.cos);
const SINE = wave(WINDOW / 2, Math.sin);

// Splits one window of sound into its pitches: a fast Fourier transform. The answer is written into `real` and
// `imaginary`.
function splitIntoPitches(samples: Float32Array, from: number, real: Float32Array, imaginary: Float32Array) {
  for (let at = 0, reversed = 0; at < WINDOW; at += 1) {
    real[reversed] = samples[from + at] * FADE[at];
    imaginary[reversed] = 0;
    // Counts up in binary with the digits the other way round, which is the order the next step needs.
    let digit = WINDOW >> 1;
    while (reversed & digit) {
      reversed ^= digit;
      digit >>= 1;
    }
    reversed |= digit;
  }
  for (let length = 2; length <= WINDOW; length *= 2) {
    const half = length / 2;
    const step = WINDOW / length;
    for (let start = 0; start < WINDOW; start += length) {
      for (let at = 0; at < half; at += 1) {
        const cosine = COSINE[at * step];
        const sine = SINE[at * step];
        const one = start + at;
        const other = one + half;
        const turnedReal = real[other] * cosine + imaginary[other] * sine;
        const turnedImaginary = imaginary[other] * cosine - real[other] * sine;
        real[other] = real[one] - turnedReal;
        imaginary[other] = imaginary[one] - turnedImaginary;
        real[one] += turnedReal;
        imaginary[one] += turnedImaginary;
      }
    }
  }
}

// Takes away the average around each moment, so a loud chorus doesn't drown out a quiet verse. The result is 1 on
// average.
function evenOut(rises: Float32Array): Float32Array {
  const out = new Float32Array(rises.length);
  let sum = 0;
  let mean = 0;
  for (let at = -AROUND; at < rises.length; at += 1) {
    if (at + AROUND < rises.length) sum += rises[at + AROUND];
    if (at - AROUND - 1 >= 0) sum -= rises[at - AROUND - 1];
    if (at < 0) continue;
    out[at] = Math.max(0, rises[at] - sum / (2 * AROUND + 1));
    mean += out[at] / rises.length;
  }
  return out.map((rise) => (mean ? Math.min(rise / mean, LARGEST_RISE) : 0));
}

/**
 * Listens to a sound once, which is the slow part. Gives how much louder it gets at every moment, because drums and
 * new notes stand out there. Null when it's silent or shorter than 3 seconds.
 */
export function listen({ samples, rate, late }: Sound): Rises | null {
  const hop = rate / PER_SECOND;
  const windows = Math.floor((samples.length - WINDOW) / hop);
  if (windows < PER_SECOND * SHORTEST || isSilent(samples)) return null;

  const highest = rate / 2 - 100;
  const edges = Array.from({ length: BANDS + 1 }, (_, band) =>
    Math.round((LOWEST * Math.pow(highest / LOWEST, band / BANDS) * WINDOW) / rate),
  );
  const real = new Float32Array(WINDOW);
  const imaginary = new Float32Array(WINDOW);
  const all = new Float32Array(windows);
  const deep = new Float32Array(windows);
  let before = new Float32Array(BANDS);
  let now = new Float32Array(BANDS);
  for (let at = 0; at < windows; at += 1) {
    splitIntoPitches(samples, Math.round(at * hop), real, imaginary);
    for (let band = 0; band < BANDS; band += 1) {
      let energy = 0;
      const end = Math.max(edges[band + 1], edges[band] + 1);
      for (let pitch = edges[band]; pitch < end; pitch += 1) energy += real[pitch] ** 2 + imaginary[pitch] ** 2;
      now[band] = Math.log(1 + 100 * Math.sqrt(energy));
      const rise = at ? Math.max(0, now[band] - before[band]) : 0;
      all[at] += rise;
      if ((edges[band] * rate) / WINDOW < DEEP) deep[at] += rise;
    }
    [before, now] = [now, before];
  }

  // The low sounds, a kick drum or a bass, count as much as all the others together, because voices hardly reach them.
  const evenAll = evenOut(all);
  const evenDeep = evenOut(deep);
  const both = evenAll.map((rise, at) => (rise + evenDeep[at]) / 2);
  const sizes = both.map((rise, at) => 0.25 * (both[at - 1] || 0) + 0.5 * rise + 0.25 * (both[at + 1] || 0));
  return { sizes, firstAt: late + (HEARD_AT * WINDOW) / rate };
}

// The gap between beats is the one at which the sound best lines up with itself, a beat or more later.
function likeliestGap(sizes: Float32Array, near?: number): number {
  const echoes = Array.from({ length: Math.min(LONGEST_ECHO, sizes.length - 60) }, (_, gap) => {
    const overlap = sizes.length - gap;
    if (gap < SHORTEST_ECHO || overlap < LEAST_OVERLAP) return 0;
    let sum = 0;
    for (let at = 0; at < overlap; at += 1) sum += sizes[at] * sizes[at + gap];
    return sum / overlap - 1;
  });
  const echo = (gap: number) => Math.max(echoes[gap - 1] || 0, echoes[gap] || 0, echoes[gap + 1] || 0);

  const { shortest, longest } = near ? GAPS_NEAR : GAPS;
  let best = { gap: 50, score: -1 };
  for (let gap = shortest; gap <= longest; gap += 1) {
    const tempo = (60 * PER_SECOND) / gap;
    if (near && Math.abs(near / tempo - 1) > SAME_TEMPO) continue;
    const likely = Math.exp(-0.5 * Math.pow(Math.log2(tempo / LIKELIEST_TEMPO) / 0.7, 2));
    const score = likely * (echo(gap) + 0.5 * echo(2 * gap) + echo(4 * gap) + 0.5 * echo(8 * gap));
    if (score > best.score) best = { gap, score };
  }
  return best.gap;
}

// The loudest row of beats through the whole song that stays near a gap but may speed up and slow down.
function followBeats(sizes: Float32Array, gap: number): number[] {
  const windows = sizes.length;
  const totals = new Float32Array(windows);
  const cameFrom = new Int32Array(windows).fill(-1);
  for (let at = 0; at < windows; at += 1) {
    let best = 0;
    for (let previous = Math.max(0, at - 2 * gap); previous <= at - gap / 2; previous += 1) {
      const total = totals[previous] - STAY_NEAR_THE_GAP * Math.log((at - previous) / gap) ** 2;
      if (total > best) {
        best = total;
        cameFrom[at] = previous;
      }
    }
    totals[at] = sizes[at] + best;
  }
  let last = windows - 1;
  for (let at = Math.max(0, windows - gap); at < windows; at += 1) if (totals[at] > totals[last]) last = at;
  const beats: number[] = [];
  for (let at = last; at >= 0; at = cameFrom[at]) beats.push(at);
  return beats;
}

// The even grid that fits the sound best: its gap, its first beat, and how loud the sound gets on it.
function bestGrid(sizes: Float32Array, near: number) {
  let best = { gap: near, first: 0, loudness: -1 };
  for (let gap = near - 1.5; gap <= near + 1.5; gap += 0.02) {
    for (let first = 0; first < gap; first += 1) {
      let sum = 0;
      let beats = 0;
      for (let at = first; at < sizes.length; at += gap, beats += 1) sum += sizes[Math.round(at)] || 0;
      if (sum / beats > best.loudness) best = { gap, first, loudness: sum / beats };
    }
  }
  return best;
}

/**
 * The beat in a sound, or the one closest to a tempo when that is given, in beats a minute. Its `one` is on a beat,
 * but which beat is a 1 can't be heard. It's always even, which most songs are. When the song doesn't keep to it,
 * or hardly gets louder on it, the beat is unclear.
 */
export function findBeat({ sizes, firstAt }: Rises, near?: number): Count {
  const gap = likeliestGap(sizes, near);
  const grid = bestGrid(sizes, gap);
  const beats = followBeats(sizes, gap);

  const distances = beats.map((at) => {
    const turns = (at - grid.first) / grid.gap;
    return Math.abs(turns - Math.round(turns)) * grid.gap;
  });
  distances.sort((one, other) => one - other);
  const loudness = beats.reduce((sum, at) => sum + sizes[at], 0) / beats.length;
  const steady =
    distances[Math.floor(distances.length * MOST)] <= ON_THE_GRID || grid.loudness > GRID_NEARLY_AS_LOUD * loudness;

  return {
    one: firstAt + grid.first / PER_SECOND,
    beat: grid.gap / PER_SECOND,
    trust: steady && grid.loudness >= CLEAR ? "clear" : "unclear",
  };
}
