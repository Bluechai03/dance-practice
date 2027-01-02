import { expect, test, type Page } from "@playwright/test";
import { isPlaying, openDance, pickVideo, placeInVideo, sample, showDances } from "./dancer";

// beat.webm has a drum on every beat, 120 a minute, from 0.6 seconds. It lasts 20 seconds. With a 1 at 2.6, the
// other 1s are at 6.6, 10.6, 14.6 and 18.6. A loop can also go to the start and the end of the video.
const BEAT = 0.5;
const VIDEO_ENDS = 20;
// How far the app may be off from the drum, in seconds.
const CLOSE = 0.06;

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const status = (page: Page) => page.getByRole("group", { name: "8-count" }).getByRole("status");
const number = (page: Page) => page.getByTestId("count-number");
const lines = (page: Page) => page.getByTestId("count-line");
const tapArea = (page: Page) => page.getByRole("button", { name: /Tap on every beat/ });
const handle = (page: Page, name: "Loop start" | "Loop end" | "Whole loop") => page.getByRole("slider", { name });

// The exact moments, which are finer than the tenths that a dancer reads.
const loopOf = async (page: Page) => ({
  start: Number(await handle(page, "Loop start").getAttribute("aria-valuenow")),
  end: Number(await handle(page, "Loop end").getAttribute("aria-valuenow")),
});
const expectLoop = async (page: Page, start: number, end: number) => {
  await expect.poll(async () => Math.abs((await loopOf(page)).start - start)).toBeLessThan(CLOSE);
  await expect.poll(async () => Math.abs((await loopOf(page)).end - end)).toBeLessThan(CLOSE);
};

const open = async (page: Page, name: string) => {
  await page.goto("/");
  await pickVideo(page, sample(name));
  await expect(page.getByTestId("filmstrip").locator("img").first()).toBeVisible();
};

const jump = (page: Page, seconds: number) =>
  page.locator("video").evaluate((video: HTMLVideoElement, seconds) => {
    video.currentTime = seconds;
  }, seconds);

// Only for a video that stands still: a playing one has moved on by the time it's checked.
const goTo = async (page: Page, seconds: number) => {
  await jump(page, seconds);
  await expect.poll(() => placeInVideo(page)).toBeCloseTo(seconds, 2);
};

// Leaves the video at the 1 at 2.6.
const setByMusic = async (page: Page) => {
  await goTo(page, 2.7);
  await button(page, "8-count").click();
  await expect(status(page)).toHaveText("120 beats a minute. Now tap “This is 1” on a 1.");
  await button(page, "This is 1").click();
  await expect(status(page)).toHaveText("Check the count on the video. Move it if it’s off.");
  await button(page, "Done").click();
};

// One finger that drags a part of the loop sideways, by a number of seconds.
const drag = async (page: Page, name: Parameters<typeof handle>[1], seconds: number, lift = true) => {
  const { start, end } = await loopOf(page);
  const perSecond = (await page.getByTestId("loop-box").boundingBox())!.width / (end - start);
  const { x, y, width, height } = (await handle(page, name).boundingBox())!;
  const across = { "Loop start": 0.25, "Loop end": 0.75, "Whole loop": 0.7 }[name];
  const from = { x: x + width * across, y: y + height / 2 };
  const touch = await page.context().newCDPSession(page);
  await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
  for (let move = 1; move <= 10; move += 1) {
    const point = { x: from.x + (seconds * perSecond * move) / 10, y: from.y };
    await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [point] });
  }
  const letGo = () => touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  if (lift) await letGo();
  return letGo;
};

// Taps on the beat as the video itself plays, however slowly the computer runs. The finger lands like a real one.
const tapAlong = async (page: Page, moments: number[]) => {
  const { x, y, width, height } = (await tapArea(page).boundingBox())!;
  for (const moment of moments) {
    await page.waitForFunction((moment) => document.querySelector("video")!.currentTime >= moment, moment);
    await page.touchscreen.tap(x + width / 2, y + height / 2);
  }
};
const eightFrom = (first: number, beat: number) => Array.from({ length: 8 }, (_, tap) => first + tap * beat);

