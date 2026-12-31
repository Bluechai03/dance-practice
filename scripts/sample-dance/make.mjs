// Makes public/sample-dance.mp4. Run `node scripts/sample-dance/make.mjs` after changing the dance or its beat.
// Needs ffmpeg, and the browser that the browser tests use.
import { spawn } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium } from "@playwright/test";
import { makeBeat } from "./beat.mjs";
import { HEIGHT, LENGTH, WIDTH } from "./dance.mjs";

const FRAMES_PER_SECOND = 30;
const here = import.meta.dirname;
const target = path.resolve(here, "../../public/sample-dance.mp4");

const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "sample-dance-"));
const beat = path.join(scratch, "beat.wav");
fs.writeFileSync(beat, makeBeat());

const ffmpeg = spawn(
  "ffmpeg",
  [
    ...["-v", "error", "-y"],
    ...["-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(FRAMES_PER_SECOND), "-i", "-", "-i", beat],
    // The kind of H.264 that every iPhone plays. A full picture twice a second keeps jumping around fast.
    ...["-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-colorspace", "bt709"],
    ...["-color_primaries", "bt709", "-color_trc", "bt709"],
    ...["-c:v", "libx264", "-profile:v", "main", "-preset", "veryslow", "-crf", "23", "-g", "15"],
    ...["-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", target],
  ],
  { stdio: ["pipe", "inherit", "inherit"] },
);
const finished = once(ffmpeg, "close");

const shipped = "/opt/pw-browsers/chromium";
const browser = await chromium.launch(fs.existsSync(shipped) ? { executablePath: shipped } : {});
const page = await browser.newPage();
await page.addScriptTag({
  type: "module",
  content: `${fs.readFileSync(path.join(here, "dance.mjs"), "utf8")}
    const canvas = Object.assign(document.createElement("canvas"), { width: WIDTH, height: HEIGHT });
    const context = canvas.getContext("2d");
    window.pictureAt = (seconds) => {
      draw(context, seconds);
      return canvas.toDataURL("image/jpeg", 0.98).split(",")[1];
    };`,
});
await page.waitForFunction(() => "pictureAt" in window);
for (let frame = 0; frame < Math.round(LENGTH * FRAMES_PER_SECOND); frame += 1) {
  const picture = await page.evaluate((seconds) => window.pictureAt(seconds), frame / FRAMES_PER_SECOND);
  if (!ffmpeg.stdin.write(Buffer.from(picture, "base64"))) await once(ffmpeg.stdin, "drain");
}
ffmpeg.stdin.end();
const [code] = await finished;
await browser.close();
fs.rmSync(scratch, { recursive: true });
if (code) process.exit(code);
console.log(`${target}: ${WIDTH}x${HEIGHT}, ${LENGTH} seconds, ${Math.round(fs.statSync(target).size / 1000)} kB`);
