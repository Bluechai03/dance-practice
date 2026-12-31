import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { isPlaying, pickVideo, sample } from "./dancer";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const saveVideo = (page: Page) => page.getByRole("button", { name: /^Save video/ });

// Playwright's phone has a touch screen but this browser has no share menu, so the video comes as a download.
const save = async (page: Page) => {
  await button(page, "Save").click();
  const download = page.waitForEvent("download");
  await saveVideo(page).click();
  const saved = await download;
  expect(saved.suggestedFilename()).toBe("dance.mp4");
  return (await readFile(await saved.path())).toString("base64");
};

const open = async (page: Page, name: string) => {
  await page.goto("/");
  await pickVideo(page, sample(name));
  await expect(page.getByTestId("filmstrip").locator("img").first()).toBeVisible();
};

// Opens the saved file as any other player would. The colours are of the left and the right half, early and late in
// it, and the loudness is that of each tenth of a second.
const inspect = (page: Page, base64: string) =>
  page.evaluate(async (base64) => {
    const bytes = await (await fetch(`data:video/mp4;base64,${base64}`)).arrayBuffer();
    const video = document.createElement("video");
    video.muted = true;
    video.src = URL.createObjectURL(new Blob([bytes], { type: "video/mp4" }));
    await new Promise((resolve, reject) => {
      video.onloadeddata = resolve;
      video.onerror = reject;
    });
    const canvas = document.createElement("canvas");
    canvas.width = 2;
    canvas.height = 1;
    const context = canvas.getContext("2d")!;
    const colours = [];
    for (const share of [0.1, 0.9]) {
      video.currentTime = video.duration * share;
      await new Promise((resolve) => video.requestVideoFrameCallback(resolve));
      context.drawImage(video, 0, 0, 2, 1);
      colours.push([...context.getImageData(0, 0, 2, 1).data]);
    }
    canvas.width = 90;
    canvas.height = 40;
    context.drawImage(video, 0, 0, video.videoWidth, video.videoHeight / 4, 0, 0, 90, 40);
    const top = [0, 30, 60].map((x) => [...context.getImageData(x, 0, 30, 40).data]);
    const sound = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(bytes).catch(() => null);
    const loudness = [];
    const samples = sound?.getChannelData(0) ?? new Float32Array();
    for (let at = 0; at < samples.length; at += 4800) loudness.push(Math.max(...samples.subarray(at, at + 4800).map(Math.abs)));
    return { duration: video.duration, width: video.videoWidth, height: video.videoHeight, colours, top, loudness };
  }, base64);

test("saves the whole video with its sound", async ({ page }) => {
  await open(page, "beat.webm");
  const saved = await inspect(page, await save(page));
  expect(saved).toMatchObject({ width: 90, height: 160 });
  expect(Math.abs(saved.duration - 20)).toBeLessThan(0.15);
  // A drum every half second, from 0.6.
  expect(saved.loudness[6]).toBeGreaterThan(0.1);
  expect(saved.loudness[4]).toBeLessThan(saved.loudness[6] / 4);
});

test("saves only the loop, slowed down, with the drum still on its beat", async ({ page }) => {
  await open(page, "beat.webm");
  await button(page, "Loop").click();
  await button(page, "0.5×").click();
  const saved = await inspect(page, await save(page));
  // The loop is 4 seconds from the start.
  expect(Math.abs(saved.duration - 8)).toBeLessThan(0.15);
  // At half speed the drums are a second apart, from 1.2.
  for (const drum of [12, 22, 32, 42]) {
    expect(Math.max(...saved.loudness.slice(drum - 1, drum + 2))).toBeGreaterThan(0.1);
    expect(saved.loudness[drum - 4]).toBeLessThan(0.05);
  }
});