test("each dance keeps its own count without listening again on reopen", async ({ page }) => {
  await open(page, "beat.webm");
  await setByMusic(page);
  await pickVideo(page, sample("vertical.webm"));
  await showDances(page);
  await expect(button(page, "Dance 2")).toBeVisible();
  await page.reload();

  // A new dance has no count field, just like a dance saved before counts were kept.
  await openDance(page, "Dance 2");
  await expect(button(page, "8-count")).toBeVisible();
  await expect(number(page)).toHaveCount(0);
  await showDances(page);
  await page.evaluate(() => {
    OfflineAudioContext.prototype.decodeAudioData = () => {
      document.body.dataset.listened = "yes";
      throw new Error("Sound unavailable");
    };
  });
  await openDance(page, "Dance 1");
  await expect(lines(page)).toHaveCount(5);
  await goTo(page, 3.2);
  await expect(number(page)).toHaveText("2");
  await button(page, "Loop").click();
  await expectLoop(page, 2.6, 6.6);
  await expect(page.locator("body")).not.toHaveAttribute("data-listened", "yes");
});

test("setting a new 1, moving it and removing the count survive reopening", async ({ page }) => {
  await open(page, "beat.webm");
  await setByMusic(page);
  await goTo(page, 3.1);
  await button(page, "8-count").click();
  await button(page, "This is 1").click();
  await button(page, "Count later").click();
  await button(page, "Count later").click();
  await button(page, "Done").click();
  await showDances(page);
  await page.reload();
  await openDance(page, "Dance 1");
  await expect(lines(page)).toHaveCount(5);
  await goTo(page, 3.5);
  await button(page, "Loop").click();
  await expectLoop(page, 3.2, 7.2);

  await button(page, "8-count").click();
  await button(page, "Remove").click();
  await button(page, "Done").click();
  await showDances(page);
  await page.reload();
  await openDance(page, "Dance 1");
  await expectLoop(page, 3.2, 7.2);
  await expect(lines(page)).toHaveCount(0);
  await expect(number(page)).toHaveCount(0);
});

test("the count follows the music from where the dancer says 1 is", async ({ page }) => {
  await open(page, "beat.webm");
  await goTo(page, 2.45);
  await button(page, "8-count").click();
  await expect(status(page)).toHaveText("120 beats a minute. Now tap “This is 1” on a 1.");
  // Hearing a beat isn't a count yet.
  await expect(number(page)).toHaveCount(0);
  await expect(lines(page)).toHaveCount(0);
  await expect(button(page, "Remove")).toHaveCount(0);

  await button(page, "This is 1").click();

  await expect(lines(page)).toHaveCount(5);
  // The dancer was a little early, and the video goes to the beat.
  await expect(number(page)).toHaveText("1");
  expect(Math.abs((await placeInVideo(page)) - 2.6)).toBeLessThan(CLOSE);
  for (const [moment, shown] of [
    [2.7, "1"],
    [2.5, "8"],
    [4.7, "5"],
    [6.7, "1"],
    [0.3, "4"],
  ] as const) {
    await goTo(page, moment);
    await expect(number(page)).toHaveText(shown);
  }

  await button(page, "Done").click();
  await expect(button(page, "8-count")).toBeFocused();
});

test("closing the panel without saying where 1 is sets nothing, also while the app is listening", async ({ page }) => {
  await open(page, "beat.webm");
  await button(page, "8-count").click();
  await page.keyboard.press("Escape");
  await expect(button(page, "8-count")).toBeFocused();
  await expect(button(page, "8-count")).toHaveAttribute("aria-expanded", "false");

  await button(page, "8-count").click();
  await expect(status(page)).toHaveText(/^120 beats/);
  await button(page, "Done").click();
  await button(page, "Loop").click();
  expect(await loopOf(page)).toEqual({ start: 0, end: 4 });
});

