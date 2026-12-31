import { expect, test, type Page } from "@playwright/test";
import { isPlaying, pickVideo, placeInVideo, sample } from "./dancer";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

// Where the picture itself is. The video element can be larger, with empty space around the picture.
const pictureBox = (page: Page) =>
  page.locator("video").evaluate((video: HTMLVideoElement) => {
    const box = video.getBoundingClientRect();
    const scale = Math.min(box.width / video.videoWidth, box.height / video.videoHeight);
    const width = video.videoWidth * scale;
    const height = video.videoHeight * scale;
    return { x: box.x + (box.width - width) / 2, y: box.y + (box.height - height) / 2, width, height };
  });

// The names of the buttons that lie over the picture, even partly.
const buttonsOverPicture = async (page: Page) => {
  const picture = await pictureBox(page);
  return page.getByRole("button").evaluateAll(
    (buttons, { x, y, width, height }) =>
      buttons
        .filter((element) => {
          const box = element.getBoundingClientRect();
          return box.right > x + 1 && box.left < x + width - 1 && box.bottom > y + 1 && box.top < y + height - 1;
        })
        .map((element) => element.ariaLabel ?? element.textContent),
    picture,
  );
};

const open = async (page: Page, name: string) => {
  await page.goto("/");
  await pickVideo(page, sample(name));
  await expect(page.getByTestId("filmstrip").locator("img").first()).toBeVisible();
};

// The only two that float on the video.
const FLOATING = ["Original", "Hide controls"];
const BUTTONS = [...FLOATING, "Change video", "Mirror", "Loop", "8-count", "Save"];
const SPEEDS = ["1×", "0.75×", "0.5×", "Exact speed"];

for (const [screen, width, height, share] of [
  ["a phone", 390, 664, 0.6],
  ["a small phone", 320, 568, 0.55],
  ["a phone on its side", 750, 342, 0.2],
  ["a laptop", 1280, 800, 0.3],
] as const) {
  test(`on ${screen}, a tall video gets the space, and only the two view buttons float on it`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page, "vertical.webm");
    await button(page, "Loop").click();

    for (const name of [...BUTTONS, ...SPEEDS, "Play", "Zoom in", "Zoom out", "Start later", "End earlier"]) {
      await expect(button(page, name)).toBeInViewport({ ratio: 1 });
    }
    expect(await buttonsOverPicture(page)).toEqual(FLOATING);
    const before = await pictureBox(page);
    expect((before.width * before.height) / (width * height)).toBeGreaterThan(share);

    // The panel for an exact speed takes the filmstrip's place, not the video's.
    await button(page, "Exact speed").click();
    await expect(button(page, "Done")).toBeInViewport({ ratio: 1 });
    expect(await buttonsOverPicture(page)).toEqual(FLOATING);
    expect(await pictureBox(page)).toEqual(before);
  });
}

// Anything smaller is hard to hit with a finger. A browser can be a hair off when it divides the space.
const FINGER = 43.5;

