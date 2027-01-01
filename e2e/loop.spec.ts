import { expect, test, type Page } from "@playwright/test";
import { isPlaying, pickVideo, placeInVideo, sample } from "./dancer";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const handle = (page: Page, name: "Loop start" | "Loop end" | "Whole loop") => page.getByRole("slider", { name });
const box = (page: Page) => page.getByTestId("loop-box");
const scrollLeft = (page: Page) => page.getByTestId("filmstrip").evaluate((element) => element.scrollLeft);

// The loop as the dancer reads it, in seconds.
const loopOf = async (page: Page) => {
  const read = async (name: "Loop start" | "Loop end") => {
    const [minutes, seconds] = (await handle(page, name).getAttribute("aria-valuetext"))!.split(":");
    return Number(minutes) * 60 + Number(seconds);
  };
  return { start: await read("Loop start"), end: await read("Loop end") };
};

const pixelsPerSecond = async (page: Page) => {
  const { start, end } = await loopOf(page);
  return (await box(page).boundingBox())!.width / (end - start);
};

// One finger that goes down on a part of the loop, moves sideways, and is lifted by the returned function.
const holdAndDrag = async (page: Page, name: Parameters<typeof handle>[1], by: number) => {
  const { x, y, width, height } = (await handle(page, name).boundingBox())!;
  // The outer side of a handle, clear of the middle of the loop.
  const across = { "Loop start": 0.25, "Loop end": 0.75, "Whole loop": 0.5 }[name];
  const from = { x: x + width * across, y: y + height / 2 };
  const touch = await page.context().newCDPSession(page);
  await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
  for (let move = 1; move <= 10; move += 1) {
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: from.x + (by * move) / 10, y: from.y }],
    });
  }
  return () => touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
};
// The loop is drawn a moment after the finger's last move.
const drawn = (page: Page) =>
  page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
const drag = async (page: Page, ...how: [Parameters<typeof handle>[1], number]) => {
  await (await holdAndDrag(page, ...how))();
  await drawn(page);
};

const zoomIn = (page: Page) => button(page, "Zoom in").click();

// Every time the video goes back to an earlier moment, with where it went from and to.
const watchJumps = (page: Page) =>
  page.locator("video").evaluate((video: HTMLVideoElement) => {
    const jumps: { from: number; to: number }[] = [];
    let last = video.currentTime;
    const look = () => {
      if (video.currentTime < last - 0.2) jumps.push({ from: last, to: video.currentTime });
      last = video.currentTime;
      requestAnimationFrame(look);
    };
    look();
    Object.assign(window, { jumps });
  });
const jumps = (page: Page) =>
  page.evaluate(() => (window as unknown as { jumps: { from: number; to: number }[] }).jumps);

const open = async (page: Page, name: "vertical.webm" | "one-minute.webm") => {
  await page.goto("/");
  await pickVideo(page, sample(name));
  await expect(page.getByTestId("filmstrip").locator("img").first()).toBeVisible();
};

test("turning the loop on puts it at the current place, and turning it off goes back to the whole video", async ({
  page,
}) => {
  await open(page, "one-minute.webm");
  const view = (await page.getByTestId("filmstrip").boundingBox())!;
  await page.touchscreen.tap(view.x + view.width / 2, view.y + 40);
  const place = await placeInVideo(page);
  const playButton = await button(page, "Play").boundingBox();

  await button(page, "Loop").click();
  const loop = await loopOf(page);
  expect(loop.start).toBeCloseTo(place, 0);
  expect(loop.end - loop.start).toBeCloseTo(4, 1);
  expect(await button(page, "Play").boundingBox()).toEqual(playButton);

  await button(page, "Loop").click();
  await expect(box(page)).toHaveCount(0);
  await button(page, "Play").click();
  await expect.poll(() => placeInVideo(page), { timeout: 10_000 }).toBeGreaterThan(loop.end + 0.5);
});

