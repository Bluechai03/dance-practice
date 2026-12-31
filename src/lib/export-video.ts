import {
  ALL_FORMATS,
  AudioBufferSink,
  AudioBufferSource,
  BlobSource,
  BufferTarget,
  CanvasSink,
  CanvasSource,
  getFirstEncodableAudioCodec,
  getFirstEncodableVideoCodec,
  Input,
  Mp4OutputFormat,
  Output,
  Quality,
  type InputAudioTrack,
} from "mediabunny";
import { numberAt, type Count } from "./eight-counts";
import type { Loop } from "./loop";
import { stretch } from "./stretch";

// Makes a new video file of a dance as the dancer has set it. Everything happens on the phone: the file is read, drawn
// and written there, and never uploaded.

/** What the dancer sees. `part` is null for the whole video. */
export type Look = { part: Loop | null; mirrored: boolean; speed: number; count: Count | null };

/** Where the number of the count goes: its middle and its height, as shares of the picture's width and height. */
export type NumberPlace = { x: number; y: number; size: number };

export type Exported = {
  file: File;
  /** The video has sound, but this browser can't put it in a new file. */
  lostSound: boolean;
};

// Enough for a phone, and a phone can still make it. In pixels.
const LONGEST_SIDE = 1920;
const HIGH = new Quality("high");
// The first kinds are the ones that Photos on an iPhone takes.
const VIDEO_KINDS = ["avc", "hevc", "vp9", "vp8"] as const;
const SOUND_KINDS = ["aac", "opus"] as const;
const SOUND_PIECE = 0.5;

// Video files need even sizes.
const even = (size: number) => Math.max(2, 2 * Math.round(size / 2));

type Options = {
  look: Look;
  place: NumberPlace;
  /** Gets how much is done, from 0 to 1. */
  onProgress: (done: number) => void;
  signal: AbortSignal;
};

/** Rejects when the browser can't read or write such a video, and when it's stopped by the signal. */
export async function exportVideo(videoUrl: string, { look, place, onProgress, signal }: Options): Promise<Exported> {
  // The address is one the browser made for the file on the phone, so nothing goes over the network.
  const original = await (await fetch(videoUrl)).blob();
  const input = new Input({ source: new BlobSource(original), formats: ALL_FORMATS });
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });

  try {
    const picture = await input.getPrimaryVideoTrack();
    if (!picture) throw new Error("There is no picture in this file");
    const start = look.part?.start ?? 0;
    const end = Math.min(look.part?.end ?? Infinity, await input.computeDuration());

    const fullWidth = await picture.getDisplayWidth();
    const fullHeight = await picture.getDisplayHeight();
    const scale = Math.min(1, LONGEST_SIDE / Math.max(fullWidth, fullHeight));
    const width = even(fullWidth * scale);
    const height = even(fullHeight * scale);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { alpha: false });
    const videoKind = await getFirstEncodableVideoCodec([...VIDEO_KINDS], { width, height, quality: HIGH });
    if (!context || !videoKind) throw new Error("This browser can't write a video");
    const pictures = new CanvasSource(canvas, { codec: videoKind, quality: HIGH });
    output.addVideoTrack(pictures);

    const track = await input.getPrimaryAudioTrack();
    const sound = track && (await readSound(track, start, end, signal));
    const soundKind =
      sound && (await getFirstEncodableAudioCodec([...SOUND_KINDS], { numberOfChannels: sound.channels.length, sampleRate: sound.rate, quality: HIGH }));
    const sounds = soundKind ? new AudioBufferSource({ codec: soundKind, quality: HIGH }) : null;
    if (sounds) output.addAudioTrack(sounds);

    await output.start();

    const drawAll = async () => {
      const sink = new CanvasSink(picture, { width, height, fit: "fill", poolSize: 2 });
      for await (const frame of sink.canvases(start, end)) {
        signal.throwIfAborted();
        // The first picture can begin before the loop does.
        const from = Math.max(start, frame.timestamp);
        const to = Math.min(end, frame.timestamp + frame.duration);
        if (to <= from) continue;
        context.setTransform(look.mirrored ? -1 : 1, 0, 0, 1, look.mirrored ? width : 0, 0);
        context.drawImage(frame.canvas, 0, 0);
        context.resetTransform();
        // The number is the one in the middle of the picture's time, so it can't be the one before by a hair.
        if (look.count) drawNumber(context, numberAt(look.count, (from + to) / 2), place);
        await pictures.add((from - start) / look.speed, (to - from) / look.speed);
        onProgress((to - start) / (end - start));
      }
      pictures.close();
    };

    const writeSound = async () => {
      if (!sounds || !sound) return;
      const length = Math.round(((end - start) / look.speed) * sound.rate);
      for (const part of together(stretch(sound.channels, sound.rate, look.speed, length), SOUND_PIECE * sound.rate)) {
        signal.throwIfAborted();
        const buffer = new AudioBuffer({ length: part[0].length, numberOfChannels: part.length, sampleRate: sound.rate });
        part.forEach((channel, index) => buffer.copyToChannel(channel, index));
        await sounds.add(buffer);
      }
      sounds.close();
    };

    await Promise.all([drawAll(), writeSound()]);
    signal.throwIfAborted();
    await output.finalize();
    const { buffer } = output.target;
    if (!buffer) throw new Error("Nothing was written");
    return { file: new File([buffer], "dance.mp4", { type: "video/mp4" }), lostSound: !!track && !sounds };
  } catch (error) {
    if (output.state === "pending" || output.state === "started") await output.cancel().catch(() => {});
    throw error;
  } finally {
    input.dispose();
  }
}