for (const [screen, width, height] of [
  ["a phone", 390, 664],
  ["a small phone", 320, 568],
  ["a phone on its side", 750, 342],
] as const) {
  for (const [shape, name] of [
    ["tall", "vertical.webm"],
    ["wide", "horizontal-no-sound.webm"],
  ] as const) {
    test(`on ${screen}, with a ${shape} video, the 8-count panel fits and moves nothing`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await open(page, name);
      const before = await pictureBox(page);
      const playButton = await button(page, "Play").boundingBox();
      const expectRoom = async () => {
        for (const box of await page.getByRole("button").all()) {
          await expect(box).toBeInViewport({ ratio: 1 });
          const { width, height } = (await box.boundingBox())!;
          expect(Math.min(width, height), (await box.textContent())!).toBeGreaterThan(FINGER);
        }
        expect(await pictureBox(page)).toEqual(before);
        expect(await button(page, "Play").boundingBox()).toEqual(playButton);
      };

      await button(page, "8-count").click();
      await expect(page.getByRole("status")).toHaveText(/Tap 1 to 8|This is 1/);
      await expectRoom();
      const done = await button(page, "Done").boundingBox();

      // Tapped at a speed that fits this video of 4 seconds. The number of the count then shows over it.
      await button(page, "0.5×").click();
      await button(page, "Tap 1 to 8").click();
      const area = page.getByRole("button", { name: /Tap on every beat/ });
      await expect(area).toBeInViewport({ ratio: 1 });
      for (let tap = 0; tap < 8; tap += 1) {
        const moment = 0.3 + tap * 0.4;
        await page.waitForFunction((moment) => document.querySelector("video")!.currentTime >= moment, moment);
        await area.dispatchEvent("pointerdown", { button: 0 });
      }
      await expect(button(page, "Remove")).toBeVisible();
      const number = page.getByTestId("count-number");
      await expect(number).toBeInViewport({ ratio: 1 });
      // It stands between the two buttons that float on the video.
      const place = (await number.boundingBox())!;
      const original = (await button(page, "Original").boundingBox())!;
      expect(place.x).toBeGreaterThanOrEqual(original.x + original.width);
      expect(place.x + place.width).toBeLessThanOrEqual((await button(page, "Hide controls").boundingBox())!.x);
      await expect(area).toHaveCount(0);
      await expectRoom();
      expect(await button(page, "Done").boundingBox()).toEqual(done);
    });
  }
}

test("a wide video uses the full width of the phone, with the controls under it", async ({ page }) => {
  await open(page, "horizontal-no-sound.webm");
  expect((await pictureBox(page)).width).toBe(390);
  expect(await buttonsOverPicture(page)).toEqual([]);
  await expect(button(page, "Play")).toBeInViewport({ ratio: 1 });
});

test("hiding the controls makes the video bigger, and speed, mirror and loop carry on", async ({ page }) => {
  await open(page, "vertical.webm");
  await button(page, "Mirror").click();
  await button(page, "0.5×").click();
  await button(page, "Loop").click();
  const before = await pictureBox(page);

  await button(page, "Hide controls").click();

  await expect(page.getByRole("button")).toHaveText(["Original", "Show"]);
  await expect(page.getByRole("slider")).toHaveCount(0);
  expect((await pictureBox(page)).width).toBeGreaterThan(before.width + 40);
  await page.locator("video").click();
  await expect.poll(() => isPlaying(page)).toBe(true);
  const state = await page.locator("video").evaluate((video: HTMLVideoElement) => ({
    speed: video.playbackRate,
    scale: getComputedStyle(video).scale,
  }));
  expect(state).toEqual({ speed: 0.5, scale: "-1 1" });
  // The loop covers the whole of this short video, so it plays on instead of stopping at the end.
  await page.locator("video").evaluate((video: HTMLVideoElement) => {
    video.currentTime = 3.7;
  });
  await expect.poll(() => placeInVideo(page)).toBeLessThan(1);
  expect(await isPlaying(page)).toBe(true);

  await button(page, "Show controls").click();
  await expect(button(page, "Hide controls")).toBeFocused();
  await expect(button(page, "Mirror")).toHaveAttribute("aria-pressed", "true");
  await expect(button(page, "0.5×")).toHaveAttribute("aria-pressed", "true");
  await expect(button(page, "Loop")).toHaveAttribute("aria-pressed", "true");
  expect(await pictureBox(page)).toEqual(before);
});

test("Original works while the controls are hidden, with a tap in the same spot", async ({ page }) => {
  await open(page, "vertical.webm");
  await button(page, "0.5×").click();
  const { x, y, width, height } = (await button(page, "Original").boundingBox())!;
  const tap = () => page.touchscreen.tap(x + width / 2, y + height / 2);
  const speed = () => page.locator("video").evaluate((video: HTMLVideoElement) => video.playbackRate);

  await button(page, "Hide controls").click();

  await tap();
  await expect.poll(speed).toBe(1);
  await tap();
  await expect.poll(speed).toBe(0.5);
  await expect(button(page, "Show controls")).toBeVisible();
});