test("dragging a handle changes that end, and the video shows the moment under it", async ({ page }) => {
  await open(page, "one-minute.webm");
  await button(page, "Loop").click();
  const before = await loopOf(page);

  const letGo = await holdAndDrag(page, "Loop end", 60);
  await expect.poll(async () => (await loopOf(page)).end).toBeGreaterThan(before.end + 2);
  await expect.poll(async () => Math.abs((await placeInVideo(page)) - (await loopOf(page)).end)).toBeLessThan(0.1);
  await letGo();
  await drawn(page);
  const during = await loopOf(page);
  expect(during.start).toBe(before.start);
  await expect.poll(() => placeInVideo(page)).toBeCloseTo(before.start, 1);
  expect(await isPlaying(page)).toBe(false);

  await drag(page, "Loop start", 60);
  const after = await loopOf(page);
  expect(after.start).toBeGreaterThan(before.start + 2);
  expect(after.end).toBe(during.end);
});

test("the handles stop 1 second apart", async ({ page }) => {
  await open(page, "one-minute.webm");
  await button(page, "Loop").click();

  await drag(page, "Loop start", 200);

  const { start, end } = await loopOf(page);
  expect(end - start).toBeCloseTo(1, 5);
});

test("dragging the middle moves the whole loop and keeps its length", async ({ page }) => {
  await open(page, "one-minute.webm");
  await button(page, "Loop").click();
  const before = await loopOf(page);
  const perSecond = await pixelsPerSecond(page);

  await drag(page, "Whole loop", 80);

  const after = await loopOf(page);
  expect(Math.abs(after.start - before.start - 80 / perSecond)).toBeLessThan(0.7);
  expect(after.end - after.start).toBeCloseTo(before.end - before.start, 5);
});

test("tapping inside the loop jumps there and leaves the loop alone", async ({ page }) => {
  await open(page, "one-minute.webm");
  await button(page, "Loop").click();
  const before = await loopOf(page);
  const { x, y, width, height } = (await box(page).boundingBox())!;

  await page.touchscreen.tap(x + width / 2, y + height / 2);

  await expect.poll(() => placeInVideo(page)).toBeCloseTo((before.start + before.end) / 2, 0);
  expect(await loopOf(page)).toEqual(before);
});

test("holding a drag near the side scrolls a zoomed-in filmstrip", async ({ page }) => {
  await open(page, "one-minute.webm");
  await button(page, "Loop").click();
  await zoomIn(page);
  const { x, width } = (await page.getByTestId("filmstrip").boundingBox())!;
  const end = (await handle(page, "Loop end").boundingBox())!;

  const letGo = await holdAndDrag(page, "Loop end", x + width - 4 - (end.x + end.width * 0.75));
  const early = (await loopOf(page)).end;
  await expect.poll(() => scrollLeft(page)).toBeGreaterThan(150);
  expect((await loopOf(page)).end).toBeGreaterThan(early + 2);
  await letGo();

  const stopped = await scrollLeft(page);
  await page.waitForTimeout(200);
  expect(await scrollLeft(page)).toBe(stopped);
});

test("the loop repeats while it plays, right at its end", async ({ page }) => {
  await open(page, "vertical.webm");
  await button(page, "Loop").click();
  // vertical.webm is 4 seconds long, so this leaves about 1 second from the start of the video.
  await drag(page, "Loop end", -400);
  const { start, end } = await loopOf(page);
  await watchJumps(page);

  await button(page, "Play").click();

  await expect.poll(async () => (await jumps(page)).length, { timeout: 8_000 }).toBeGreaterThan(2);
  for (const jump of await jumps(page)) {
    expect(jump.from).toBeLessThan(end + 0.15);
    expect(jump.to).toBeLessThan(start + 0.15);
  }
  await expect(button(page, "Pause")).toBeVisible();
});