type PartOfSound = { channels: Float32Array<ArrayBuffer>[]; rate: number };

// Null when the browser can't read this kind of sound. The video is then made without it.
async function readSound(track: InputAudioTrack, start: number, end: number, signal: AbortSignal): Promise<PartOfSound | null> {
  if (!(await track.canDecode())) return null;
  let found: PartOfSound | null = null;
  try {
    for await (const { buffer, timestamp } of new AudioBufferSink(track).buffers(start, end)) {
      signal.throwIfAborted();
      const rate = buffer.sampleRate;
      found ??= {
        rate,
        // Left and right. Any more would be for a cinema.
        channels: Array.from({ length: Math.min(2, buffer.numberOfChannels) }, () => new Float32Array(Math.ceil((end - start) * rate))),
      };
      const at = Math.round((timestamp - start) * rate);
      found.channels.forEach((channel, index) => {
        const piece = buffer.getChannelData(Math.min(index, buffer.numberOfChannels - 1));
        const inside = piece.subarray(Math.max(0, -at), Math.max(0, channel.length - at));
        if (inside.length > 0) channel.set(inside, Math.max(0, at));
      });
    }
  } catch (error) {
    signal.throwIfAborted();
    console.warn("The sound can't be read", error);
    return null;
  }
  return found;
}

// Joins small pieces of sound into larger ones, because handing each one over takes time.
function* together(pieces: Iterable<Float32Array<ArrayBuffer>[]>, enough: number) {
  let waiting: Float32Array<ArrayBuffer>[][] = [];
  let length = 0;
  const join = () => {
    const joined = waiting[0].map((_, channel) => {
      const whole = new Float32Array(length);
      let at = 0;
      for (const piece of waiting) {
        whole.set(piece[channel], at);
        at += piece[channel].length;
      }
      return whole;
    });
    waiting = [];
    length = 0;
    return joined;
  };
  for (const piece of pieces) {
    waiting.push(piece);
    length += piece[0].length;
    if (length >= enough) yield join();
  }
  if (length > 0) yield join();
}

// Looks like the number over the video on the practice screen: white, on a dark tile with soft corners.
function drawNumber(context: CanvasRenderingContext2D, number: number, place: NumberPlace) {
  const { width, height } = context.canvas;
  const size = place.size * height;
  const x = place.x * width;
  const y = place.y * height;
  context.fillStyle = "rgb(22 22 22 / 0.6)";
  context.beginPath();
  context.roundRect(x - size / 2, y - size / 2, size, size, size * 0.146);
  context.fill();
  context.fillStyle = "#ffffff";
  context.font = `condensed 900 ${size * 0.75}px ${getComputedStyle(document.body).fontFamily}`;
  context.textAlign = "center";
  context.textBaseline = "alphabetic";
  const { actualBoundingBoxAscent: above, actualBoundingBoxDescent: below } = context.measureText("8");
  context.fillText(String(number), x, y + (above - below) / 2);
}