test("saves the part of the picture that the loop shows", async ({ page }) => {
  // Red, then green from 20 seconds, then blue from 40.
  await open(page, "one-minute.webm");
  await page.locator("video").evaluate((video: HTMLVideoElement) => {
    video.currentTime = 18;
  });
  await button(page, "Loop").click();
  const { colours, duration } = await inspect(page, await save(page));
  expect(Math.abs(duration - 4)).toBeLessThan(0.15);
  expect(colours[0][0]).toBeGreaterThan(colours[0][1]);
  expect(colours[1][1]).toBeGreaterThan(colours[1][0]);
});

test("saves it mirrored, and as it was made while Original is on", async ({ page }) => {
  await open(page, "vertical.webm");
  const plain = await inspect(page, await save(page));
  await button(page, "Mirror").click();
  await expect(saveVideo(page)).toBeVisible();
  const second = page.waitForEvent("download");
  await saveVideo(page).click();
  const mirrored = await inspect(page, (await readFile(await (await second).path())).toString("base64"));

  const [left, right] = [plain.colours[0].slice(0, 3), plain.colours[0].slice(4, 7)];
  const far = (a: number[], b: number[]) => Math.max(...a.map((value, index) => Math.abs(value - b[index])));
  expect(far(left, right)).toBeGreaterThan(20);
  expect(far(mirrored.colours[0].slice(0, 3), right)).toBeLessThan(12);
  expect(far(mirrored.colours[0].slice(4, 7), left)).toBeLessThan(12);

  await button(page, "Original").click();
  await expect(page.getByRole("status")).toHaveText(/Making a video of the whole video…|Your video is ready/);
});

test("puts the number of the count on it, where it stands on the screen", async ({ page }) => {
  await open(page, "beat.webm");
  await button(page, "8-count").click();
  await expect(page.getByRole("status")).toHaveText(/120 beats a minute/);
  const without = await inspect(page, await save(page));
  await button(page, "8-count").click();
  await button(page, "This is 1").click();
  const withNumber = await inspect(page, await save(page));
  // The top quarter of the picture, in thirds: only the middle one has the number.
  const change = without.top.map(
    (part, index) => part.reduce((sum, value, at) => sum + Math.abs(value - withNumber.top[index][at]), 0) / part.length,
  );
  expect(change[1]).toBeGreaterThan(15);
  expect(Math.max(change[0], change[2])).toBeLessThan(5);
});

test("uses the phone's share menu, and keeps the video when that is closed", async ({ page }) => {
  await page.addInitScript(() => {
    const shared: string[] = [];
    Object.assign(window, { shared });
    navigator.canShare = () => true;
    navigator.share = async (data) => {
      shared.push(`${data?.files?.[0].name} ${data?.files?.[0].type}`);
      throw new DOMException("Closed", "AbortError");
    };
  });
  await open(page, "vertical.webm");
  await button(page, "Save").click();
  await saveVideo(page).click();
  await saveVideo(page).click();
  expect(await page.evaluate(() => (window as unknown as { shared: string[] }).shared)).toEqual(Array(2).fill("dance.mp4 video/mp4"));
  await button(page, "Done").click();
  await expect(button(page, "Save")).toBeFocused();
});

test("pauses the dance, sends nothing over the network, and can be stopped", async ({ page }) => {
  await open(page, "one-minute.webm");
  await button(page, "Play").click();
  const sent: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "GET" || !/^(http:\/\/localhost:3000\/|blob:)/.test(request.url())) sent.push(request.url());
  });
  await button(page, "Save").click();
  await expect.poll(() => isPlaying(page)).toBe(false);
  await button(page, "Cancel").click();
  await expect(button(page, "Save")).toBeFocused();
  await button(page, "Save").click();
  await expect(saveVideo(page)).toBeVisible();
  expect(sent).toEqual([]);
});

test("says so when this browser can't make a video", async ({ page }) => {
  await page.addInitScript(() => Reflect.deleteProperty(window, "VideoEncoder"));
  await open(page, "vertical.webm");
  await button(page, "Save").click();
  await expect(page.getByRole("status")).toHaveText("This video can’t be made here.");
  await expect(button(page, "Try again")).toBeVisible();
});