test("a loop at the very end of the video keeps repeating", async ({ page }) => {
  await open(page, "vertical.webm");
  await button(page, "Loop").click();
  await drag(page, "Loop start", 400);
  const { start } = await loopOf(page);
  expect(start).toBeGreaterThan(2);
  await expect.poll(() => placeInVideo(page)).toBeCloseTo(start, 1);
  await watchJumps(page);

  await button(page, "Play").click();

  await expect.poll(async () => (await jumps(page)).length, { timeout: 8_000 }).toBeGreaterThan(2);
  for (const jump of await jumps(page)) expect(jump.to).toBeGreaterThan(start - 0.05);
  await expect(button(page, "Pause")).toBeVisible();
});

test("moving the end of a paused loop to the end of the video doesn't start it", async ({ page }) => {
  await open(page, "vertical.webm");
  await button(page, "Loop").click();
  await drag(page, "Loop end", -400);

  const letGo = await holdAndDrag(page, "Loop end", 300);
  await expect.poll(() => placeInVideo(page)).toBeGreaterThan(3.9);
  await page.waitForTimeout(300);
  expect(await isPlaying(page)).toBe(false);
  await letGo();
  expect(await isPlaying(page)).toBe(false);
});

test("the loop can be changed while it plays, and carries on from its start", async ({ page }) => {
  await open(page, "one-minute.webm");
  await button(page, "Loop").click();
  await button(page, "Play").click();
  await expect.poll(() => placeInVideo(page)).toBeGreaterThan(0.3);

  await drag(page, "Whole loop", 80);

  const { start, end } = await loopOf(page);
  await expect.poll(() => isPlaying(page)).toBe(true);
  await expect.poll(() => placeInVideo(page)).toBeGreaterThan(start + 0.3);
  expect(await placeInVideo(page)).toBeLessThan(end);
});

test("either end can be nudged by 0.1 seconds, up to the limits", async ({ page }) => {
  await open(page, "one-minute.webm");
  await button(page, "Loop").click();
  const before = await loopOf(page);
  await expect(button(page, "Start earlier")).toHaveAttribute("aria-disabled", "true");

  await button(page, "Start later").click();
  await button(page, "Start later").click();
  await button(page, "End earlier").click();
  const after = await loopOf(page);
  expect(after.start).toBeCloseTo(before.start + 0.2, 5);
  expect(after.end).toBeCloseTo(before.end - 0.1, 5);
  await expect.poll(() => placeInVideo(page)).toBeCloseTo(after.end, 1);

  await button(page, "Start earlier").click();
  await expect.poll(async () => (await loopOf(page)).start).toBeCloseTo(before.start + 0.1, 5);
});

test("changing speed or mirror leaves the loop alone", async ({ page }) => {
  await open(page, "one-minute.webm");
  await button(page, "Loop").click();
  await drag(page, "Whole loop", 60);
  const before = await loopOf(page);

  await button(page, "0.5×").click();
  await button(page, "Mirror").click();

  expect(await loopOf(page)).toEqual(before);
});

test("the loop can be set from a keyboard", async ({ page }) => {
  await open(page, "one-minute.webm");
  await button(page, "Loop").click();
  await expect(handle(page, "Loop end")).toHaveAttribute("aria-valuetext", "0:04.0");

  await handle(page, "Loop end").focus();
  await page.keyboard.press("ArrowRight");
  await expect(handle(page, "Loop end")).toHaveAttribute("aria-valuetext", "0:04.1");
  await expect(handle(page, "Loop end")).toHaveAttribute("aria-valuenow", "4.1");
  await page.keyboard.press("Home");
  await expect(handle(page, "Loop end")).toHaveAttribute("aria-valuetext", "0:01.0");

  await handle(page, "Whole loop").focus();
  await page.keyboard.press("PageUp");
  await expect(handle(page, "Whole loop")).toHaveAttribute("aria-valuetext", "0:01.0 to 0:02.0");
});

