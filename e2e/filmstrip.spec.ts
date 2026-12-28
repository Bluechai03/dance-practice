import { expect, test, type Page } from "@playwright/test";
import { isPlaying, pickVideo, placeInVideo, sample } from "./dancer";

const strip = (page: Page) => page.getByRole("slider", { name: "Place in the video" });
const pictures = (page: Page) => page.getByTestId("filmstrip").locator("img");
const scroller = (page: Page) => page.getByTestId("filmstrip");

const isScrollable = (page: Page) =>
  scroller(page).evaluate((element) => element.scrollWidth > element.clientWidth + 1);
const stripWidth = (page: Page) => strip(page).evaluate((element) => element.getBoundingClientRect().width);

// Which moment of the video is at this point across the screen, from 0 to 1 of the visible strip.
const momentAt = async (page: Page, across: number, videoLength: number) => {
  const view = (await scroller(page).boundingBox())!;
  const whole = (await strip(page).boundingBox())!;
  return ((view.x + view.width * across - whole.x) / whole.width) * videoLength;
};

const markerMoment = async (page: Page, videoLength: number) => {
  const marker = (await page.getByTestId("place-marker").boundingBox())!;
  const whole = (await strip(page).boundingBox())!;
  return ((marker.x + marker.width / 2 - whole.x) / whole.width) * videoLength;
};

// The colour in the middle of a picture. one-minute.webm is red for 20 seconds, then green, then blue.
const colourOf = (page: Page, which: "first" | "last") =>
  pictures(page)[which]().evaluate(async (image: HTMLImageElement) => {
    // Reads a copy, because the app may swap this picture for a closer one at any moment, and that
    // stops a decode that has already started.
    const copy = new Image();
    copy.src = image.src;
    await copy.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const context = canvas.getContext("2d")!;
    context.drawImage(copy, 0, 0, 1, 1);
    const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
    if (Math.max(red, green, blue) < 50) return "black";
    if (red > green && red > blue) return "red";
    return green > blue ? "green" : "blue";
  });

// Two fingers moving apart (or together) around the middle of the strip.
const pinch = async (page: Page, from: number, to: number) => {
  const view = (await scroller(page).boundingBox())!;
  const x = view.x + view.width / 2;
  const y = view.y + view.height / 2;
  const touch = await page.context().newCDPSession(page);
  const fingers = (gap: number) => [
    { x: x - gap / 2, y, id: 0 },
    { x: x + gap / 2, y, id: 1 },
  ];
  await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: fingers(from) });
  for (let move = 1; move <= 8; move += 1) {
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: fingers(from + ((to - from) * move) / 8),
    });
  }
  await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
};

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("the filmstrip shows the video in order, from its start to its end", async ({ page }) => {
  await pickVideo(page, sample("one-minute.webm"));
  await expect.poll(() => colourOf(page, "first")).toBe("red");

  await scroller(page).evaluate((element) => element.scrollTo(element.scrollWidth, 0));

  await expect.poll(() => colourOf(page, "last")).toBe("blue");
});

test("the video can be played while the pictures are still being made", async ({ page }) => {
  await pickVideo(page, sample("vertical.webm"));
  await page.getByRole("button", { name: "Play" }).click();
  await expect.poll(() => placeInVideo(page)).toBeGreaterThan(0.2);
  await expect.poll(() => pictures(page).count()).toBeGreaterThan(3);
  expect(await isPlaying(page)).toBe(true);
});

test("a short video fits the screen, and a longer one scrolls sideways", async ({ page }) => {
  await pickVideo(page, sample("vertical.webm"));
  await expect(strip(page)).toBeVisible();
  expect(await isScrollable(page)).toBe(false);

  await pickVideo(page, sample("one-minute.webm"));
  await expect(strip(page)).toHaveAttribute("aria-valuemax", "60");
  // The filmstrip takes its full width one frame after it appears.
  await expect.poll(() => isScrollable(page)).toBe(true);
});

test("a marker shows the current place and moves while the video plays", async ({ page }) => {
  await pickVideo(page, sample("vertical.webm"));
  await expect.poll(() => markerMoment(page, 4)).toBeLessThan(0.1);

  await page.getByRole("button", { name: "Play" }).click();
  await expect.poll(() => markerMoment(page, 4)).toBeGreaterThan(1);
  await page.getByRole("button", { name: "Pause" }).click();

  await expect.poll(async () => Math.abs((await markerMoment(page, 4)) - (await placeInVideo(page)))).toBeLessThan(0.1);
});

test("the filmstrip follows the marker when it plays off the screen", async ({ page }) => {
  await pickVideo(page, sample("one-minute.webm"));
  await page.getByRole("button", { name: "Play" }).click();
  await page.locator("video").evaluate((video: HTMLVideoElement) => {
    video.currentTime = 50;
  });

  await expect(page.getByTestId("place-marker")).toBeInViewport();
});