test("tapping Hide twice by accident doesn't press another button", async ({ page }) => {
  await open(page, "vertical.webm");
  await button(page, "Mirror").click();
  const { x, y, width, height } = (await button(page, "Hide controls").boundingBox())!;

  await page.touchscreen.tap(x + width / 2, y + height / 2);
  await expect(button(page, "Show controls")).toBeVisible();
  await page.touchscreen.tap(x + width / 2, y + height / 2);

  await expect(button(page, "Show controls")).toBeVisible();
  await expect(button(page, "Original")).toHaveAttribute("aria-pressed", "false");
});

test("while the video plays, the floating buttons drop their names but can be tapped in the same place", async ({ page }) => {
  await open(page, "one-minute.webm");
  const hide = button(page, "Hide controls");
  const place = await hide.boundingBox();
  await expect(hide.getByText("Hide")).toHaveCSS("opacity", "1");

  await button(page, "Play").click();

  await expect(hide.getByText("Hide")).toHaveCSS("opacity", "0");
  expect(await hide.boundingBox()).toEqual(place);
});

test("Escape brings the controls back", async ({ page }) => {
  await open(page, "vertical.webm");
  await button(page, "Hide controls").click();
  await page.keyboard.press("Escape");
  await expect(button(page, "Hide controls")).toBeVisible();
});

test("Original shows the video as it was made, and a second tap brings the settings back", async ({ page }) => {
  await open(page, "one-minute.webm");
  const original = button(page, "Original");
  // There is nothing to compare yet.
  await expect(original).toHaveCount(0);
  const now = () =>
    page.locator("video").evaluate((video: HTMLVideoElement) => ({
      speed: video.playbackRate,
      mirrored: getComputedStyle(video).scale === "-1 1",
    }));
  const wholeLoop = page.getByRole("slider", { name: "Whole loop" });

  await button(page, "Mirror").click();
  await button(page, "0.75×").click();
  await button(page, "Loop").click();
  await button(page, "Start later").click();
  const loop = (await wholeLoop.getAttribute("aria-valuetext"))!;

  await original.click();
  await expect(original).toHaveAttribute("aria-pressed", "true");
  expect(await now()).toEqual({ speed: 1, mirrored: false });
  await expect(wholeLoop).toHaveCount(0);

  await original.click();
  expect(await now()).toEqual({ speed: 0.75, mirrored: true });
  await expect(wholeLoop).toHaveAttribute("aria-valuetext", loop);

  // Using a control in the original goes back to the settings, with that change.
  await original.click();
  await button(page, "0.5×").click();
  await expect(original).toHaveAttribute("aria-pressed", "false");
  expect(await now()).toEqual({ speed: 0.5, mirrored: true });
});

// On a large screen, one such blur made the browser draw a third of the frames, and the video stuttered.
test("nothing on the practice screen is blurred by CSS, which would be done again for every frame", async ({ page }) => {
  await open(page, "vertical.webm");
  for (const view of ["Hide controls", "Show controls"]) {
    const blurred = await page.locator("main, main *").evaluateAll((elements) =>
      elements
        .map((element) => getComputedStyle(element))
        .map((style) => `${style.filter} ${style.backdropFilter}`)
        .filter((filters) => filters.includes("blur")),
    );
    expect(blurred).toEqual([]);
    await button(page, view).click();
  }
});

test("with the controls hidden, nothing but the video is drawn", async ({ page }) => {
  // Copying a picture out of a playing video is slow on some computers, and makes the video stutter.
  await page.addInitScript(() => {
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    Object.assign(window, { copies: 0 });
    CanvasRenderingContext2D.prototype.drawImage = function (...what: unknown[]) {
      if (what[0] instanceof HTMLVideoElement) (window as unknown as { copies: number }).copies += 1;
      return Reflect.apply(draw, this, what);
    };
  });
  const copies = () => page.evaluate(() => (window as unknown as { copies: number }).copies);
  await open(page, "one-minute.webm");
  await button(page, "Play").click();

  await button(page, "Hide controls").click();
  await expect(button(page, "Show controls")).toBeVisible();
  // A picture for the filmstrip may still be on its way.
  await page.waitForTimeout(800);
  const before = await copies();
  await page.waitForTimeout(1000);
  expect(await isPlaying(page)).toBe(true);
  expect(await copies()).toBe(before);

  await button(page, "Show controls").click();
  await expect.poll(copies).toBeGreaterThan(before + 5);
});