// Some videos stop a little before the length they give, and don't count as ended. The samples don't, so this
// makes them: the video stays where it stopped until it's moved, as on an iPhone. `short` is by how many seconds.
const stopEarly = (page: Page, short: number) =>
  page.addInitScript((short) => {
    const media = HTMLMediaElement.prototype;
    const time = Object.getOwnPropertyDescriptor(media, "currentTime")!;
    const ended = Object.getOwnPropertyDescriptor(media, "ended")!;
    const play = media.play;
    Object.defineProperty(media, "ended", { get: () => false });
    Object.defineProperty(media, "currentTime", {
      get() {
        return Math.min(time.get!.call(this), this.duration - short || Infinity);
      },
      set(value) {
        time.set!.call(this, value);
      },
    });
    media.play = function () {
      if (ended.get!.call(this) && !this.seeking) time.set!.call(this, this.duration - 0.01);
      return play.call(this);
    };
  }, short);

for (const short of [0.03, 0.4]) {
  test(`a video that stops ${short} seconds early still loops at its end, and plays again without a loop`, async ({
    page,
  }) => {
    await stopEarly(page, short);
    await open(page, "vertical.webm");
    await button(page, "Loop").click();
    await drag(page, "Loop start", 400);
    await watchJumps(page);
    await button(page, "Play").click();
    await expect.poll(async () => (await jumps(page)).length, { timeout: 8_000 }).toBeGreaterThan(1);
    await expect(button(page, "Pause")).toBeVisible();

    await button(page, "Loop").click();
    await expect(button(page, "Play")).toBeVisible();
    await button(page, "Play").click();

    await expect(button(page, "Pause")).toBeVisible();
    await expect.poll(() => placeInVideo(page)).toBeLessThan(2);
    await expect.poll(() => placeInVideo(page)).toBeGreaterThan(0.3);
    await button(page, "Pause").click();
    await expect(button(page, "Play")).toBeVisible();
  });
}

test("the button and the loop follow the video even when its play and pause events never arrive", async ({ page }) => {
  await page.addInitScript(() => {
    for (const event of ["play", "playing", "pause", "ended"]) {
      window.addEventListener(event, (lost) => lost.stopImmediatePropagation(), true);
    }
  });
  await open(page, "vertical.webm");
  await button(page, "Loop").click();
  await drag(page, "Loop end", -400);
  await watchJumps(page);

  await button(page, "Play").click();
  await expect(button(page, "Pause")).toBeVisible();
  await expect.poll(async () => (await jumps(page)).length, { timeout: 8_000 }).toBeGreaterThan(1);

  await button(page, "Pause").click();
  await expect(button(page, "Play")).toBeVisible();
  expect(await isPlaying(page)).toBe(false);
});

// The video stands still at its end but still says it's playing, and no event arrives.
const freezeAtEnd = (page: Page) =>
  page.addInitScript(() => {
    const media = HTMLMediaElement.prototype;
    const ended = Object.getOwnPropertyDescriptor(media, "ended")!;
    const paused = Object.getOwnPropertyDescriptor(media, "paused")!;
    const time = Object.getOwnPropertyDescriptor(media, "currentTime")!;
    const pause = media.pause;
    const stopped = new WeakSet<HTMLMediaElement>();
    const frozen = (video: HTMLMediaElement) => ended.get!.call(video) && !stopped.has(video);
    Object.defineProperty(media, "ended", { get: () => false });
    Object.defineProperty(media, "paused", {
      get() {
        return frozen(this) ? false : paused.get!.call(this);
      },
    });
    Object.defineProperty(media, "currentTime", {
      get() {
        return Math.min(time.get!.call(this), this.duration - 0.3 || Infinity);
      },
      set(value) {
        time.set!.call(this, value);
      },
    });
    media.pause = function () {
      stopped.add(this);
      pause.call(this);
    };
    for (const event of ["pause", "ended"]) {
      window.addEventListener(event, (lost) => lost.stopImmediatePropagation(), true);
    }
  });

