// Safari can refuse to read the sound of a whole video, above all from a .mov. This takes the AAC sound out of an
// .mp4 or .mov by hand, and gives it the plain wrapper (ADTS) that sound files use, which it does read.

/** `late` is how many seconds after the video's start the sound begins. Below zero, it begins before it. */
export type SoundTrack = { bytes: Uint8Array<ArrayBuffer>; late: number };

type Box = { type: string; start: number; end: number };

const WRAPPER = 7;
const MPEG_4_AUDIO = 0x40;

/**
 * The sound track in a video file. Null when there is none, or when it isn't AAC. A damaged file can also make it
 * throw, because it reads past the end.
 */
export function takeSoundTrack(file: ArrayBuffer): SoundTrack | null {
  const data = new DataView(file);

  // The file is a tree of boxes. Each one starts with its length and a name of four letters.
  const nameAt = (at: number) => String.fromCharCode(...new Uint8Array(file, at, 4));
  const wideNumber = (at: number) => data.getUint32(at) * 2 ** 32 + data.getUint32(at + 4);
  const boxesIn = (from: number, to: number) => {
    const boxes: Box[] = [];
    for (let at = from; at + 8 <= to; ) {
      let length = data.getUint32(at);
      let head = 8;
      if (length === 1) {
        length = wideNumber(at + 8);
        head = 16;
      } else if (length === 0) {
        length = to - at;
      }
      if (length < head) break;
      boxes.push({ type: nameAt(at + 4), start: at + head, end: Math.min(at + length, to) });
      at += length;
    }
    return boxes;
  };
  const find = (box: Box | undefined, ...path: string[]) =>
    path.reduce((inside, type) => inside && boxesIn(inside.start, inside.end).find((child) => child.type === type), box);
  // How many ticks a second its times are counted in.
  const ticksPerSecond = (header: Box) => data.getUint32(header.start + (data.getUint8(header.start) ? 20 : 12));

  const movie = find({ type: "file", start: 0, end: file.byteLength }, "moov");
  const track =
    movie &&
    boxesIn(movie.start, movie.end).find((box) => {
      const handler = box.type === "trak" && find(box, "mdia", "hdlr");
      return handler && nameAt(handler.start + 8) === "soun";
    });
  const table = find(track, "mdia", "minf", "stbl");
  const descriptions = find(table, "stsd");
  const sizes = find(table, "stsz");
  const chunkRuns = find(table, "stsc");
  const chunkPlaces = find(table, "stco") ?? find(table, "co64");
  const movieHeader = find(movie, "mvhd");
  const mediaHeader = find(track, "mdia", "mdhd");
  if (!descriptions || !sizes || !chunkRuns || !chunkPlaces || !movieHeader || !mediaHeader) return null;

  const settings = readSettings(data, descriptions, nameAt);
  if (!settings) return null;

  const sameSize = data.getUint32(sizes.start + 4);
  const count = data.getUint32(sizes.start + 8);
  // Every piece of sound takes at least a byte, so more pieces than bytes means a damaged file.
  if (count === 0 || count > file.byteLength) return null;
  const sizeOf = (piece: number) => sameSize || data.getUint32(sizes.start + 12 + 4 * piece);
  let total = 0;
  for (let piece = 0; piece < count; piece += 1) total += sizeOf(piece) + WRAPPER;
  const bytes = new Uint8Array(total);

  // The pieces lie in chunks all over the file. A list of runs says how many are in each chunk, from which chunk on.
  const wide = chunkPlaces.type === "co64";
  const chunks = data.getUint32(chunkPlaces.start + 4);
  const runs = data.getUint32(chunkRuns.start + 4);
  const runStart = (run: number) => chunkRuns.start + 8 + 12 * run;
  let written = 0;
  let piece = 0;
  let run = 0;
  for (let chunk = 0; chunk < chunks && piece < count; chunk += 1) {
    while (run + 1 < runs && data.getUint32(runStart(run + 1)) <= chunk + 1) run += 1;
    const last = Math.min(count, piece + data.getUint32(runStart(run) + 4));
    let at = wide ? wideNumber(chunkPlaces.start + 8 + 8 * chunk) : data.getUint32(chunkPlaces.start + 8 + 4 * chunk);
    for (; piece < last; piece += 1) {
      const size = sizeOf(piece);
      bytes.set(wrapper(settings, size + WRAPPER), written);
      bytes.set(new Uint8Array(file, at, size), written + WRAPPER);
      written += size + WRAPPER;
      at += size;
    }
  }

  // A list of edits says how much silence comes first, and how much of the sound's start is skipped.
  let late = 0;
  const edits = find(track, "edts", "elst");
  if (edits) {
    const wideTimes = data.getUint8(edits.start) === 1;
    const amount = data.getUint32(edits.start + 4);
    for (let edit = 0, at = edits.start + 8; edit < amount; edit += 1, at += wideTimes ? 20 : 12) {
      const length = wideTimes ? wideNumber(at) : data.getUint32(at);
      const from = wideTimes ? data.getInt32(at + 8) * 2 ** 32 + data.getUint32(at + 12) : data.getInt32(at + 4);
      if (from >= 0) {
        late -= from / ticksPerSecond(mediaHeader);
        break;
      }
      late += length / ticksPerSecond(movieHeader);
    }
  }
  return { bytes: bytes.subarray(0, written), late };
}

type Settings = { kind: number; rate: number; channels: number };

// What a decoder has to know about the sound. The rate is its place in a fixed list, as in the file.
function readSettings(data: DataView, descriptions: Box, nameAt: (at: number) => string): Settings | null {
  const entry = descriptions.start + 8;
  if (nameAt(entry + 4) !== "mp4a") return null;
  // They are in a box called esds. In a .mov it can lie one level deeper, so this looks for its name.
  let at = entry + 8;
  while (at + 4 < descriptions.end && nameAt(at) !== "esds") at += 1;
  if (at + 4 >= descriptions.end) return null;
  at += 8;

  // Inside are parts within parts, each with a number for what it is and a length of one or more bytes.
  const openPart = () => {
    const part = data.getUint8(at);
    do at += 1;
    while (data.getUint8(at) & 128);
    at += 1;
    return part;
  };
  openPart();
  const flags = data.getUint8(at + 2);
  at += 3 + (flags & 128 ? 2 : 0) + (flags & 32 ? 2 : 0);
  if (openPart() !== 4 || data.getUint8(at) !== MPEG_4_AUDIO) return null;
  at += 13;
  if (openPart() !== 5) return null;

  const packed = data.getUint16(at);
  const written = packed >> 11;
  // The richer kinds of AAC are plain AAC with an extra that decoders find by themselves.
  const kind = written === 5 || written === 29 ? 2 : written;
  const rate = (packed >> 7) & 15;
  const channels = (packed >> 3) & 15;
  return kind <= 4 && rate <= 12 && channels >= 1 && channels <= 7 ? { kind, rate, channels } : null;
}

// The seven bytes before each piece of sound. `length` counts them too.
const wrapper = ({ kind, rate, channels }: Settings, length: number) => [
  255,
  241,
  ((kind - 1) << 6) | (rate << 2) | (channels >> 2),
  ((channels & 3) << 6) | (length >> 11),
  (length >> 3) & 255,
  ((length & 7) << 5) | 31,
  252,
];