test("the number to dance on stays over the video while practising, also with the controls hidden", async ({ page }) => {
  await open(page, "beat.webm");
  await setByMusic(page);
  await expect(number(page)).toHaveText("1");
  await button(page, "Play").click();
  await expect(number(page)).toHaveText("3");
  await button(page, "Hide controls").click();
  await expect(number(page)).toBeInViewport({ ratio: 1 });
  await expect(number(page)).toHaveText("7");
  await button(page, "Show controls").click();

  await button(page, "Mirror").click();
  await button(page, "Original").click();
  await expect(number(page)).toHaveCount(0);
  await button(page, "Original").click();
  await expect(number(page)).toBeVisible();
});

test("a dragged loop follows the finger, and lands on 8-counts once it's let go", async ({ page }) => {
  await open(page, "beat.webm");
  await setByMusic(page);
  await button(page, "Loop").click();
  await expectLoop(page, 2.6, 6.6);

  const letGo = await drag(page, "Loop end", 3, false);
  await expect.poll(async () => Math.abs((await loopOf(page)).end - 9.6)).toBeLessThan(0.2);
  const { end } = await loopOf(page);
  await expect.poll(async () => Math.abs((await placeInVideo(page)) - end)).toBeLessThan(0.01);
  await letGo();
  await expectLoop(page, 2.6, 10.6);

  await drag(page, "Whole loop", 3.2);
  await expectLoop(page, 6.6, 14.6);
  const moved = await loopOf(page);
  expect(moved.end - moved.start).toBeCloseTo(16 * BEAT, 1);

  await drag(page, "Loop start", 20);
  await expectLoop(page, 10.6, 14.6);
  // Not far enough for the next one.
  await drag(page, "Loop end", 1.5);
  await expectLoop(page, 10.6, 14.6);
});

test("turning the loop on takes the 8-count at that place", async ({ page }) => {
  await open(page, "beat.webm");
  await setByMusic(page);
  await goTo(page, 12);
  await button(page, "Loop").click();
  await expectLoop(page, 10.6, 14.6);
});

test("a loop that was set before goes onto the count, and stays as it was: on, off or hidden by Original", async ({ page }) => {
  await open(page, "beat.webm");
  await goTo(page, 7.2);
  await button(page, "Loop").click();
  await setByMusic(page);
  await expectLoop(page, 6.6, 10.6);

  await button(page, "8-count").click();
  await button(page, "Remove").click();
  await button(page, "Done").click();
  await drag(page, "Whole loop", 5);
  await button(page, "Loop").click();
  await setByMusic(page);
  await expect(button(page, "Loop")).toHaveAttribute("aria-pressed", "false");
  await button(page, "Loop").click();
  await expectLoop(page, 10.6, 14.6);

  await button(page, "Original").click();
  await button(page, "8-count").click();
  await button(page, "Count later").click();
  await expect(button(page, "Original")).toHaveAttribute("aria-pressed", "true");
  await button(page, "Original").click();
  await button(page, "Done").click();
  await expectLoop(page, 10.65, 14.65);
});

test("the small buttons still move an end by 0.1 seconds, and removing the count frees the loop", async ({ page }) => {
  await open(page, "beat.webm");
  await setByMusic(page);
  await button(page, "Loop").click();
  await expectLoop(page, 2.6, 6.6);
  const before = await loopOf(page);
  await button(page, "End later").click();
  await expect.poll(async () => (await loopOf(page)).end).toBeCloseTo(before.end + 0.1, 5);

  await button(page, "8-count").click();
  await button(page, "Remove").click();
  await expect(lines(page)).toHaveCount(0);
  await expect(number(page)).toHaveCount(0);
  await expect(status(page)).toHaveText(/^120 beats/);
  await button(page, "Done").click();
  expect((await loopOf(page)).end).toBeCloseTo(before.end + 0.1, 5);

  await drag(page, "Whole loop", 1.5);
  const after = await loopOf(page);
  expect(after.start).toBeGreaterThan(before.start + 1);
  expect(after.start).toBeLessThan(before.start + 2);
});