test("a video that freezes at its end goes back to the loop, or shows Play and starts again", async ({ page }) => {
  await freezeAtEnd(page);
  await open(page, "vertical.webm");
  await button(page, "Loop").click();
  await watchJumps(page);
  await button(page, "Play").click();
  await expect.poll(async () => (await jumps(page)).length, { timeout: 8_000 }).toBeGreaterThan(0);

  await button(page, "Loop").click();
  await expect(button(page, "Play")).toBeVisible({ timeout: 8_000 });
  await button(page, "Play").click();
  await expect(button(page, "Pause")).toBeVisible();
  await expect.poll(() => placeInVideo(page)).toBeLessThan(2);
});

for (const [name, side] of [
  ["before", -1],
  ["after", 1],
] as const) {
  test(`a tap just ${name} the loop goes there and leaves the loop alone`, async ({ page }) => {
    await open(page, "one-minute.webm");
    const view = (await page.getByTestId("filmstrip").boundingBox())!;
    await page.touchscreen.tap(view.x + view.width / 2, view.y + 40);
    await button(page, "Loop").click();
    const loop = await loopOf(page);
    const { x, y, width } = (await box(page).boundingBox())!;
    const second = await pixelsPerSecond(page);

    await page.touchscreen.tap((side < 0 ? x : x + width) + side * second, y + 20);

    const expected = side < 0 ? loop.start - 1 : loop.end + 1;
    await expect.poll(async () => Math.abs((await placeInVideo(page)) - expected)).toBeLessThan(0.2);
    expect(await loopOf(page)).toEqual(loop);
  });
}

test("turning the loop off and on brings back the loop that was set", async ({ page }) => {
  await open(page, "one-minute.webm");
  await button(page, "Loop").click();
  await drag(page, "Whole loop", 60);
  await drag(page, "Loop end", -20);
  const loop = await loopOf(page);

  await button(page, "Loop").click();
  await expect(box(page)).toHaveCount(0);
  await expect(button(page, "Original")).toHaveCount(0);
  await button(page, "Loop").click();

  expect(await loopOf(page)).toEqual(loop);
});

test("a video that doesn't give its length can be looped too", async ({ page }) => {
  await page.goto("/");
  await pickVideo(page, sample("no-length.webm"));
  await button(page, "Play").click();
  await expect.poll(() => placeInVideo(page)).toBeGreaterThan(0.6);
  await button(page, "Loop").click();
  const start = await placeInVideo(page);
  await watchJumps(page);

  await expect.poll(async () => (await jumps(page)).length, { timeout: 10_000 }).toBeGreaterThan(0);
  const [first] = await jumps(page);
  expect(first.from).toBeGreaterThan(start + 3.5);
  expect(Math.abs(first.to - start)).toBeLessThan(0.4);
});

test("the loop can't be turned on before the video has opened", async ({ page }) => {
  // Holds back the news that the video has opened, as a slow phone does. The filmstrip's own copy is left alone.
  await page.addInitScript(() => {
    let held = false;
    window.addEventListener(
      "loadedmetadata",
      (event) => {
        const video = event.target as HTMLVideoElement;
        if (held || !video.isConnected) return;
        held = true;
        event.stopImmediatePropagation();
        Object.assign(window, { sayOpened: () => video.dispatchEvent(new Event("loadedmetadata")) });
      },
      true,
    );
  });
  await page.goto("/");
  await pickVideo(page, sample("one-minute.webm"));
  await button(page, "Loop").click({ force: true });
  await page.evaluate(() => (window as unknown as { sayOpened: () => void }).sayOpened());
  await expect(page.getByTestId("filmstrip")).toBeVisible();
  await expect(box(page)).toHaveCount(0);

  await button(page, "Loop").click();
  expect(await loopOf(page)).toEqual({ start: 0, end: 4 });
});
