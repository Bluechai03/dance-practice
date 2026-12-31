import type { Sound } from "./beats";
import { takeSoundTrack } from "./sound-track";

// Larger videos would take more memory than a phone's browser gets. In bytes.
const LARGEST = 200 * 1024 * 1024;
// A low rate is enough to hear a beat, and takes less memory. Some browsers only take a usual one.
const RATES = [12000, 44100];
const HIGHEST_RATE = 16000;

// Each try reads the video from the phone again, because decoding uses up what it's given and a second copy of a
// whole video takes a lot of memory.
async function decode(read: () => Promise<ArrayBuffer>): Promise<AudioBuffer | null> {
  for (const rate of RATES) {
    try {
      return await new OfflineAudioContext(1, 1, rate).decodeAudioData(await read());
    } catch {
      // The next rate may work.
    }
  }
  return null;
}

// One channel, at a low rate.
function simplify(sound: AudioBuffer): { samples: Float32Array; rate: number } {
  const samples = new Float32Array(sound.length);
  for (let channel = 0; channel < sound.numberOfChannels; channel += 1) {
    const data = sound.getChannelData(channel);
    for (let at = 0; at < samples.length; at += 1) samples[at] += data[at] / sound.numberOfChannels;
  }
  if (sound.sampleRate <= HIGHEST_RATE) return { samples, rate: sound.sampleRate };

  const together = Math.round(sound.sampleRate / RATES[0]);
  const fewer = new Float32Array(Math.floor(samples.length / together));
  for (let at = 0; at < fewer.length; at += 1) {
    for (let part = 0; part < together; part += 1) fewer[at] += samples[at * together + part] / together;
  }
  return { samples: fewer, rate: sound.sampleRate / together };
}

/**
 * The sound of a video that is open in the app, read on the phone. Null when there is none, or when it can't be
 * read. It never throws.
 */
export async function readSound(videoUrl: string): Promise<Sound | null> {
  try {
    // The address is one the browser made for the file on the phone, so nothing goes over the network.
    const video = await (await fetch(videoUrl)).blob();
    if (video.size > LARGEST) return null;

    const whole = await decode(() => video.arrayBuffer());
    if (whole) return { ...simplify(whole), late: 0 };

    const track = takeSoundTrack(await video.arrayBuffer());
    const sound = track && (await decode(async () => track.bytes.slice().buffer));
    return sound && { ...simplify(sound), late: track.late };
  } catch {
    return null;
  }
}