test("the count can be moved a little, and the loop goes with it", async ({ page }) => {
  await open(page, "beat.webm");
  await setByMusic(page);
  await button(page, "Loop").click();
  const before = await loopOf(page);

  await button(page, "8-count").click();
  for (let press = 0; press < 3; press += 1) await button(page, "Count later").click();
  await button(page, "Count sooner").click();
  await button(page, "Done").click();

  const after = await loopOf(page);
  expect(after.start).toBeCloseTo(before.start + 0.1, 5);
  expect(after.end).toBeCloseTo(before.end + 0.1, 5);
});

test("a video without sound is counted by tapping 1 to 8, and tapping on presses nothing else", async ({ page }) => {
  await open(page, "horizontal-no-sound.webm");
  await button(page, "0.5×").click();
  await button(page, "8-count").click();
  await expect(status(page)).toHaveText("No beat to hear. Tap 1 to 8 as it plays.");
  await expect(button(page, "This is 1")).toHaveAttribute("aria-disabled", "true");
  await button(page, "This is 1").click({ force: true });
  await expect(button(page, "Remove")).toHaveCount(0);

  await button(page, "Tap 1 to 8").click();
  await expect.poll(() => isPlaying(page)).toBe(true);
  // The last four come after 8.
  await tapAlong(page, [...eightFrom(0.4, 0.3), 2.8, 3.1, 3.4, 3.7]);
  await expect(tapArea(page)).toContainText("8");

  await expect(tapArea(page)).toHaveCount(0);
  await expect(status(page)).toHaveText("Counted from your taps. It may drift in a long video.");
  await expect(button(page, "Tap 1 to 8")).toBeFocused();
  await button(page, "Done").click();
  await expect(lines(page)).toHaveCount(2);
  await expect(button(page, "Play")).toBeVisible();
  await goTo(page, 1);
  await button(page, "Loop").click();
  const { start, end } = await loopOf(page);
  expect(Math.abs(start - 0.4)).toBeLessThan(0.1);
  expect(Math.abs(end - 2.8)).toBeLessThan(0.15);

  await showDances(page);
  await openDance(page, "Dance 1");
  await button(page, "8-count").click();
  await expect(status(page)).toHaveText("Counted from your taps. It may drift in a long video.");
});

test("the taps put 1 where the dancer hears it, and the loop waits until they're done", async ({ page }) => {
  await open(page, "beat.webm");
  await button(page, "Loop").click();
  await button(page, "8-count").click();
  await expect(status(page)).toHaveText(/^120 beats/);

  await button(page, "Tap 1 to 8").click();
  // The loop ends at 4 seconds, in the middle of these.
  await tapAlong(page, eightFrom(2.62, BEAT));

  await expect(status(page)).toHaveText("Check the count on the video. Move it if it’s off.");
  await expect(tapArea(page)).toHaveCount(0);
  await button(page, "Done").click();
  // From 0 to 4, it covered the start and one 8-count.
  await expectLoop(page, 0, 2.6);
  await expect.poll(() => placeInVideo(page)).toBeLessThan(2.8);
});

test("a tap on a paused video starts it and doesn't count, and Cancel changes nothing", async ({ page }) => {
  await open(page, "beat.webm");
  await button(page, "8-count").click();
  await button(page, "Tap 1 to 8").click();
  await expect.poll(() => placeInVideo(page)).toBeGreaterThan(0.3);
  await button(page, "Pause").click();

  await tapArea(page).click();
  await expect.poll(() => isPlaying(page)).toBe(true);
  await expect(tapArea(page)).toContainText("0");
  await tapArea(page).click();
  await expect(tapArea(page)).toContainText("1");

  await button(page, "Cancel").click();
  await expect(button(page, "Tap 1 to 8")).toBeFocused();
  await expect(button(page, "Remove")).toHaveCount(0);
});

test("taps that are too fast are refused", async ({ page }) => {
  await open(page, "beat.webm");
  await button(page, "8-count").click();
  await button(page, "0.5×").click();
  await button(page, "Tap 1 to 8").click();
  await tapAlong(page, eightFrom(0.5, 0.12));
  await expect(status(page)).toHaveText("Too fast or too slow. Tap 1 to 8 again.");
  await expect(button(page, "Remove")).toHaveCount(0);
});

