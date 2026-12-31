// Slows sound down without making it lower, for a saved video. While the dance plays, the browser does this itself, but
// it doesn't hand over the result. Nothing here knows about the browser: it takes plain numbers and gives them back.
//
// The slow sound is made of short pieces of the original that overlap. Each piece is moved by a hair to where its wave
// continues the piece before it, or the joins would be heard as a flutter.

// In seconds. Long enough to hold a few waves of a deep bass, and short enough not to repeat a drum.
const PIECE = 0.03;
const FURTHEST_MOVE = 0.012;
// The best place is first looked for in steps this large, comparing one sample in this many.
const COARSE = 8;

/**
 * The sound at another speed, in pieces that follow each other. Each piece has the same channels as the original.
 * `length` is how many samples there are in all.
 */
export function* stretch(channels: Float32Array[], rate: number, speed: number, length: number): Generator<Float32Array<ArrayBuffer>[]> {
  const piece = Math.round(PIECE * rate);
  const furthest = Math.round(FURTHEST_MOVE * rate);
  const size = channels[0]?.length ?? 0;

  // All the channels move together, so that left and right stay in step.
  const mono = (at: number) => {
    let sum = 0;
    for (const channel of channels) sum += channel[at] ?? 0;
    return sum;
  };
  const likeness = (a: number, b: number, step: number) => {
    let sum = 0;
    let power = 0;
    for (let at = 0; at < piece; at += step) {
      const other = mono(b + at);
      sum += mono(a + at) * other;
      power += other * other;
    }
    return power > 0 ? sum / Math.sqrt(power) : 0;
  };
  const bestNear = (wanted: number, from: number, to: number, step: number) => {
    // Where all places are equally good, as in silence, it stays in the middle.
    const middle = Math.round((from + to) / 2);
    let best = middle;
    let most = likeness(wanted, middle, step);
    for (let at = from; at <= to; at += step) {
      const found = likeness(wanted, at, step);
      if (found > most) [best, most] = [at, found];
    }
    return best;
  };

  // Where the piece before would go on by itself.
  let next = 0;
  for (let written = 0; written < length; written += piece) {
    const amount = Math.min(piece, length - written);
    const target = Math.round(written * speed);
    let start = next;
    // At full speed, and at the very start, the sound simply goes on.
    if (speed !== 1 && written > 0 && target < size) {
      const near = bestNear(next, target - furthest, target + furthest, COARSE);
      start = bestNear(next, near - COARSE, near + COARSE, 1);
    }
    const from = next;
    yield channels.map((channel) => {
      const part = new Float32Array(amount);
      for (let at = 0; at < amount; at += 1) {
        const share = at / piece;
        part[at] = start === from ? (channel[from + at] ?? 0) : (channel[from + at] ?? 0) * (1 - share) + (channel[start + at] ?? 0) * share;
      }
      return part;
    });
    next = start + piece;
  }
}