test("tapping the filmstrip jumps to that moment, and the video keeps playing", async ({ page }) => {
  await pickVideo(page, sample("one-minute.webm"));
  await expect(strip(page)).toBeVisible();
  const view = (await scroller(page).boundingBox())!;
  const moment = await momentAt(page, 0.5, 60);

  await page.touchscreen.tap(view.x + view.width / 2, view.y + view.height / 2);
  await expect.poll(() => placeInVideo(page)).toBeCloseTo(moment, 0);
  expect(await isPlaying(page)).toBe(false);

  await page.getByRole("button", { name: "Play" }).click();
  await page.touchscreen.tap(view.x + 5, view.y + view.height / 2);
  await expect.poll(() => placeInVideo(page)).toBeLessThan(moment - 3);
  expect(await isPlaying(page)).toBe(true);
});

test("pinching zooms the filmstrip around the fingers and not the page", async ({ page }) => {
  await pickVideo(page, sample("one-minute.webm"));
  await expect(strip(page)).toBeVisible();
  const width = await stripWidth(page);
  const middle = await momentAt(page, 0.5, 60);

  await pinch(page, 60, 180);

  await expect.poll(() => stripWidth(page)).toBeGreaterThan(width * 2);
  expect(Math.abs((await momentAt(page, 0.5, 60)) - middle)).toBeLessThan(0.5);
  expect(await page.evaluate(() => window.visualViewport!.scale)).toBe(1);
  expect(await placeInVideo(page)).toBeLessThan(0.1);

  await pinch(page, 260, 20);
  await expect.poll(() => isScrollable(page)).toBe(false);
});

test("zooming in brings closer pictures", async ({ page }) => {
  await pickVideo(page, sample("vertical.webm"));
  const spacing = async () => {
    const [first, second] = await pictures(page).evaluateAll((images) =>
      images.slice(0, 2).map((image) => image.getBoundingClientRect().x),
    );
    return ((second - first) / (await stripWidth(page))) * 4;
  };
  await expect.poll(() => pictures(page).count()).toBeGreaterThan(3);
  const before = await spacing();

  await page.getByRole("button", { name: "Zoom in" }).click();
  await page.getByRole("button", { name: "Zoom in" }).click();

  await expect.poll(spacing).toBeLessThan(before);
});

test("the zoom buttons stop at the whole video and at the closest view", async ({ page }) => {
  await pickVideo(page, sample("one-minute.webm"));
  const closer = page.getByRole("button", { name: "Zoom in" });
  const wider = page.getByRole("button", { name: "Zoom out" });

  for (let tap = 0; tap < 10; tap += 1) await wider.click({ force: true });
  await expect(wider).toHaveAttribute("aria-disabled", "true");
  expect(await isScrollable(page)).toBe(false);

  for (let tap = 0; tap < 10; tap += 1) await closer.click({ force: true });
  await expect(closer).toHaveAttribute("aria-disabled", "true");
  expect(await isScrollable(page)).toBe(true);
});

test("the pictures mirror with the video, and time still runs from left to right", async ({ page }) => {
  await pickVideo(page, sample("one-minute.webm"));
  await expect.poll(() => colourOf(page, "first")).toBe("red");
  const flips = () => pictures(page).first().evaluate((image) => getComputedStyle(image).scale);
  expect(await flips()).toBe("none");

  await page.getByRole("button", { name: "Mirror" }).click();

  expect(await flips()).toBe("-1 1");
  expect(await colourOf(page, "first")).toBe("red");
});

test("the place can be changed from a keyboard", async ({ page }) => {
  await pickVideo(page, sample("one-minute.webm"));
  await strip(page).focus();

  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(strip(page)).toHaveAttribute("aria-valuetext", "0:02 of 1:00");
  await page.keyboard.press("ArrowLeft");
  await expect(strip(page)).toHaveAttribute("aria-valuetext", "0:01 of 1:00");

  await page.keyboard.press("End");
  await expect.poll(() => placeInVideo(page)).toBeGreaterThan(59);
  await expect(page.getByTestId("place-marker")).toBeInViewport();
  await page.keyboard.press("Home");
  await expect.poll(() => placeInVideo(page)).toBeLessThan(0.1);
});

test("another video gets its own filmstrip", async ({ page }) => {
  await pickVideo(page, sample("one-minute.webm"));
  await expect.poll(() => colourOf(page, "first")).toBe("red");
  const old = await pictures(page).first().getAttribute("src");

  await pickVideo(page, sample("vertical.webm"));

  await expect(strip(page)).toHaveAttribute("aria-valuemax", "4");
  await expect.poll(() => pictures(page).count()).toBeGreaterThan(3);
  expect(await pictures(page).first().getAttribute("src")).not.toBe(old);
});

test("with the phone on its side, the video stays large and every control stays on the screen", async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 340 });
  await pickVideo(page, sample("vertical.webm"));
  await expect(strip(page)).toBeVisible();

  expect((await page.locator("video").boundingBox())!.height).toBeGreaterThan(250);
  for (const name of ["Zoom out", "Full speed", "Play", "Mirror", "Change video"]) {
    await expect(page.getByRole("button", { name })).toBeInViewport({ ratio: 1 });
  }
});