test("hiding the controls while tapping brings the loop back", async ({ page }) => {
  await open(page, "beat.webm");
  await button(page, "Loop").click();
  await button(page, "8-count").click();
  await button(page, "Tap 1 to 8").click();
  await expect.poll(() => placeInVideo(page)).toBeGreaterThan(0.3);
  await button(page, "Hide controls").click();
  await expect(number(page)).toHaveCount(0);
  await jump(page, 3.8);
  await expect.poll(() => placeInVideo(page)).toBeLessThan(2);
});

test("8-counts can be set and used from a keyboard", async ({ page }) => {
  await open(page, "beat.webm");
  await button(page, "8-count").focus();
  await page.keyboard.press("Enter");
  await expect(button(page, "This is 1")).toBeFocused();
  await expect(status(page)).toHaveText(/^120 beats/);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(tapArea(page)).toBeFocused();
  for (const moment of eightFrom(2.62, BEAT)) {
    await page.waitForFunction((moment) => document.querySelector("video")!.currentTime >= moment, moment);
    await page.keyboard.press("Space");
  }
  await expect(button(page, "Tap 1 to 8")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(button(page, "8-count")).toBeFocused();
  await button(page, "Pause").click();

  await goTo(page, 3);
  await button(page, "Loop").click();
  await expectLoop(page, 2.6, 6.6);
  await handle(page, "Loop end").focus();
  await page.keyboard.press("ArrowRight");
  await expectLoop(page, 2.6, 10.6);
  await expect.poll(() => placeInVideo(page)).toBeCloseTo((await loopOf(page)).end, 2);
  await page.keyboard.press("PageDown");
  await expectLoop(page, 2.6, 6.6);
  await page.keyboard.press("End");
  await expectLoop(page, 2.6, VIDEO_ENDS);
  await page.keyboard.press("Home");
  await expectLoop(page, 2.6, 6.6);
  await handle(page, "Whole loop").focus();
  await page.keyboard.press("PageUp");
  await expectLoop(page, 6.6, 10.6);
});

test("only one panel is open at a time", async ({ page }) => {
  await open(page, "beat.webm");
  await button(page, "8-count").click();
  await button(page, "Exact speed").click();
  await expect(status(page)).toHaveCount(0);
  await expect(button(page, "Slower")).toBeVisible();
  await button(page, "8-count").click();
  await expect(button(page, "Slower")).toHaveCount(0);
  await expect(button(page, "This is 1")).toBeVisible();
});

test("the sound is read only when asked for, once, and nothing is sent", async ({ page }) => {
  await page.addInitScript(() => {
    const decode = BaseAudioContext.prototype.decodeAudioData;
    Object.assign(window, { listened: 0 });
    BaseAudioContext.prototype.decodeAudioData = function (...what) {
      (window as unknown as { listened: number }).listened += 1;
      return Reflect.apply(decode, this, what);
    };
  });
  const listened = () => page.evaluate(() => (window as unknown as { listened: number }).listened);
  await open(page, "beat.webm");
  const requests: string[] = [];
  page.on("request", (request) => !request.url().startsWith("blob:") && requests.push(request.url()));
  await button(page, "Play").click();
  await expect.poll(() => placeInVideo(page)).toBeGreaterThan(0.5);
  expect(await listened()).toBe(0);

  await setByMusic(page);
  await button(page, "8-count").click();
  await expect(button(page, "Remove")).toBeVisible();
  expect(await listened()).toBe(1);
  expect(requests).toEqual([]);
});

test("a video that doesn't give its length can't be counted", async ({ page }) => {
  await page.goto("/");
  await pickVideo(page, sample("no-length.webm"));
  await expect(button(page, "Loop")).toHaveAttribute("aria-disabled", "false");
  await expect(button(page, "8-count")).toHaveAttribute("aria-disabled", "true");
  await button(page, "8-count").click({ force: true });
  await expect(status(page)).toHaveCount(0);
});
